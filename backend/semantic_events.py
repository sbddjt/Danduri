"""Workers chat v4. Only a validated model offer can become a confirmed event turn."""
import asyncio
from dataclasses import dataclass, replace
import json
import os
import re
import secrets

from fastapi import HTTPException

from . import grounded_events as events, grounded_route as route, tavily_route, tavily_search, workers_chat

# Public neighborhood aliases already supported by assistant-results.js.
# This is static reference material for model reasoning, not input-derived
# intent or permission to execute. The approved search is always district-wide.
PUBLIC_AREA_GROUPS = {
    "성동구": "성수·서울숲·뚝섬·왕십리",
    "마포구": "홍대·홍대입구·연남·합정·망원·서교·상수",
    "종로구": "안국·북촌·삼청·인사동·익선",
    "은평구": "구산·연신내·역촌·불광",
    "광진구": "건대·건대입구", "송파구": "잠실", "영등포구": "여의도",
    "용산구": "이태원·한남", "강남구": "압구정·신사역·가로수길",
}
PUBLIC_AREA_HINT = "공개 지명 참고(동·역 이름 포함): " + ", ".join(
    aliases + "=" + district for district, aliases in PUBLIC_AREA_GROUPS.items()) + ". "
PUBLIC_AREAS = {alias: district for district, aliases in PUBLIC_AREA_GROUPS.items()
                for alias in aliases.split("·")}
PUBLIC_AREAS.update((district, district) for district in tavily_search.DISTRICTS)
PUBLIC_AREAS.update((district[:-1], district) for district in tavily_search.DISTRICTS if len(district) >= 3)

PROMPT = (
    "너는 단둘이 앱의 한국어 AI 비서 단둘이야. 최근 대화와 지금 질문을 함께 이해하고 자연스럽게 답해. "
    "인사, 잡담, 이름이나 정체성 질문, 일반 아이디어에는 검색 없이 한두 문장으로 답해. "
    "이름을 물으면 ‘나는 단둘이야’처럼 답해. "
    "지금 요청이 서울의 실제 행사, 전시, 공연을 찾아보는 것이고 종류와 구가 분명할 때만 "
    "offer_web_search를 한 번 제안해. 앱에서 직접 검색하라고 돌려보내지 마. 전시 exhibition, 공연 performance, 일반 행사 event야. "
    + PUBLIC_AREA_HINT +
    "이미 나온 조건은 이어 써. 동네가 위의 공개 지명과 명확히 일치하면 정식 구 이름을 도구에 써. "
    "검색은 해당 구 전체가 대상이고 정확한 동네 반경을 보장하지 않아. 구나 종류가 정말 모호하거나 여러 구가 "
    "상충하면 추측하지 말고 빠진 조건 하나만 짧게 물어봐. unknown은 구를 확정할 수 없을 때만 사용해. "
    "서울 밖, 카페, 식당, 영화, 후기나 인기순 검색은 제공하지 않아. 해당 검색을 약속하거나 행사로 바꾸지 마. "
    "도구 제안은 검색 전이며 별도 승인이 필요해. 도구를 쓰면 본문 없이 호출만, 아니면 한국어 문장만 답해. "
    "검색·예약·저장이나 계정 조회를 했다고 말하지 마. 실제 장소, 운영 상태, 평점, 가격을 꾸미지 마. "
    "개인정보, 링크, 코드, 명령, 내부 설명은 쓰지 마."
)
UNKNOWN = "unknown"
# Each value is checked on BOTH requests. The receipt includes the complete
# version tuple, even when the corresponding field has a different wire name.
VERSIONS = {"semanticEventsVersion": 1, "chatConsentVersion": 4, "nativeToolsVersion": 1,
            "consentVersion": 1, "groundedConsentVersion": 3}
FLAGS = {"confirmed", "consent", "chatConsent", "groundedConsent", "nativeToolsConsent"}
INTENTS = (tavily_search.PublicIntent(district, category)
           for district in tavily_search.DISTRICTS for category in events.CATEGORIES)
