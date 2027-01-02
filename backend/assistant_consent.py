"""Per-account consent for each assistant purpose, with its own version and epoch."""
import hashlib
import hmac
import json
import time

from .state import transaction

NOTICE_VERSION = 2
CHAT, OFFICIAL_AUTO, WEB_AUTO, PLACES_AUTO = "chat", "official_auto", "web_auto", "places_auto"
# Any change to data, recipient or purpose needs a new purpose version AND a
# new NOTICE_VERSION. An older grant then reads as not granted.
PURPOSES = (
    {"id": CHAT, "version": 1, "required": True, "title": "AI와 대화",
     "purpose": "메시지를 이해하고 답하며, 필요한 검색을 고르기 위해 사용해요.",
     "data": "직접 보낸 메시지와 최근 대화 최대 두 쌍", "recipient": "Cloudflare Workers AI", "overseas": True},
    {"id": OFFICIAL_AUTO, "version": 1, "required": False, "title": "서울시 행사 바로 찾기",
     "purpose": "지역과 종류가 분명하면 다시 묻지 않고 서울시 공개 행사 목록을 찾아요.",
     "data": "외부로 보내는 내 정보 없음", "recipient": "", "overseas": False},
    {"id": WEB_AUTO, "version": 1, "required": False, "title": "웹에서도 바로 찾기",
     "purpose": "서울시 자료에 없거나 웹 검색, 후기, 새로운 곳을 요청하면 다시 묻지 않고 웹을 한 번 검색해요.",
     "data": "서울 자치구와 행사 종류만",
     "recipient": "Tavily. 보관, 서비스 개선, 다른 검색 서비스 전송이 있을 수 있어요", "overseas": True},
    {"id": PLACES_AUTO, "version": 1, "required": False, "title": "동네 장소 바로 찾기",
     "purpose": "지역과 종류가 분명하면 다시 묻지 않고 공개 장소 목록을 찾고, AI가 후보를 짧게 설명해요.",
     "data": "검색 조건과 공개 장소 후보의 이름, 종류, 동네만", "recipient": "Cloudflare Workers AI", "overseas": True},
)
VERSIONS = {item["id"]: item["version"] for item in PURPOSES}


class Conflict(Exception):
    """The screen saw another consent state or notice."""


def subject(account):
    # account is couple:<space>:<seat>, so a partner's seat never matches.
    return hashlib.sha256(("assistant-consent-v1:" + account).encode()).hexdigest()


def rows(db, who):
    """Read inside the caller's transaction. Missing rows are a refusal."""
    db.execute("""CREATE TABLE IF NOT EXISTS assistant_consents (
        subject TEXT NOT NULL, purpose TEXT NOT NULL, version INT NOT NULL, granted INT NOT NULL,
        epoch BIGINT NOT NULL, changed BIGINT NOT NULL, PRIMARY KEY (subject, purpose))""")
    found = {purpose: (version, granted, epoch) for purpose, version, granted, epoch in db.execute(
        "SELECT purpose,version,granted,epoch FROM assistant_consents WHERE subject=?", (who,)).fetchall()}
    return {purpose: found.get(purpose, (0, 0, 0)) for purpose in VERSIONS}


def allowed(state, purpose):
    version, granted, _ = state[purpose]
    return granted == 1 and version == VERSIONS[purpose]


def revision(state, who):
    return hashlib.sha256(json.dumps([NOTICE_VERSION, VERSIONS, who, state], sort_keys=True).encode()).hexdigest()[:32]


def public(state, who):
    return {"rev": revision(state, who), "purposes": {
        purpose: {"granted": allowed(state, purpose), "version": state[purpose][0], "epoch": state[purpose][2]}
        for purpose in VERSIONS}}


def read(path, who):
    with transaction(path, quota=True) as db:
        return public(rows(db, who), who)


def change(path, who, choices, seen, notice):
    """Grants need the current notice and revision. A withdrawal never waits for either."""
    with transaction(path, quota=True) as db:
        state = rows(db, who)
        if any(choices.values()):
            if notice != NOTICE_VERSION:
                raise Conflict("notice_changed")
            if not hmac.compare_digest(seen, revision(state, who)):
                raise Conflict("consent_changed")
        for purpose, granted in choices.items():
            version, old, epoch = state[purpose]
            if granted == allowed(state, purpose) and (granted or not old):
                continue
            db.execute("""INSERT INTO assistant_consents VALUES (?,?,?,?,?,?)
                          ON CONFLICT(subject,purpose) DO UPDATE SET version=excluded.version,
                          granted=excluded.granted,epoch=excluded.epoch,changed=excluded.changed""",
                       (who, purpose, VERSIONS[purpose], int(granted), epoch + 1, int(time.time())))
        return public(rows(db, who), who)
