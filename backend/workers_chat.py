"""Optional stateless Cloudflare chat; isolated from app actions and Gemini."""
import asyncio
import hashlib
import hmac
import json
import logging
import os
import re
import time
import threading
import unicodedata
from datetime import UTC, datetime
from dataclasses import dataclass
from pathlib import Path

import httpx
from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field

from . import couple
from .date_assistant import COURSE_PROMPT, DiscoverCourseTurn, prepare_course, validate_course, unique, public
from .course import distance
from .state import transaction

# Never include exception text, request URLs, account IDs or message data.
log = logging.getLogger(__name__)


class ProviderResponseError(ValueError):
    """Only fixed, non-content categories may be reported."""
    reasons = frozenset({"oversized", "json", "envelope_json", "proposal_json", "shape", "finish_length", "finish_other",
                         "tool_calls", "refusal", "reasoning_only", "empty", "unsafe",
                         "unsafe_length", "unsafe_normalization", "unsafe_control", "unsafe_marker", "unsafe_empty", "app_claim",
                         "semantic_promise", "semantic_finish", "semantic_finish_stop", "semantic_mixed", "semantic_district", "semantic_args",
                          "semantic_required_missing", "semantic_required_mismatch",
                         "semantic_tool_meta", "semantic_stop_meta", "semantic_tool_count",
                         "semantic_call_shape", "semantic_call_id", "semantic_fn_shape", "semantic_fn_name",
                         "semantic_args_type"})

    # Which existing screen refused an unsafe_marker reply. For the log only:
    # nothing may decide, retry or answer differently because of it.
    checks = frozenset({"secret", "personal", "time_money", "claim", "role", "charset", "other"})

    def __init__(self, reason, *, check="other"):
        self.reason = reason if reason in self.reasons else "shape"
        self.check = check if check in self.checks else "other"
        super().__init__(self.reason)


def report_failure(error, *, phase="", path=""):
    if isinstance(error, ProviderResponseError):
        category = "response_" + error.reason
    elif isinstance(error, httpx.HTTPStatusError):
        code = error.response.status_code
        limit = provider_limit(error.response)
        category = "provider_" + limit if limit else f"http_{code}" if 400 <= code <= 599 else "unexpected_status"
    elif isinstance(error, (TimeoutError, httpx.TimeoutException)):
        category = "timeout"
    elif isinstance(error, httpx.RequestError):
        category = "transport"
    elif isinstance(error, (ValueError, KeyError, TypeError, IndexError, AttributeError)):
        category = "invalid_response"
    else:
        category = "internal"
    if phase in ("semantic_offer", "semantic_ranking"):
        log.warning("workers_chat phase=%s failure=%s", phase, category)
    elif category == "response_unsafe_marker" and path in ("native", "json", "prose"):
        log.warning("workers_chat failure=%s path=%s check=%s", category, path, error.check)
    else:
        log.warning("workers_chat failure=%s", category)


MODEL = "@cf/google/gemma-4-26b-a4b-it"
SYSTEM = (
    "너의 이름은 단둘이, 단둘이 앱의 친근한 한국어 AI 비서다. 이름을 물으면 단둘이라고 답하고 일상 대화에도 자연스럽게 답해라. "
    "개인정보를 묻거나 저장하지 마라. 실제 앱 화면, 계정, 장소 검색, 일정, 날씨, 가격, "
    "예약 정보를 알 수 없고 어떤 앱 작업도 할 수 없다. 실시간 날씨, 후기 수와 혼잡도는 조회할 수 없으니 사실처럼 단정하지 말고, 질문에 해당하면 그 한계를 솔직히 알린 뒤 확인 방법이나 일반적인 선택지를 제안해라. 코스나 일정이 바뀌었다고 말하지 마라. 일반적인 아이디어만 말하고 "
    "앱에는 장소 검색과 지도, 데이트 코스, 일정 초안과 사용자 확인 후 함께 저장, 추억 기능이 있다. 네가 직접 개인 기록을 보거나 앱을 변경할 수는 없다. 구체적인 장소의 사실을 지어내지 마라. 앱 정보가 필요하다고 하면 "
    "앱 안의 지도나 일정 기능에서 확인하도록 안내해라. URL, HTML, 코드, 명령어, 개인 식별 정보나 번호를 출력하지 마라. "
    "질문에 바로 자연스럽게 답하고 상투적인 자기소개, 사고 과정, 정책 설명, 번호 목록은 생략해라. "
    "데이트의 지역이나 조건이 아직 없으면 자연스럽게 한 가지 질문을 하거나 일반적인 선택지를 제안해라. 모르는 실제 장소를 꾸며내지 마라. 최종 답변은 짧은 한국어 한두 문장으로 작성해라."
)
SECRET_OR_PRIVATE = re.compile(
    r"(?i)https?://|www\.|@|[0-9]{3,}|(?:[0-9]+\s*[-./]\s*){2}|"
    r"(?:osm-[nwr][0-9]+|semas-[a-z0-9]+)|\b(?:bearer|password|api[_ -]?key|token|secret)\b|"
    r"비밀번호|암호|인증번호|주민등록|연락처|전화번호|계좌|카드번호|"
    r"집\s*주소|상세주소|우리\s*집|내\s*이름|제\s*이름|상대\s*이름|여자친구\s*이름|남자친구\s*이름|사는\s*곳|실명|생년월일|병력|진단|성생활|개인정보|"
    r"[<>\x00-\x1f\x7f]"
)
PROOF = r"^[0-9]{10}\.[a-f0-9]{64}$"


def public_text(value: str, *, limit: int) -> bool:
    # Conservative screen, not a promise to detect every private message.
    normalized = unicodedata.normalize("NFKC", value)
    return (1 <= len(value) <= limit and normalized == value and
            not any(unicodedata.category(c).startswith("C") for c in value) and
            not SECRET_OR_PRIVATE.search(value) and bool(value.strip()))


# Response-only formatting repair. Inputs, signed prior validation and the
# privacy marker list above are unchanged. Map only common non-semantic
# punctuation, never fullwidth letters/digits, hidden characters or markup.
_REPLY_PUNCTUATION = str.maketrans({"！":"!", "？":"?", "，":",", "．":".", "～":"~", "…":"..."})
_REPLY_BREAKS = re.compile(r"[\r\n\t]+")
_REPLY_COMPACT_BREAKS = re.compile(r"[ \r\n\t]*[\r\n\t][ \r\n\t]*")


def reply_failure(value, limit):
    if not isinstance(value, str):
        return "shape"
    if len(value) > limit:
        return "unsafe_length"
    if not value.strip():
        return "unsafe_empty"
    if any(unicodedata.category(c).startswith("C") for c in value):
        return "unsafe_control"
    if unicodedata.normalize("NFKC", value) != value:
        return "unsafe_normalization"
    if SECRET_OR_PRIVATE.search(value):
        return "unsafe_marker"
    return ""


# Provider prose has no authority to assert that the app changed user data.
# A bounded, response-only screen for completed mutation claims. Do not use
# this to infer requested actions or to alter user-confirmed app operations.
_MUTATION_OBJECT = r"(?:데이트일정|데이트코스|일정|초안|코스)(?:에는|에도|에서|으로|을|를|이|가|은|는|에|로)?"
_MUTATION_END = r"(?:습니다|어요|아요|네요|죠|예요|이에요|입니다|어|아|다|고|지만|으며|는데)(?!면|고말|고하|는지)"
_MUTATION_DONE = (
    r"(?:저장|수정|삭제|변경|추가|반영|등록|이동|확정|취소|공유)(?:"
    r"(?:했|됐|되었|해뒀|해두었|해놨|해놓았|해드렸|해줬|해주었|하였|마쳤)" + _MUTATION_END +
    r"|완료(?:" + _MUTATION_END + r"|(?=[.!?,]|$)|(?:됐|되었|했)" + _MUTATION_END + r"))"
    r"|넣(?:었|어뒀|어두었|어놨|어놓았|어드렸|어줬|어주었)" + _MUTATION_END +
    r"|담(?:았|아뒀|아두었|아놨|아놓았|아드렸|아줬|아주었)" + _MUTATION_END
)
_MUTATION_ORDINAL = r"(?:첫번째|두번째|세번째|네번째|다섯번째|마지막|처음|다음|[1-9]번째)"
_COMPLETED_APP_MUTATION = re.compile(
    _MUTATION_OBJECT + r"(?:이미|방금|모두|직접|정상적으로|성공적으로|잘)?"
    r"(?:" + _MUTATION_ORDINAL + r"(?:을|를|도)|" + _MUTATION_ORDINAL + r"?"
    r"(?:장소|후보|선택한장소|그장소|이곳|그곳|여기|거기|곳|걸|것)(?:을|를|도)?)?"
    r"(?:" + _MUTATION_DONE + r")"
)
# Standalone app save-completion wording (not every use of "저장").
_STANDALONE_SAVE_DONE = re.compile(
    r"(?:^|(?<=[.!?,]))(?:(?:네|응|좋아요),?)?(?:이미|방금)?저장완료(?:"
    + _MUTATION_END + r"|(?=[.!?]|$)|(?:됐|되었|했)" + _MUTATION_END + r")"
)
# Explicit quoted sample wording, not an assertion. Only closed attribution
# forms are excused; an unlabelled quotation remains subject to the guard.
_MUTATION_QUOTE = re.compile(
    r"(?:“[^”]{1,80}”|‘[^’]{1,80}’|\"[^\"]{1,80}\"|'[^']{1,80}')"
    r"(?=라는(?:문구|표현|예시))"
)