QUERIES = {intent.query(): intent for intent in INTENTS}
# A no-tool message is an answer, not execution authority. Catch concrete
# first-person commitments / completed or in-progress action claims, not
# general discussion ("검색할 수 있어요", "검색 방법") or clarification
# questions ("어느 구에서 검색할까요?"). Keep this guard semantic-v4 only.
PROMISE = re.compile(
    r"(?:검색|조회|확인|예약|저장|실행)(?:을|를|이|가)?(?:"
    r"(?:하|해보|해주|해드리|해보도록하|해드리도록하|진행하|진행해보|진행해드리|실행하)겠(?:습니다|어요|다|네요|죠)"
    r"|(?:할|해볼|해줄|해드릴|해보도록할|해드리도록할|진행할|진행해볼|진행해드릴|실행할|드릴)게(?:요)?"
    r"|(?:할|해볼|해줄|해드릴|진행할|실행할)예정(?:입니다|이에요|이야|이다)"
    r"|(?:하려고|해보려고|진행하려고)합니다"
    r"|(?:했|해봤|해드렸|해주었|진행했|실행했|완료했|마쳤|마무리했)(?:습니다|어요|다|네요|죠)"
    r"|(?:중|진행중)(?:입니다|이에요|이야|이다|이죠)"
    r"|(?:하|해보|진행하)고있(?:습니다|어요|다|네요|죠)"
    r"|완료(?:됐|되었|했)(?:습니다|어요|다|네요|죠)|완료(?=[.!?]|$))"
    r"|찾아(?:"
    r"(?:보|주|드리|보도록하)겠(?:습니다|어요|다|네요|죠)"
    r"|(?:볼|줄|드릴|보도록할)게(?:요)?"
    r"|(?:볼|드릴)예정(?:입니다|이에요|이야|이다)"
    r"|(?:봤|드렸|주었)(?:습니다|어요|다|네요|죠)"
    r"|보고있(?:습니다|어요|다|네요|죠))"
    r"|(?:검색|조회)결과(?:가|를)?(?:나왔|찾았|확인했|가져왔)(?:습니다|어요|다|네요|죠)"
    r"|(?:검색|조회)결과(?:입니다|이에요|예요)"
    r"|찾았(?:습니다|어요|다|네요|죠)"
)


# Tool-choice reliability gate only, never an execution or reply generator.
# Require a complete explicit public request, not a keyword found in general
# conversation, temporal/private instructions, injection, or multi-area text.
EVENT_WORDS = {"전시": "exhibition", "전시회": "exhibition", "공연": "performance", "행사": "event"}
EXPLICIT_REQUEST = re.compile(
    r"^(?:서울\s+)?(?P<area>[가-힣]{2,8}?)(?:\s*(?:에서|의|쪽|근처|부근))?\s*"
    r"(?:볼\s*만한\s*|공개\s*)?(?P<kind>전시회|전시|공연|행사)"
    r"(?:\s*(?:정보|목록))?(?:을|를)?\s*(?:좀\s*|한\s*번\s*)?"
    r"(?:검색해|찾아|추천해|알려|보여)\s*(?:줘|줘요|주세요|줄래|봐|봐\s*줘|부탁해요?)[.!?]*$")
EXPLICIT_CONFIRM = re.compile(
    r"^(?:(?:응+|네|예|좋아(?:요)?|그래)[,.!~\s]*)?(?:그럼\s*|한\s*번\s*)?"
    r"(?:검색해|찾아|추천해|알려|보여)\s*(?:줘|줘요|주세요|줄래|봐|봐\s*줘)[.!?]*$")


BARE_CONFIRM = re.compile(r"^(?:응+|네|예|좋아(?:요)?|그래|오케이)[.!?~]*$")
SEARCH_QUESTION = re.compile(
    r"^(?:웹에서\s*)?(?:(?:공개\s*)?(?P<kind>전시회|전시|공연|행사)(?:을|를)?\s*)?"
    r"(?:웹에서\s*)?(?:검색할까요|검색해\s*볼까요|찾아볼까요|찾아드릴까요|추천해\s*드릴까요)[?!.]*$")


def explicit_intent(text):
    if not isinstance(text, str) or not workers_chat.public_chat_input(text):
        return None
    found = EXPLICIT_REQUEST.fullmatch(" ".join(text.split()))
    if not found:
        return None
    area = found["area"]
    district = PUBLIC_AREAS.get(area)
    if district is None and area.endswith(("동", "역")):
        district = PUBLIC_AREAS.get(area[:-1])
    return tavily_search.PublicIntent(district, EVENT_WORDS[found["kind"]]) if district else None