def reject_app_mutation_claim(value):
    # Callers first bound length/type. Normalize guard-only, never display the
    # compacted text. Retain sentence punctuation to avoid joining sentences.
    compact = re.sub(r"[\s*_`~:·]+", "", value.translate(_REPLY_PUNCTUATION))
    compact = _MUTATION_QUOTE.sub(".", compact)
    compact = compact.translate(str.maketrans("", "", "\"“”‘’'"))
    for pattern in (_COMPLETED_APP_MUTATION, _STANDALONE_SAVE_DONE):
        for claim in pattern.finditer(compact):
            # A direct question can ask if the *user* completed the action.
            # Do not excuse a first-person assertion merely by appending '?'.
            clause = re.split(r"[.!?]", compact[:claim.start()])[-1]
            if (compact[claim.end():].startswith("?") and
                    not re.search(r"제가|내가|저는|나는|단둘이가", clause)):
                continue
            # Distinct fixed reason prevents laundering through native prose
            # fallback. No content or new action is returned.
            raise ProviderResponseError("app_claim", check="claim")


def validated_reply(value, *, limit, repair=False):
    if not isinstance(value, str) or len(value) > limit:
        raise ProviderResponseError("shape" if not isinstance(value, str) else "unsafe_length")
    reject_app_mutation_claim(value)
    if repair:
        # Inspect an additional break-stripped form so inserted formatting
        # cannot disguise a protected token (전화\n번호, ht\ntps:// etc.).
        if any(unicodedata.category(c).startswith("C") and c not in "\r\n\t" for c in value):
            raise ProviderResponseError("unsafe_control")
        compact = _REPLY_COMPACT_BREAKS.sub("", value).translate(_REPLY_PUNCTUATION)
        if SECRET_OR_PRIVATE.search(compact):
            raise ProviderResponseError("unsafe_marker", check="secret")
        value = _REPLY_BREAKS.sub(" ", value).translate(_REPLY_PUNCTUATION).strip()
    if not public_text(value, limit=limit):
        raise ProviderResponseError(reply_failure(value, limit) or "unsafe", check="secret")
    return value


NEUTRAL_TOPIC = re.compile(
    r"^(?:연인이란\s*뭐야|연인에게\s*(?:어떤|무슨)\s*질문을?\s*(?:하면\s*좋아(?:요)?|해\s*보면\s*좋을까)|연인과\s*(?:대화\s*주제|할\s*말)(?:\s*추천(?:해\s*줘|해주세요)?)?|"
    r"데이트\s*(?:예산|시간)(?:은|을|는)?\s*(?:어떻게\s*(?:정해(?:요)?|정하면\s*좋을까|보내면\s*좋을까)|얼마나\s*중요해))[.!?？]?$"
)
NEUTRAL_TIME_QUESTION = re.compile(
    r"^(?:(?:그렇구나|그렇네|좋아|아하)[,.!]?\s*)?(?:오늘|내일)?\s*(?:(?:너(?:는|가)?|넌)\s*)?(?:뭐\s*(?:해(?:요)?|했어(?:요)?|먹었어(?:요)?)|시간(?:은|이)?\s*(?:있(?:어(?:요)?|니|나요)|되(?:니|나요)|돼(?:요)?))[.!?？]?$"
)
PERSONAL_CONTEXT = re.compile(
    r"(?:우리|내|제|상대)\s*(?:일정|주소|이름|기념일|추억|사진|예산|메모|초안|좌표|취향|개인\s*기록)|"
    r"여자친구|남자친구|현재\s*위치|저장한|작성\s*중인|커플\s*공간|개인\s*기록|"
    r"(?:메모|초안|좌표)\s*(?:을|를|는|은|가|이|의|에)?\s*(?:[:：]|내용|보여|읽|열어|삭제|수정|추가|바꿔|저장|알려|보내|공유)|"
    r"(?:일정|장소|사진|기록|메모|취향|초안)\s*(?:을|를)?\s*공유"
)
# Input only; provider replies are validated separately. Keep this boundary
# in sync with workersChatExactPrivate and apply to each signed user turn.
EXACT_PRIVATE = re.compile(
    r"[0-9]{4}-[0-9]{2}-[0-9]{2}|[0-9]{1,2}\s*:\s*[0-9]{1,2}|[0-9]+(?:[,.][0-9]+)?\s*(?:월|일|시간|시|분|만\s*원?|천\s*원?|원|달러)|"
    r"[₩$]\s*[0-9]+|(?:^|[^가-힣])(?:오전|오후)?\s*(?!다시(?=$|[^가-힣]))[일이삼사오육칠팔구십백천만억한두세네다섯여섯일곱여덟아홉열]+\s*"
    r"(?:월\s*[일이삼사오육칠팔구십]+\s*일|시간|시|분|만\s*원|천\s*원|원)(?=$|[^가-힣]|(?:에|로|부터|까지|이내|정도|동안|뒤|후|야|예요|으로))"
)


def public_chat_input(value):
    relative_schedule = (re.search(r"오늘|내일|모레|다음\s*주|이번\s*주|요일|주말|오전|오후", value)
                         and (re.search(r"데이트|코스|일정|예약|출발", value)
                              or re.fullmatch(r"(?:오늘|내일|모레|[월화수목금토일]요일|주말)(?:으?로)?\s*(?:바꿔|변경해?|옮겨)\s*(?:줘|주세요)?[.!?]?", value)))
    return (public_text(value, limit=160) and not PERSONAL_CONTEXT.search(value)
            and not EXACT_PRIVATE.search(value) and not relative_schedule
            and (not re.search(r"예산|시간|연인", value) or NEUTRAL_TOPIC.fullmatch(value) or NEUTRAL_TIME_QUESTION.fullmatch(value)))