def required_intent(turn):
    direct = explicit_intent(turn.message)
    if direct:
        return direct
    # Only the latest already validated signed user pair can bind a new
    # search confirmation. Bare yes is a request for a new *proposal* only
    # after an exact single search question, never after another chat topic.
    # A previous tool receipt must use its own confirmation endpoint instead.
    if not turn.history or not workers_chat.public_chat_input(turn.message):
        return None
    prior = turn.history.turns[-1]
    if prior.reply == workers_chat.native_receipt(route.WEB_OFFER):
        return None
    expected = explicit_intent(prior.user)
    if expected is None:
        return None
    text = " ".join(turn.message.split())
    if EXPLICIT_CONFIRM.fullmatch(text):
        return expected
    asked = SEARCH_QUESTION.fullmatch(" ".join(prior.reply.split()))
    if (BARE_CONFIRM.fullmatch(text) and asked and
            (not asked["kind"] or EVENT_WORDS[asked["kind"]] == expected.category)):
        return expected
    return None


def enabled():
    return os.getenv("DANDURI_SEMANTIC_EVENTS") == "1" and route.tool_enabled()


def definition():
    return {"type": "function", "function": {
        "name": route.WEB_OFFER,
        "description": "서울 공개 행사 검색을 제안합니다. 실행 전 앱에서 검색어를 확인합니다.",
        "parameters": {"type": "object", "properties": {
            "district": {"type": "string", "enum": [*sorted(tavily_search.DISTRICTS), UNKNOWN]},
            "category": {"type": "string", "enum": sorted(events.CATEGORIES)}},
            "required": ["district", "category"], "additionalProperties": False}}}


@dataclass(frozen=True)
class Decision:
    reply: str
    call_id: str | None = None
    intent: tavily_search.PublicIntent | None = None


def parse_response(response, *, required=False, decide=None):
    # decide: the assistant v1 tools reuse these envelope checks with their own
    # names and closed arguments. None keeps the single v4 tool unchanged.
    data, choice, message = workers_chat.native_message(response)
    if (data.get("error") or data.get("success") is False or message.get("reasoning") or
            message.get("reasoning_content") or message.get("function_call") is not None or
            message.get("tool_call_id") is not None or
            type(choice.get("index", 0)) is not int or choice.get("index", 0) != 0):
        raise workers_chat.ProviderResponseError("semantic_tool_meta")
    calls, content = message.get("tool_calls"), message.get("content")
    if choice.get("finish_reason") == "stop" and (calls is None or calls == []):
        reply = workers_chat.native_reply(content)
        if PROMISE.search(re.sub(r"\s+", "", reply)):
            raise workers_chat.ProviderResponseError("semantic_promise")
        return Decision(reply)
    finish = choice.get("finish_reason")
    # Some OpenAI-compatible Workers tool completions historically used stop
    # instead of tool_calls. Only a complete, tool-only response to a request
    # whose public scope was already required can use this compatibility path.
    # https://developers.cloudflare.com/workers-ai/changelog/
    if finish == "stop" and required and content in (None, ""):
        if (set(message) - {"role", "content", "tool_calls", "refusal", "reasoning", "reasoning_content",
                           "function_call", "tool_call_id"} or
                set(choice) - {"index", "message", "finish_reason", "logprobs"} or
                "content" not in message or message.get("refusal") is not None or
                message.get("reasoning") is not None or message.get("reasoning_content") is not None):
            raise workers_chat.ProviderResponseError("semantic_stop_meta")
        # The normal native-call ID, exact args, and required intent checks
        # below and in route.infer still run; no permission to execute.
    elif finish != "tool_calls":
        reason = {"length": "finish_length", "content_filter": "refusal", "stop": "semantic_finish_stop"}
        raise workers_chat.ProviderResponseError(reason.get(finish, "semantic_finish") if isinstance(finish, str)
                                                 else "semantic_finish")
    if not isinstance(calls, list) or len(calls) != 1:
        raise workers_chat.ProviderResponseError("semantic_tool_count")
    call = calls[0]
    if (not isinstance(call, dict) or set(call) - {"id", "type", "function", "index"} or
            call.get("type") != "function" or type(call.get("index", 0)) is not int or call.get("index", 0) != 0):
        raise workers_chat.ProviderResponseError("semantic_call_shape")
    if not workers_chat.valid_native_call_id(call.get("id")):
        raise workers_chat.ProviderResponseError("semantic_call_id")
    fn = call.get("function")
    if not isinstance(fn, dict) or set(fn) != {"name", "arguments"}:
        raise workers_chat.ProviderResponseError("semantic_fn_shape")
    if decide is None and fn["name"] != route.WEB_OFFER:
        raise workers_chat.ProviderResponseError("semantic_fn_name")
    if not isinstance(fn["arguments"], str):
        raise workers_chat.ProviderResponseError("semantic_args_type")
    try:
        raw = fn["arguments"]
        if len(raw.encode()) > (192 if decide is None else 384):
            raise ValueError()
        args = json.loads(raw, object_pairs_hook=tavily_search.unique)
        if decide is not None:
            workers_chat.discard_native_companion(content)
            return decide(fn["name"], args, call["id"])
        if (not isinstance(args, dict) or set(args) != {"district", "category"} or
                type(args["district"]) is not str or type(args["category"]) is not str or
                args["category"] not in events.CATEGORIES):
            raise ValueError()
        if args["district"] == UNKNOWN:
            workers_chat.discard_native_companion(content)
            return Decision("서울 어느 구에서 찾아볼까요?", call["id"])
        if args["district"] not in tavily_search.DISTRICTS:
            raise workers_chat.ProviderResponseError("semantic_district")
        intent = tavily_search.PublicIntent(args["district"], args["category"])
        intent.query()
    except workers_chat.ProviderResponseError:
        raise
    except (ValueError, TypeError, RecursionError):
        raise workers_chat.ProviderResponseError("semantic_args") from None
    workers_chat.discard_native_companion(content)
    return Decision(workers_chat.native_receipt(route.WEB_OFFER), call["id"], intent)


def confirmed_intent(data):
    fields = {"mode", "turn", "conversation", "query", "ticket", "receipt"} | FLAGS | VERSIONS.keys()
    if (set(data) != fields or data["mode"] != "recommend" or any(data[k] is not True for k in FLAGS) or
            any(type(data[k]) is not int or data[k] != v for k, v in VERSIONS.items()) or
            not re.fullmatch("[a-f0-9]{32}", data["conversation"]) or
            not re.fullmatch("[a-f0-9]{64}", data["ticket"]) or
            not re.fullmatch(workers_chat.PROOF, data["receipt"])):
        raise ValueError()
    # No user-supplied free-form query or new arguments. Reconstruct the
    # exact displayed string from the finite set, then verify its binding.
    return QUERIES[data["query"]]


def binding(key, ticket, conversation, settings, intent):
    return route.digest(json.dumps(["semantic-events-v1", key, ticket, conversation, VERSIONS,
                                    settings[0], workers_chat.MODEL, intent.district, intent.category, intent.query()]))


async def chat(request, main, path, settings, account, token, turn, messages):
    if "authorization" in request.headers or path != tavily_route.quota_path(main):
        raise HTTPException(403, "invalid_scope")
    key = route.turn_key(account, token, turn.turn)
    ticket = secrets.token_hex(32)
    initial = route.digest(json.dumps([key, ticket, turn.conversation]))
    deadline = int(turn.ticket.split(".")[0]) + 300
    if turn.history:
        deadline = min(deadline, int(turn.history.proof.split(".")[0]) + 600)
    issued = await asyncio.to_thread(route.transition, path, key, initial, "offer")
    session = route.Turn(request, main, path, token, account, settings, tavily_search.enabled_key(),
                         key, initial, issued, tool=True, semantic=True, chat_deadline=deadline)
    decision = await route.infer(session, chat_messages=messages, required_intent=required_intent(turn))
    await session.check("proposing")
    result = {"reply": decision.reply, "proposal": "none", "toolOnly": decision.call_id is not None}
    if decision.intent is None:
        if decision.call_id:
            result["clarification"] = "district"
        return result
    approved = replace(session, binding=binding(key, ticket, turn.conversation, settings, decision.intent))
    receipt = route.signed_offer(approved, decision.call_id)
    await asyncio.to_thread(route.transition, path, key, initial, "publish", call_id=decision.call_id,
                            receipt=receipt, approved_binding=approved.binding)
    await approved.check("offered")
    result.update(proposal=route.WEB_OFFER, offer={"query": decision.intent.query(), "ticket": ticket,
                                                 "receipt": receipt, "expiresAt": issued + route.TTL})
    return result


def result_messages(intent, call_id, facts):
    # The follow-up does not replay the chat. Only canonical public tool
    # arguments, the same opaque call ID and the anonymous verified facts.
    args = json.dumps({"district": intent.district, "category": intent.category},
                      ensure_ascii=False, separators=(",", ":"))
    return [{"role": "system", "content": events.PROMPT},
            {"role": "user", "content": "승인한 검색 결과에서 행사 후보를 비교해 줘."},
            {"role": "assistant", "content": None, "tool_calls": [
                {"id": call_id, "type": "function", "function": {"name": route.WEB_OFFER, "arguments": args}}]},
            {"role": "tool", "tool_call_id": call_id,
             "content": json.dumps({"candidates": facts}, separators=(",", ":"))}]