class Prior(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    user: str = Field(max_length=160)
    reply: str = Field(max_length=400)
    proof: str = Field(pattern=PROOF)


class HistoryPair(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    user: str = Field(max_length=160)
    reply: str = Field(max_length=400)


class SignedHistory(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    turns: list[HistoryPair] = Field(min_length=1, max_length=2)
    proof: str = Field(pattern=PROOF)


class ChatTurn(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    ticket: str = Field(pattern=PROOF)
    message: str = Field(max_length=160)
    consent: bool
    prior: Prior | None = None


class HistoryTurn(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    ticket: str = Field(pattern=PROOF)
    message: str = Field(max_length=160)
    consent: bool
    historyVersion: int = Field(ge=2, le=2)
    conversation: str = Field(pattern=r"^[a-f0-9]{32}$")
    history: SignedHistory | None = None


PROPOSALS = frozenset({"none", "open_explore", "open_date", "open_movies", "open_events", "open_saved"})
PROPOSAL_PROMPT = (
    " 아래는 모든 사용자의 동일한 앱 메뉴 이름이다. 현재 화면이나 데이터는 모른다. "
    "답변에 도움이 될 때만 앱 화면 열기 제안을 하나 고른다. "
    "open_explore 장소 찾기, open_date 데이트, open_movies 영화, "
    "open_events 공연 행사, open_saved 저장한 장소. 일반 대화라면 none. "
    "실행했다고 말하지 말고 사용자가 선택하게 한다. "
    'JSON 객체 {"reply":"짧은 한국어 답변","proposal":"위 목록 중 하나"}만 출력한다.'
)


class ProposalTurn(HistoryTurn):
    proposalVersion: int = Field(ge=1, le=3, strict=True)
    consentVersion: int = Field(ge=4, le=4)
    webSearchVersion: int | None = Field(default=None, ge=1, le=1, strict=True)
    nativeToolsVersion: int | None = Field(default=None, ge=1, le=1, strict=True)
    nativeToolsConsent: bool | None = Field(default=None, strict=True)


class SemanticTurn(HistoryTurn):
    """Explicit negotiation. Neither search arguments nor a prior offer are input."""
    proposalVersion: int = Field(ge=4, le=4)
    semanticEventsVersion: int = Field(ge=1, le=1)
    turn: str = Field(pattern=r"^[a-f0-9]{32}$")
    consentVersion: int = Field(ge=4, le=4)
    nativeToolsVersion: int = Field(ge=1, le=1)
    nativeToolsConsent: bool
    webSearchVersion: int = Field(ge=1, le=1)
    webSearchConsent: bool
    groundedConsentVersion: int = Field(ge=3, le=3)
    groundedConsent: bool


COURSE_PROPOSAL = (
    " 코스를 요청했을 때 사용자가 추천 결과 미리보기를 원하면 preview_course도 제안할 수 있다. "
    "지역이나 취향이 부족하면 먼저 자연스럽게 물어보고, 이미 알고 있는 말을 반복하지 마라. "
    "앱이 실제 장소를 확인하며, 네가 실제 장소를 찾거나 일정을 만들었다고 말하지 마라."
)


DIALOGUE_PROPOSAL = (
    "너는 단둘이 앱에서 커플의 데이트 계획, 장소 선택과 일정을 돕는 동반자야. 인사와 이름 질문, 사담은 짧고 따뜻하게 받아줘. 네 이름은 단둘이야. "
    "맥락상 전문 상담이나 역할과 무관한 질문이면 길게 설명하지 말고, 한 문장으로 따뜻하게 범위를 알리며 관련 주제로 이끌어. 이때 proposal은 반드시 none. "
    "데이트 계획을 원할 때만 다음 단계를 도와줘. "
    "사담과 날씨, 후기만 묻는 질문에는 답하고 none. 리뷰·혼잡도·영업 여부를 확인하거나 순위를 매겼다고 하지 마. "
    "장소를 찾는 대화에서 지역과 종류가 모이면 더 묻지 말고 open_explore로 앱에서 후보를 볼 수 있게 안내해. "
    "앞 대화에 이어 보여줘, 카페 먼저, 한옥?, 리뷰 보고 몇 곳 추천처럼 조건을 좁혀도 장소 찾기라면 open_explore. "
    "후기 기준을 요청한 경우에만 그 기준은 확인할 수 없다고 짧게 알려줘. 코스를 원하지만 동네가 없으면 ask_course로 동네 하나만 물어봐. "
    "특정 활동이나 가게가 필수인 데이트라면 그 장소부터 찾아. 지역이 필요하면 한 번만 묻고, 짧은 지역 답변에도 open_explore를 써. 특정 가게를 가고 싶거나 그곳을 넣은 데이트를 원하면 분위기나 지역을 반복해서 묻지 말고 open_explore로 지점 확인을 제안해. "
    "여러 장소 코스를 원하고 동네와 종류가 있거나 알아서 코스 추천, 다른 코스, 한 장소 교체 요청이면 preview_course를 제안해. "
    "짧은 대답은 최근 대화와 연결해. 후보 비교는 버튼을 누른 뒤에만 진행돼. 장소나 일정을 조회하거나 바꿨다고 하지 마. 제안할 앱 기능이 있으면 해당 proposal을 꼭 선택하고 버튼을 누르라고 안내해. none이면 검색하겠다고 약속하지 마. "
    "명시적으로 검색이나 화면 열기를 원하면 open_explore(장소 검색), open_date(데이트), open_movies(영화), open_events(행사) 중 하나. "
    '실행 인자 없이 JSON {"reply":"자연스러운 한국어 답변","proposal":"위 이름 하나"}만 출력해. '
    '답변은 짧은 한두 문장으로 하고 JSON 외 설명이나 마크다운은 쓰지 마.'
)


WEB_SEARCH_PROPOSAL = (
    " 추가로 현재 앱에는 별도 웹 출처 검색을 제안하는 offer_web_search가 있다. "
    "지금 열리는 전시, 행사, 최신 공개 장소 정보 등 실제 웹 확인이 필요한 데이트 질문에는 open_explore, open_events, none 대신 offer_web_search를 고르세요. "
    "예를 들어 ‘지금 이 지역에서 볼 만한 전시가 있나요?’에는 offer_web_search로 웹 출처 검색을 제안해. "
    "지도만 안내하거나 이미 확인했다고 말하지 마. 검색은 아직 하지 않았으며 사용자가 서울 행정구와 종류를 선택하고 별도 동의, 검색어 확인과 검색 버튼을 누른 뒤에만 실행돼. "
    "검색어, URL 등의 실행 인자를 출력하지 마. 이미 말한 지역·종류를 다시 고르라고 하지 마. "
    "일상 대화나 단순 앱 메뉴 요청에는 기존 proposal을 유지해. 웹 결과도 최신 여부와 정확성을 확인해야 해. 제안 시에도 실제 장소, 행사명, 운영시간, 후기나 가격을 꾸며내지 마. "
)

# Plain fallback is deliberately Korean-only, unformatted, and cannot carry
# an action. Reject structural delimiters, code, links, identifiers, digits,
# known private context, and overt reasoning/refusal markers. No extraction.
PLAIN_PROPOSAL = re.compile(r"[가-힣 \t.,!?…~]+")
PLAIN_REJECT = re.compile(
    r"생각\s*과정|추론\s*과정|내부\s*지침|시스템\s*(?:프롬프트|메시지)|"
    r"사용자\s*(?:입력|요청)|답변\s*(?:작성|생성)\s*(?:과정|해야)|"
    r"정책\s*(?:위반|상|때문)|(?:응답|답변|요청)\s*(?:거부|할 수 없습니다)|"
    r"저장했|변경했|수정했|예약했|검색했|조회했|확인했|실행했"
)


def plain_proposal(reply):
    # No escaping, markdown stripping, substring extraction or structural
    # repair. Only the bounded response-format canonicalization above.
    try:
        compact = _REPLY_COMPACT_BREAKS.sub("", reply).translate(_REPLY_PUNCTUATION)
        reply = validated_reply(reply, limit=300, repair=True)
    except ProviderResponseError as error:
        if error.reason == "app_claim":
            raise
        return None
    except TypeError:
        return None
    if not PLAIN_PROPOSAL.fullmatch(reply) or not re.search(r"[가-힣]", reply):
        return None
    if any(PERSONAL_CONTEXT.search(text) or EXACT_PRIVATE.search(text) or PLAIN_REJECT.search(text)
           for text in (reply, compact)):
        return None
    return reply, "none"


def parse_proposal(reply, version=1, web_search=False):
    allowed = PROPOSALS
    if version >= 2:
        allowed = allowed | {"preview_course"}
    if version == 3:
        allowed = (allowed - {"open_saved"}) | {"ask_course"}
        if web_search:
            allowed = allowed | {"offer_web_search"}
    if not isinstance(reply, str) or len(reply) > 400:
        raise ProviderResponseError("shape")
    # Only an exact whole Markdown JSON wrapper is tolerated. Never extract
    # arbitrary substrings or display text that failed strict validation.
    fence = re.fullmatch(r"```(?:json)?[ \t]*\r?\n(.+?)\r?\n```", reply, flags=re.DOTALL)
    if fence:
        reply = fence.group(1)
    try:
        result = json.loads(reply, object_pairs_hook=unique)
    except (ValueError, TypeError, RecursionError):
        if version == 3 and not fence:
            fallback = plain_proposal(reply)
            if fallback:
                log.info("workers_chat reply_mode=plain_no_action")
                return fallback
        raise ProviderResponseError("proposal_json") from None
    if (not isinstance(result, dict) or set(result) != {"reply", "proposal"} or
            not isinstance(result["reply"], str) or not isinstance(result["proposal"], str)):
        raise ProviderResponseError("shape")
    reply_text = validated_reply(result["reply"], limit=300, repair=(version == 3))
    if result["proposal"] not in allowed:
        # Keep a separately validated natural reply on v3, but never repair
        # the action. Malformed objects/arguments still fail closed.
        if (version == 3 and re.fullmatch(r"[a-z_]{1,40}", result["proposal"])
                and plain_proposal(result["reply"])):
            log.info("workers_chat reply_mode=invalid_action_none")
            return reply_text, "none"
        raise ProviderResponseError("shape")
    return reply_text, result["proposal"]


class WorkerCourseTurn(DiscoverCourseTurn):
    consent: bool
    consentVersion: int = Field(ge=3, le=3)


class WorkerNarrativeCourseTurn(WorkerCourseTurn):
    narrativeVersion: int = Field(ge=1, le=1)


# Optional suggestion only. Keep the small vocabulary intentionally generic:
# no unverified names, venue facts, times, prices, hours, ratings or promises.
COURSE_COMMENTARY_WORD = re.compile(
    r"(?:두|분(?:이|의|과|은|도)?|둘(?:이|만|의)?|함께|천천히|여유롭게|가볍게|편하게|서로|잠깐|조금|하고|후|후에|이어서|"
    r"시간(?:을|도|이|은)?|한|잔(?:을|도)?|코스(?:를|도|에)?|장소(?:를|도|에서)?|대화(?:를|도)?|이야기(?:를|도|해|하며)?|얘기(?:를|도|해|하며)?|"
    r"쉬(?:어|면서|고|다가)|가(?:며|면)|마시(?:며|고)|마셔|먹(?:으며|고)|먹어|나누(?:며|고|면)|나눠|즐기(?:며|고)|즐겨|보(?:며|고|는)|둘러보(?:며|고)|둘러봐|"
    r"이어가(?:며|고)|이어가요|시작해|마무리해|해|보세요|어때요|좋겠어요|보면|좋을까요|괜찮겠어요)"
)
COURSE_COMMENTARY_GROUPS = {
    "food": r"식사|맛집|식당", "cafe": r"카페|커피|차", "walk": r"산책",
    "culture": r"전시|문화", "shop": r"쇼핑|소품숍|편집샵", "experience": r"체험|공방", "popup": r"팝업",
}
COURSE_COMMENTARY_PROMPT = (
    "Choose one prepared option using only the supplied categories and approximate straight-distance buckets. "
    "Prefer the requested category; for indoors intent avoid walk, but non-walk does not establish indoors. "
    'Optional commentary: one short Korean suggestion, max 60 characters, about the selected categories only. '
    'No venue names, facts, exact distance, price, hours, reviews, weather or promises. Use simple words. '
    'Use common Korean words such as 두 분이, 함께, 잠깐, 여유롭게, 하고, 후, 이야기, 나눠, 쉬어, 보세요, 어때요. '
    'Only mention selected categories in their listed order. Return JSON with index, reason, and optional commentary. '
    'or omit commentary when unsure. Index and reason must be valid for the selected option.'
)


def safe_course_commentary(text, groups):
    if (not isinstance(text, str) or not 8 <= len(text) <= 60 or
            not re.fullmatch(r"[가-힣]+(?: [가-힣]+)*[.?]", text) or
            not re.search(r"(?:보세요|어때요|좋겠어요|좋을까요|괜찮겠어요)[.?]$", text)):
        return False
    position = 0
    mentioned = set()
    words = text[:-1].split(" ")
    for word in words:
        if COURSE_COMMENTARY_WORD.fullmatch(word):
            continue
        matched = None
        for i, group in enumerate(groups[position:], start=position):
            pattern = COURSE_COMMENTARY_GROUPS.get(group)
            if pattern and re.fullmatch(r"(?:" + pattern + r")(?:을|를|에서|도|와|과|이|가|에|에는)?", word):
                matched = i
                break
        if matched is None:
            return False
        position = matched
        mentioned.add(groups[matched])
    # Explicit transitions require at least two actual ordered categories;
    # generic conjunctions and same-category suggestions remain allowed.
    return not any(word in ("후", "후에", "이어서") for word in words) or len(mentioned) >= 2



def validate_worker_course_narrative(answer, context):
    if not isinstance(answer, str) or len(answer) > 400:
        raise ValueError("invalid_response")
    result = json.loads(answer, object_pairs_hook=unique)
    if not isinstance(result, dict) or set(result) not in ({"index", "reason"}, {"index", "reason", "commentary"}):
        raise ValueError("invalid_response")
    chosen = validate_course(json.dumps({"index": result["index"], "reason": result["reason"]}), context)
    commentary = result.get("commentary")
    if safe_course_commentary(commentary, context["options"][chosen["index"]]["groups"]):
        chosen["commentary"] = commentary
    return chosen


def config():
    if os.getenv("DANDURI_WORKERS_CHAT") != "1" or os.getenv("DANDURI_WORKERS_AI_FREE_CONFIRMED") != "1":
        return None
    account = os.getenv("DANDURI_WORKERS_AI_ACCOUNT_ID", "")
    token = os.getenv("DANDURI_WORKERS_AI_TOKEN", "")
    if not re.fullmatch(r"[a-fA-F0-9]{32}", account) or not token.strip():
        return None
    return account, token


def quota_limits():
    defaults = (10, 20, 2)
    # Higher operator limits require an additional explicit free-capacity
    # attestation; absent/invalid configuration never raises the default.
    if (os.getenv("DANDURI_WORKERS_AI_FREE_CONFIRMED") != "1" or
            os.getenv("DANDURI_WORKERS_CHAT_LIMITS_FREE_CONFIRMED") != "1"):
        return defaults
    fields = ("SEAT_DAY", "GLOBAL_DAY", "GLOBAL_MINUTE")
    values = [os.getenv("DANDURI_WORKERS_CHAT_LIMIT_" + name, str(default))
              for name, default in zip(fields, defaults)]
    if any(not re.fullmatch(r"[1-9][0-9]{0,2}", value) for value in values):
        return defaults
    seat, day, minute = map(int, values)
    # Large two-person trial capacity is separately opted in. This remains
    # an attempt ceiling, not a Neuron budget or verification of billing.
    high_capacity = os.getenv("DANDURI_WORKERS_CHAT_HIGH_CAPACITY_FREE_CONFIRMED") == "1"
    seat_max, day_max, minute_max = (150, 300, 20) if high_capacity else (50, 100, 4)
    return (seat, day, minute) if 1 <= seat <= seat_max and seat <= day <= day_max and 1 <= minute <= minute_max else defaults


@dataclass(frozen=True)
class Reservation:
    accepted: bool
    category: str = ""
    seconds: int = 0
    reason: str = ""

    def __bool__(self):
        return self.accepted


def quota_path(main):
    # main also enforces PostgreSQL at hosted startup. Fail closed here
    # in case of configuration drift; never reset free counters on a
    # hosted ephemeral filesystem. Preserve local development storage.
    database = main.DATABASE
    if main.HOSTED and (not isinstance(database, str) or not database.startswith(("postgresql://", "postgres://"))):
        log.warning("workers_chat failure=quota_storage")
        raise HTTPException(503, "unavailable")
    if database:
        return database
    if Path(os.getenv("DANDURI_AI_QUOTA_PATH", str(main.CACHE))) != main.CACHE:
        log.warning("workers_chat failure=quota_storage")
        raise HTTPException(503, "unavailable")
    return main.CACHE


# Bridge a provider rejection to the durable shared cooldown without a
# fail-open window if the HTTP response deadline expires during commit.
# This nonpersistent guard covers this single-worker deployment only; the
# database remains authoritative across workers/restarts once committed.
_PENDING_LOCK = threading.Lock()
_PENDING_LIMITS = {}
_COOLDOWN_TASKS = set()


def _pending_key(path, category):
    return hashlib.sha256(str(path).encode()).digest(), category


def _prune_pending(now):
    for key, until in list(_PENDING_LIMITS.items()):
        if until <= now:
            _PENDING_LIMITS.pop(key, None)


def pending_provider_limit(path, now=None):
    now = int(time.time()) if now is None else now
    with _PENDING_LOCK:
        _prune_pending(now)
        for category in ("daily", "busy"):
            value = _PENDING_LIMITS.get(_pending_key(path, category))
            if value:
                return Reservation(False, category, max(1, value - now))
    return Reservation(True)


def mark_provider_limit(path, category):
    now = int(time.time())
    until = (int(datetime.fromtimestamp(now, UTC).replace(hour=0, minute=0, second=0,
                                                          microsecond=0).timestamp()) + 86400
             if category == "daily" else now + 60)
    key = _pending_key(path, category)
    with _PENDING_LOCK:
        _prune_pending(now)
        until = max(until, _PENDING_LIMITS.get(key, 0))
        _PENDING_LIMITS[key] = until
    return max(1, until - now)


async def persist_provider_limit(path, category):
    try:
        seconds = await asyncio.to_thread(cooldown, path, category)
    except Exception:
        # Keep the in-process block until its original expiry; do not log a
        # path, account, provider response, exception text or private data.
        log.warning("workers_chat failure=cooldown_storage")
        return None
    # Retain the local guard through expiry even after commit, so a turn
    # that checked the DB before the rejection cannot slip through after
    # the commit removes the pending window and before sending upstream.
    return seconds


def active_cooldown(db, now, path):
    pending = pending_provider_limit(path, now)
    if not pending:
        return pending
    blocked = db.execute("SELECT singleton,until FROM workers_chat_cooldown WHERE singleton IN (1,2) AND until>? ORDER BY singleton LIMIT 1", (now,)).fetchone()
    if blocked:
        kind, until = blocked
        return Reservation(False, "daily" if kind == 1 else "busy", max(1, int(until)-now))
    return Reservation(True)


def recheck_cooldown(path: Path | str):
    pending = pending_provider_limit(path)
    if not pending:
        return pending
    # A different request could hit a provider limit while this reserved
    # turn waits. Read the same durable guard; do not charge again.
    with transaction(path, quota=True) as db:
        db.execute("CREATE TABLE IF NOT EXISTS workers_chat_cooldown (singleton INT PRIMARY KEY, until BIGINT NOT NULL)")
        return active_cooldown(db, int(time.time()), path)


def reserve(path: Path | str, seat: str):
    pending = pending_provider_limit(path)
    if not pending:
        return pending
    now = int(time.time())
    day = int(datetime.fromtimestamp(now, UTC).replace(hour=0, minute=0, second=0,
                                                       microsecond=0).timestamp())
    seat_limit, day_limit, minute_limit = quota_limits()
    with transaction(path, quota=True) as db:
        db.execute("CREATE TABLE IF NOT EXISTS workers_chat_attempts (at BIGINT NOT NULL, seat_hash TEXT NOT NULL)")
        db.execute("CREATE TABLE IF NOT EXISTS workers_chat_cooldown (singleton INT PRIMARY KEY, until BIGINT NOT NULL)")
        db.execute("DELETE FROM workers_chat_attempts WHERE at < ?", (min(day, now-59),))
        guard = active_cooldown(db, now, path)
        if not guard:
            return guard
        total, recent, own = db.execute(
            "SELECT count(CASE WHEN at>=? THEN 1 END), count(CASE WHEN at>=? THEN 1 END), "
            "count(CASE WHEN at>=? AND seat_hash=? THEN 1 END) FROM workers_chat_attempts",
            (day, now-59, day, seat)).fetchone()
        if total >= day_limit or own >= seat_limit:
            return Reservation(False, "daily", max(1, day+86400-now), "global_day" if total >= day_limit else "seat_day")
        if recent >= minute_limit:
            oldest = db.execute("SELECT at FROM workers_chat_attempts WHERE at>=? ORDER BY at LIMIT 1 OFFSET ?",
                                (now-59, recent-minute_limit)).fetchone()[0]
            return Reservation(False, "minute", max(1, int(oldest)+60-now))
        db.execute("INSERT INTO workers_chat_attempts VALUES (?,?)", (now, seat))
        return Reservation(True)


def cooldown(path: Path | str, category="daily"):
    now = int(time.time())
    day = int(datetime.fromtimestamp(now, UTC).replace(hour=0, minute=0, second=0, microsecond=0).timestamp())
    until = day+86400 if category == "daily" else now+60
    with transaction(path, quota=True) as db:
        db.execute("INSERT INTO workers_chat_cooldown VALUES(?,?) ON CONFLICT(singleton) "
                   "DO UPDATE SET until=CASE WHEN workers_chat_cooldown.until>excluded.until "
                   "THEN workers_chat_cooldown.until ELSE excluded.until END", (1 if category == "daily" else 2, until,))
    return max(1, until-now)


def provider_limit(response):
    # Cloudflare's numeric error codes are the only evidence of a temporary
    # capacity rejection. Do not log or pass through error text or headers.
    if response.status_code not in (429, 503) or len(response.content) > 16384:
        return ""
    try:
        body = json.loads(response.content, object_pairs_hook=unique)
    except (ValueError, TypeError, RecursionError):
        return ""
    if not isinstance(body, dict) or body.get("success") is not False:
        return ""
    errors = body.get("errors")
    if not isinstance(errors, list) or not errors or len(errors) > 8 or any(
            not isinstance(error, dict) or type(error.get("code")) is not int for error in errors):
        return ""
    codes = {error["code"] for error in errors}
    return "daily" if codes == {3036} else "busy" if codes == {3040} else ""


def limit_error(category, seconds, reason=""):
    headers = {"Retry-After": str(max(1, min(86400, seconds))), "X-Danduri-AI-Status": category}
    if category == "daily":
        # Only fixed coarse causes, never counts, IDs or provider diagnostics.
        # Existing singleton cooldown records contain no cause and stay unknown.
        headers["X-Danduri-AI-Reason"] = reason if reason in ("seat_day", "global_day", "provider_day") else "unknown_day"
    return HTTPException(503 if category == "busy" else 429,
                         "unavailable" if category == "busy" else "quota", headers=headers)


def parse_provider_reply(response, narrative_course=False, structured_proposal=False, *, ranking=False):
    if len(response.content) > 65536:
        raise ProviderResponseError("oversized")
    try:
        result = json.loads(response.content, object_pairs_hook=unique)
    except (ValueError, TypeError, RecursionError):
        raise ProviderResponseError("envelope_json") from None
    if not isinstance(result, dict):
        raise ProviderResponseError("shape")
    choices = result.get("choices")
    if not isinstance(choices, list) or not choices or not isinstance(choices[0], dict):
        raise ProviderResponseError("shape")
    choice = choices[0]
    message = choice.get("message")
    if not isinstance(message, dict) or message.get("role", "assistant") != "assistant":
        raise ProviderResponseError("shape")
    if ranking and (len(choices) != 1 or message.get("role") != "assistant" or
                    message.get("reasoning") or message.get("reasoning_content") or
                    result.get("error") or result.get("success") is False):
        raise ProviderResponseError("shape")
    finish = choice.get("finish_reason")
    if finish in ("tool_calls", "function_call") or message.get("tool_calls") or message.get("function_call"):
        raise ProviderResponseError("tool_calls")
    if finish == "content_filter" or message.get("refusal"):
        raise ProviderResponseError("refusal")
    if finish == "length":
        raise ProviderResponseError("finish_length")
    if finish != "stop":
        raise ProviderResponseError("finish_other")
    reply = message.get("content")
    if reply is None or (isinstance(reply, str) and not reply.strip()):
        if message.get("reasoning_content") or message.get("reasoning"):
            raise ProviderResponseError("reasoning_only")
        raise ProviderResponseError("empty")
    if not isinstance(reply, str):
        raise ProviderResponseError("shape")
    if narrative_course or structured_proposal or ranking:
        # The bounded structured validator independently discards unsafe optional prose.
        # Do not normalize, log or expose raw JSON. Ordinary chat keeps its existing filter.
        if len(reply) > 400:
            raise ProviderResponseError("oversized")
        return reply
    # Keep the original narrow whitespace normalization and privacy screen.
    # Never use reasoning, refusal, tools or other fields as the answer.
    reply = re.sub(r"[\r\n\t]+", " ", reply).strip()
    return validated_reply(reply, limit=400)


# Ordinary chat only signs a suggestion. The separate grounded event
# protocol can request a single empty web offer, subject to confirmation.
NATIVE_OFFERS = {
    "offer_web_search": "웹 출처 검색",
    "open_explore": "장소 찾기",
    "open_events": "공연·행사 보기",
    "open_movies": "영화 보기",
    "open_date": "데이트 화면 열기",
    "preview_course": "코스 미리보기",
}
NATIVE_PROMPT = (
    " 일상 대화는 한국어로 짧고 따뜻하게 답해. 앱 기능이 필요하면 제안 도구 하나만 골라. "
    "사용자가 선택하기 전에는 검색도 저장도 하지 않아. 이미 확인했거나 나중에 알려준다고 말하지 마. "
    "구체적인 가게나 필수 활동은 장소 찾기부터, 지역과 조건이 갖춰진 코스는 코스 미리보기를 제안해. "
    "지역이 빠진 코스는 동네만 물어봐. 최근 대답을 이어가고 같은 질문을 반복하지 마. "
    "평점, 영업시간, 혼잡도나 행사 정보를 지어내지 마. 일반 답변은 JSON 없이 한두 문장으로 해."
)

# Tells the model about the display limits that the unchanged reply checks below
# already enforce. This is guidance only: never a reason to relax a check. It
# names plain writing rules, not the claims or private data that are screened.
REPLY_STYLE = (
    " 사용자가 읽을 답변 문장은 한글과 마침표, 쉼표, 느낌표, 물음표로만 써. "
    "숫자, 영어, 이모지, 따옴표, 괄호, 콜론, 별표와 목록은 쓰지 말고 메뉴 이름도 기호 없이 적어. "
    "걸리는 시간, 날짜와 금액은 말하지 마. 함께 가는 사람은 두 사람이라고 불러. "
    "방탈출 이야기는 문제와 단서라는 말로 하고, 문의가 필요하면 매장에 직접 물어보라고만 해."
)
REPLY_STYLE_JSON = REPLY_STYLE + " JSON 틀은 그대로 두고 이 규칙은 reply 값에만 적용해."


def native_available():
    return os.getenv("DANDURI_WORKERS_NATIVE_TOOLS") == "1"


def native_definitions(web):
    return [{"type": "function", "function": {
        "name": name, "description": label + " 제안만 표시. 실행은 별도 사용자 확인 필요.",
        "parameters": {"type": "object", "properties": {}, "required": [], "additionalProperties": False},
    }} for name, label in NATIVE_OFFERS.items() if web or name != "offer_web_search"]


# Native content is a dedicated message field, never a broken JSON proposal
# to salvage. Check both canonical and break-stripped forms as in v3.
_NATIVE_PROSE = re.compile(r"[가-힣A-Za-z .,!?~·'’()\-❤\ufe0f\U0001f300-\U0001faff]+")
_NATIVE_META = re.compile(
    r"(?i)reasoning|chain\s*of\s*thought|system\s*prompt|assistant|tool\s*call|"
    r"proposal|function\s*call|thinking|https?|www\.|[a-z]\.[a-z]|"
    r"saved|executed|booked|searched|verified|confirmed|completed"
)


_CLAIM_MARK = re.compile(r"(?i).+했|saved|executed|booked|searched|verified|confirmed|completed")
_LINK_MARK = re.compile(r"(?i)https?|www\.|[a-z]\.[a-z]")


def marker_check(*forms):
    """Name the first screen that an already refused reply failed. Never a verdict.

    Returns one fixed word, never the match, its position or the length.
    """
    if any(SECRET_OR_PRIVATE.search(form) for form in forms):
        return "secret"
    if any(PERSONAL_CONTEXT.search(form) for form in forms):
        return "personal"
    marks = [found[0] for form in forms for pattern in (PLAIN_REJECT, _NATIVE_META) for found in pattern.finditer(form)]
    if any(_CLAIM_MARK.fullmatch(mark) for mark in marks):
        return "claim"
    if any(not _LINK_MARK.fullmatch(mark) for mark in marks):
        return "role"
    if any(EXACT_PRIVATE.search(form) for form in forms):
        return "time_money"
    if not marks and any(not _NATIVE_PROSE.fullmatch(form) or not re.search(r"[가-힣]", form) for form in forms):
        return "charset"
    return "other"


def native_companion(value):
    # The original strict screen. Text beside any tool call only gets this one.
    text = validated_reply(value, limit=300, repair=True)
    compact = _REPLY_COMPACT_BREAKS.sub("", value).translate(_REPLY_PUNCTUATION)
    if (not _NATIVE_PROSE.fullmatch(text) or not re.search(r"[가-힣]", text)
            or any(PERSONAL_CONTEXT.search(form) or EXACT_PRIVATE.search(form)
                   or PLAIN_REJECT.search(form) or _NATIVE_META.search(form)
                   for form in (text, compact))):
        raise ProviderResponseError("unsafe_marker", check=marker_check(text, compact))
    return text


# Second chance for a displayed reply without a tool call. Only these closed
# expressions are excused, and only inside generic advice (see _ADVICE_WORD).
_EMPHASIS = re.compile(r"(?<!\*)(\*{1,2})(?![\s*])([^*\r\n]{1,80})(?<!\s)\1(?!\*)")
_QUOTES = str.maketrans("", "", "\"“”‘")
_RANGE = r"(?<![0-9A-Za-z가-힣.,:/~-])[1-9][0-9]?(?:\s?[~-]\s?[1-9][0-9]?)?"
_COUNT = (_RANGE + r"\s?(?:가지(?!하)|군데|번째|곳|편|개(?!월|년)|잔|곡)|"
          r"(?:(?<![가-힣])(?:한두|두세|한|두|세|네)|" + _RANGE + r")\s?시간\s?(?:정도|쯤|가량)"
          r"(?!\s*(?:뒤|후|전|이후|이전|이내|지나))")
# "두 분" counts people; minutes use Sino-Korean numerals. A partner noun must
# open its sentence, which excludes "내/우리/제 여자친구".
_EXCUSED = re.compile(
    r"(?P<count>" + _COUNT + r")|(?P<pair>(?<![가-힣])두\s?분)|"
    r"(?P<partner>(?:(?<![\s\S])|(?<=[.!?])|(?<=[.!?]\s))(?:여자|남자)친구(?:에게|한테|와|랑)(?:는|도|만)?(?=\s))")
_NEUTRAL = {"count": "여럿", "pair": "둘이", "partner": "연인과"}
_PARTICLE = (r"(?:에게|한테|께서|께|으로|로|이서|이랑|랑|이나|나|은|는|이|가|을|를|의|에|도|만|와|과|씩|정도|쯤)")
# Deletion is deliberately broader than acceptance: no position conditions.
_SPLITTER = (r"(?:\s*(?:[1-9][0-9]?(?:\s?[~-]\s?[1-9][0-9]?)?\s?(?:가지|군데|번째|곳|편|개|잔|곡)|"
             r"(?:한두|두세|한|두|세|네|[1-9][0-9]?(?:\s?[~-]\s?[1-9][0-9]?)?)\s?시간\s?(?:정도|쯤|가량)|"
             r"두\s?분|(?:여자|남자)친구(?:에게|한테|와|랑)(?:는|도|만)?|[\"“”‘*:])")
_LABEL = re.compile(r"(?<=[가-힣])\s?:\s+(?=[가-힣A-Za-z0-9])")
# Closed vocabulary for the second chance. Any unknown word rejects the reply,
# so it cannot name or describe a venue, event, person, price or status.
_IDEA = (r"(?:산책|영화|보드게임|게임|독서|요리|음악|노래|운동|휴식|대화|이야기|질문|편지|책|차|데이트|실내|"
         r"활동|아이디어|방법|선택지|주제|취향|기분|하루|사람|연인|추천|예시)")
_ADVICE_WORD = re.compile(
    _IDEA + r"(?:이나|나|은|는|이|가|을|를|도|만|의|에|로|으로|와|과|끼리|이요|예요|이에요)?|"
    r"(?:여럿|둘이|연인과)(?:은|이|을|도|만|씩|로|의)?|정도|정도만|정도면|"
    r"두|한두|가지|서로|함께|같이|천천히|편하게|가볍게|여유롭게|잠깐|조금|먼저|하나씩|오늘|오늘은|예를|들면|들어|"
    r"보는|걷는|하는|쓰는|나누는|듣는|읽는|건|것도|이어|맞춰|골라|골라도|걸어|걸어도|해|해도|써|나눠|읽어|쉬어|"
    r"주고받아|산책해|산책하며|이야기해|이야기하며|이야기하기|대화해|"
    r"좋아요|좋겠어요|어때요|보세요|볼까요|할까요|괜찮아요|충분해요|추천해요|있어요|안녕하세요|반가워요")
_BARE_EXISTENCE = re.compile(r"(?<!아이디어가)(?<!방법이)(?<!선택지가)\s*있어요")


def _guard_forms(text):
    """Return guard-only forms: neutral words first, then deleted and joined.

    Every excusable expression and mark is deleted with its spacing, then
    also with one or all trailing particles, so none of them can split a guarded phrase.
    """
    plain = text.translate(_QUOTES)
    neutral = _EXCUSED.sub(lambda found: _NEUTRAL[found.lastgroup], plain)
    joined = [re.sub(_SPLITTER + tail + r")+\s*", "", text) for tail in ("", _PARTICLE + "?", _PARTICLE + "*")]
    return _LABEL.sub(", ", neutral), neutral, *joined


def _advice_only(neutral):
    words = re.findall(r"[가-힣A-Za-z0-9]+", re.sub("['’]", "", neutral))
    return (all(_ADVICE_WORD.fullmatch(word) for word in words)
            and not _BARE_EXISTENCE.search(re.sub(r"\s+", "", neutral)))


def native_reply(value):
    try:
        return native_companion(value)
    except ProviderResponseError as error:
        if error.reason != "unsafe_marker":
            raise
    from .semantic_events import PROMISE
    # Unwrap emphasis for display, but also screen the untouched original.
    shown = _EMPHASIS.sub(r"\2", value)
    text = validated_reply(shown, limit=300, repair=True)
    sources = [form.translate(_REPLY_PUNCTUATION) for source in (value, shown)
               for form in (_REPLY_BREAKS.sub(" ", source), _REPLY_COMPACT_BREAKS.sub("", source))]
    guarded = [form for source in (text, sources[-1]) for form in _guard_forms(source)]
    if (not _NATIVE_PROSE.fullmatch(guarded[0]) or not re.search(r"[가-힣]", text)
            or len(re.findall(r"[0-9]", text)) > 4
            or any(PERSONAL_CONTEXT.search(form) or EXACT_PRIVATE.search(form) for form in guarded)
            or any(pattern.search(form) for form in (*sources, *guarded)
                   for pattern in (SECRET_OR_PRIVATE, PLAIN_REJECT, _NATIVE_META))
            or any(PROMISE.search(re.sub(r"\s+", "", form)) for form in (*sources, *guarded))
            or not _advice_only(guarded[0])):
        raise ProviderResponseError("unsafe_marker", check=marker_check(text, *sources, *guarded))
    return text


def valid_native_call_id(value):
    # The provider owns this opaque correlation string; neither prefixes nor
    # format beyond bounded URL/control-free ASCII are part of our contract.
    return isinstance(value, str) and re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]{0,127}", value) is not None


def discard_native_companion(value):
    # Only use this after a strict single native call has been validated.
    # Some providers emit prose/whitespace alongside tool_calls. Never sign,
    # display, log, retain or replay it. Reject unsafe or malformed text.
    if value is None:
        return
    if not isinstance(value, str) or len(value) > 300:
        raise ProviderResponseError("semantic_mixed")
    if re.fullmatch(r"[ \t\r\n]*", value):
        return
    try:
        neutral = native_companion(value)
        # Do not turn a prospective refusal into a search offer. Compact
        # whitespace catches polite/spaced negatives; truthful past tense
        # ("아직 검색하지 않았어요") is not a refusal. Exclude "제안해"
        # from the separate "안 해" pattern.
        if re.search(r"죄송|거절|불가능|수없|하지못|못하|지않(?:을|겠|으려|기로)|"
                     r"(?<!제)안(?:해|할|하겠|찾|검색|조회|확인|제안)",
                     re.sub(r"\s+", "", neutral)):
            raise ProviderResponseError("semantic_mixed")
    except ProviderResponseError:
        raise ProviderResponseError("semantic_mixed") from None


def native_receipt(name):
    return "앱 제안 · " + NATIVE_OFFERS[name] + " · 실행 전"


def native_message(response):
    if len(response.content) > 65536:
        raise ProviderResponseError("oversized")
    try:
        data = json.loads(response.content, object_pairs_hook=unique)
    except (ValueError, TypeError, RecursionError):
        raise ProviderResponseError("envelope_json") from None
    choices = data.get("choices") if isinstance(data, dict) else None
    if not isinstance(choices, list) or len(choices) != 1 or not isinstance(choices[0], dict):
        raise ProviderResponseError("shape")
    choice = choices[0]
    msg = choice.get("message")
    if not isinstance(msg, dict) or msg.get("role") != "assistant" or msg.get("refusal") or msg.get("function_call"):
        raise ProviderResponseError("shape")
    return data, choice, msg


def native_offer(response, web, *, event_offer=False):
    data, choice, msg = native_message(response)
    calls = msg.get("tool_calls")
    content = msg.get("content")
    if event_offer:
        if (data.get("error") or data.get("success") is False or msg.get("reasoning") or
                msg.get("reasoning_content") or msg.get("function_call") is not None or
                msg.get("tool_call_id") is not None or
                type(choice.get("index", 0)) is not int or choice.get("index", 0) != 0):
            raise ProviderResponseError("tool_calls")
    elif content is not None and content != "":
        content = native_companion(content) if calls else native_reply(content)
    elif msg.get("reasoning") or msg.get("reasoning_content"):
        raise ProviderResponseError("reasoning_only")
    if not event_offer and choice.get("finish_reason") == "stop" and (calls is None or calls == []) and content:
        return content, "none", False
    if choice.get("finish_reason") != "tool_calls" or not isinstance(calls, list) or len(calls) != 1:
        raise ProviderResponseError("tool_calls")
    call = calls[0]
    if (not isinstance(call, dict) or call.get("type") != "function" or
            set(call) - {"id", "type", "function", "index"}):
        raise ProviderResponseError("tool_calls")
    fn = call.get("function")
    if not isinstance(fn, dict) or set(fn) != {"name", "arguments"}:
        raise ProviderResponseError("tool_calls")
    name, args = fn["name"], fn["arguments"]
    if (not isinstance(name, str) or name not in NATIVE_OFFERS or
            (name == "offer_web_search" and not web) or
            not isinstance(args, str) or not re.fullmatch(r"\{[ \t\r\n]*\}", args)):
        raise ProviderResponseError("tool_calls")
    if event_offer:
        call_id = call.get("id")
        if (name != "offer_web_search" or not valid_native_call_id(call_id) or
                type(call.get("index", 0)) is not int or call.get("index", 0) != 0):
            raise ProviderResponseError("tool_calls")
        discard_native_companion(content)
        return call_id
    # Sign the fixed non-execution receipt, never an empty or fabricated AI
    # utterance. On replay it is context only, never dispatched as a call.
    return content or native_receipt(name), name, not content


async def complete(settings, messages, narrative_course=False, structured_proposal=False, native_web=None, *,
                   ranking=False, event_offer=False, semantic=False, semantic_required=False):
    account, token = settings
    # Fixed model; this is one completion even on malformed/unsupported calls.
    options = {"tool_choice": "none"} if native_web is None else {
        "tools": native_definitions(native_web), "parallel_tool_calls": False, "tool_choice": "auto"}
    if semantic:
        from . import semantic_events
        options = {"tools": [semantic_events.definition()], "parallel_tool_calls": False,
                   "tool_choice": {"type": "function", "function": {"name": "offer_web_search"}} if semantic_required else "auto"}
    elif event_offer:
        options = {"tools": [tool for tool in native_definitions(True)
                             if tool["function"]["name"] == "offer_web_search"],
                   "parallel_tool_calls": False, "tool_choice": "auto"}
    async with httpx.AsyncClient(timeout=9, follow_redirects=False, trust_env=False) as client:
        response = await client.post(
            f"https://api.cloudflare.com/client/v4/accounts/{account}/ai/v1/chat/completions",
            headers={"Authorization": f"Bearer {token}"},
            json={"model": MODEL, "messages": messages, "max_completion_tokens": 160,
                  "temperature": 0.6, "stream": False, "store": False, **options,
                  "chat_template_kwargs": {"enable_thinking": False},
                  "options": {"rejectIfBusy": True}})
        response.raise_for_status()
        if semantic:
            return semantic_events.parse_response(response, required=semantic_required)
        if event_offer:
            return native_offer(response, True, event_offer=True)
        if native_web is not None:
            return native_offer(response, native_web)
        return parse_provider_reply(response, narrative_course, structured_proposal, ranking=ranking)


async def provider_error(path, error, deadline=None):
    category = provider_limit(error.response)
    if category or error.response.status_code == 429:
        # Undiagnosable 429 remains conservatively blocked for the day.
        reason = "provider_day" if category == "daily" else ""
        category = category or "daily"
        seconds = mark_provider_limit(path, category)
        task = asyncio.create_task(persist_provider_limit(path, category))
        _COOLDOWN_TASKS.add(task)
        task.add_done_callback(_COOLDOWN_TASKS.discard)
        try:
            async with asyncio.timeout_at(deadline):
                stored = await asyncio.shield(task)
            seconds = stored or seconds
        except TimeoutError:
            # The known rejection can be returned immediately. The retained
            # task continues its durable write; the local guard blocks peers.
            pass
        return limit_error(category, seconds, reason)
    return HTTPException(503, "unavailable")


def sign_receipt(token, account, at, purpose, values=()):
    encoded = json.dumps([purpose, account, at, *values], ensure_ascii=False, separators=(",", ":")).encode()
    return f"{at}." + hmac.digest(token.encode(), encoded, "sha256").hex()


# Ordinary chat has a single budget across authentication, quota and provider,
# not just the upstream HTTP request. Keep a margin beneath the client timer.
ORDINARY_CHAT_DEADLINE = 17

async def handle(request, main):
    deadline = asyncio.get_running_loop().time() + ORDINARY_CHAT_DEADLINE
    main.require_web_origin(request)
    settings = config()
    if not settings:
        raise HTTPException(404, "disabled")
    path = quota_path(main)
    token = couple.session_token(request)
    if not token or request.headers.get("authorization"):
        raise HTTPException(401, "unauthorized")
    try:
        # Before the request type is known, bound shared auth/body preflight.
        async with asyncio.timeout_at(deadline):
            account = await main.analysis_account(request)
            if not re.fullmatch(r"couple:.+:[12]", account):
                raise HTTPException(403, "invalid_scope")
            body = bytearray()
            async for chunk in request.stream():
                if len(body)+len(chunk)>8192:
                    raise HTTPException(413, "input_too_large")
                body.extend(chunk)
    except TimeoutError:
        log.warning("workers_chat failure=deadline")
        raise HTTPException(503, "unavailable") from None

    def sign(at, purpose, values=()):
        return sign_receipt(token, account, at, purpose, values)

    def valid(proof, purpose, seconds, values=()):
        at = int(proof.split(".")[0])
        return 0 <= time.time()-at < seconds and hmac.compare_digest(proof, sign(at, purpose, values))

    try:
        payload = json.loads(body, object_pairs_hook=unique)
        if payload == {"capability": True} and payload["capability"] is True:
            # No inference or external search on readiness; only a nonsecret
            # configured availability bit, and no new field when disabled.
            from . import grounded_route, semantic_events, tavily_route
            return {"ticket": sign(int(time.time()), "workers-chat"), "proposalVersion": 3,
                    **({"semanticEventsVersion": 1} if semantic_events.enabled() else {}),
                    **({"groundedEventsVersion": 1} if grounded_route.enabled() else {}),
                    **({"groundedToolVersion": 1} if grounded_route.tool_enabled() else {}),
                    **({"nativeToolsVersion": 1} if native_available() else {}),
                    **({"webSearch": True, "webSearchVersion": 1} if tavily_route.available(main) else {})}
        course = isinstance(payload, dict) and payload.get("kind") == "choose_course"
        narrative = course and "narrativeVersion" in payload
        expanded = isinstance(payload, dict) and "historyVersion" in payload
        proposing = not course and isinstance(payload, dict) and "proposalVersion" in payload
        semantic = proposing and payload["proposalVersion"] == 4 and "semanticEventsVersion" in payload
        if not expanded and len(body) > 4096:
            raise HTTPException(413, "input_too_large")
        if semantic:
            from . import semantic_events
            if not semantic_events.enabled():
                raise HTTPException(404, "disabled")
            turn = SemanticTurn.model_validate(payload)
            if not (turn.nativeToolsConsent and turn.webSearchConsent and turn.groundedConsent):
                raise ValueError()
        else:
            turn = WorkerNarrativeCourseTurn.model_validate(payload) if narrative else WorkerCourseTurn.model_validate(payload) if course else ProposalTurn.model_validate(payload) if proposing else HistoryTurn.model_validate(payload) if expanded else ChatTurn.model_validate(payload)
        native = proposing and not semantic and bool({"nativeToolsVersion", "nativeToolsConsent"} & turn.model_fields_set)
        if native and (not native_available() or turn.proposalVersion != 3 or
                       turn.nativeToolsVersion != 1 or turn.nativeToolsConsent is not True):
            raise ValueError()
        if not valid(turn.ticket, "workers-chat", 300):
            raise HTTPException(403, "expired")
        if course:
            if not turn.consent:
                raise ValueError()
            context = prepare_course(turn, main.CATALOG)
            # Coarse ordered leg distances improve route comparison without
            # disclosing coordinates, names, candidate IDs or personal data.
            for option, ids in zip(context["options"], turn.courses, strict=True):
                rows = [public(main.CATALOG, identifier) for identifier in ids]
                option["leg_buckets"] = [distance(a, b) // 500 for a, b in zip(rows, rows[1:])]
            messages = [{"role": "system", "content": (COURSE_COMMENTARY_PROMPT if narrative else COURSE_PROMPT) + " Return plain JSON with no markdown."},
                        {"role": "user", "content": json.dumps(context, separators=(",", ":"))}]
        else:
            if not turn.consent or not public_chat_input(turn.message):
                raise ValueError()
            instructions = ""
            web_search_enabled = False
            if proposing and not semantic:
                instructions = {1: PROPOSAL_PROMPT, 2: PROPOSAL_PROMPT + COURSE_PROPOSAL,
                                3: DIALOGUE_PROPOSAL}[turn.proposalVersion]
                # Old cached clients do not negotiate this new enum; never
                # prompt for or return it to them, even when search is enabled.
                if turn.proposalVersion == 3 and turn.webSearchVersion == 1:
                    from . import tavily_route
                    web_search_enabled = tavily_route.available(main)
                    if web_search_enabled:
                        instructions += WEB_SEARCH_PROPOSAL
                if native:
                    instructions = NATIVE_PROMPT
                    if web_search_enabled:
                        instructions += " 최신 전시나 시의성 있는 공개 정보에는 웹 출처 검색을 제안해."
                if turn.proposalVersion == 3:
                    instructions += (
                        " 지역과 종류가 분명한 전시·공연·놀거리·카페·식당이나 영화 추천 질문에는 앱이 공개 후보를 따로 대조할 수 있어. "
                        "웹으로 직접 찾아보라거나 버튼을 누르라는 말 대신 데이트에 도움이 되는 짧은 제안을 해. "
                        "아직 결과를 본 것이 아니니 이름, 순위, 가격, 운영 여부를 추측하거나 확인했다고 하지 마. "
                        "조건이 모호하면 빠진 것 하나만 자연스럽게 물어봐."
                    ) + (REPLY_STYLE if native else REPLY_STYLE_JSON)
            messages = [{"role": "system", "content": semantic_events.PROMPT if semantic else SYSTEM + instructions}]
            history = []
            if expanded and turn.history is not None:
                history = [pair.model_dump() for pair in turn.history.turns]
                if not valid(turn.history.proof, "workers-history-v2", 600, (turn.conversation, history)):
                    raise ValueError()
                for pair in turn.history.turns:
                    if not public_chat_input(pair.user) or not public_text(pair.reply, limit=400):
                        raise ValueError()
                    messages += [{"role": "user", "content": pair.user}, {"role": "assistant", "content": pair.reply}]
            elif not expanded and turn.prior is not None:
                p = turn.prior
                if (not public_chat_input(p.user) or not public_text(p.reply, limit=400)
                        or not valid(p.proof, "workers-prior", 600, (p.user, p.reply))):
                    raise ValueError()
                messages += [{"role": "user", "content": p.user}, {"role": "assistant", "content": p.reply}]
            messages.append({"role": "user", "content": turn.message})
    except (ValueError, TypeError, KeyError, RecursionError):
        raise HTTPException(422, "invalid_request") from None
    try:
        if semantic:
            result = await semantic_events.chat(request, main, path, settings, account, token, turn, messages)
            recent = (history + [{"user": turn.message, "reply": result["reply"]}])[-2:]
            return {**result, "historyProof": sign(int(time.time()), "workers-history-v2",
                                                   (turn.conversation, recent))}
        # Course and semantic chooser paths retain their existing limits.
        if not course and asyncio.get_running_loop().time() >= deadline:
            raise TimeoutError()
        async with asyncio.timeout_at(None if course else deadline):
            seat_hash = hashlib.sha256(account.encode()).hexdigest()
            try:
                reserved = await asyncio.to_thread(reserve, path, seat_hash)
            except Exception:
                log.warning("workers_chat failure=quota_storage")
                raise
            if not reserved:
                raise limit_error(reserved.category, reserved.seconds, reserved.reason)
            # Reservation is deliberately retained even if authorization changed
            # while waiting. Check the shared cooldown and then the active
            # session immediately before outbound; never retry/refund.
            try:
                guard = await asyncio.to_thread(recheck_cooldown, path)
            except Exception:
                log.warning("workers_chat failure=quota_storage")
                raise
            if not guard:
                raise limit_error(guard.category, guard.seconds, guard.reason)
            if (couple.session_token(request) != token or not turn.consent or
                    await main.analysis_account(request) != account or
                    not valid(turn.ticket, "workers-chat", 300)):
                raise HTTPException(403, "expired")
            if native and (not native_available() or web_search_enabled and not tavily_route.available(main)):
                raise HTTPException(503, "unavailable")
            pending = pending_provider_limit(path)
            if not pending:
                raise limit_error(pending.category, pending.seconds, pending.reason)
            if config() != settings or quota_path(main) != path:
                raise HTTPException(503, "unavailable")
            try:
                tool_only = False
                if native:
                    reply, proposal, tool_only = await asyncio.wait_for(
                        complete(settings, messages, native_web=web_search_enabled), timeout=10)
                else:
                    reply = await asyncio.wait_for(complete(settings, messages, narrative_course=True) if narrative else complete(settings, messages, structured_proposal=True) if proposing else complete(settings, messages), timeout=10)
                if not isinstance(reply, str):
                    raise ProviderResponseError("shape")
                if proposing and not native:
                    reply, proposal = parse_proposal(reply, turn.proposalVersion, web_search_enabled)
                elif not narrative:
                    reply = validated_reply(reply, limit=400)
            except Exception as error:
                report_failure(error, path="" if course else "native" if native else "json" if proposing else "prose")
                raise
            if await main.analysis_account(request) != account or not valid(turn.ticket, "workers-chat", 300):
                raise HTTPException(403, "expired")
            if course:
                return validate_worker_course_narrative(reply, context) if narrative else validate_course(reply, context)
            if expanded:
                recent = (history + [{"user": turn.message, "reply": reply}])[-2:]
                return {"reply": reply, "historyProof": sign(int(time.time()), "workers-history-v2",
                                                            (turn.conversation, recent)),
                        **({"toolOnly": True} if tool_only else {}),
                        **({"proposal": proposal} if proposing else {})}
            return {"reply": reply, "proof": sign(int(time.time()), "workers-prior", (turn.message, reply))}
    except HTTPException:
        raise
    except TimeoutError:
        log.warning("workers_chat failure=deadline")
        raise HTTPException(503, "unavailable") from None
    except ProviderResponseError:
        # An invalid upstream answer is distinct from auth/consent failure.
        # Only a fixed status escapes; no raw model output and no retry.
        raise HTTPException(503, "unavailable", headers={"X-Danduri-AI-Status": "answer_invalid"}) from None
    except httpx.HTTPStatusError as error:
        raise await provider_error(path, error, None if semantic or course else deadline) from None
    except Exception:
        raise HTTPException(503, "unavailable") from None
