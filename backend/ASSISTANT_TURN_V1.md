# 대화·공개 검색 단일 계약 v1

기본 OFF다. 이 문서의 경로는 새 주소 하나뿐이며 기존 `/v1/workers-chat`, `/v1/grounded-events`, `/v1/tavily-search`의 요청·응답은 바꾸지 않는다. 합성 예제는 [assistant_turn_examples.json](assistant_turn_examples.json)에 있고 서버 테스트가 같은 파일을 검사한다. 행사와 장소는 같은 주소, 봉투, 상태, 차례 장부를 쓴다. 장소에서 더해진 점은 11절에 모았다.

## 1. 공통

- `POST /v1/assistant`, 같은 출처 HTTPS, 커플 세션 쿠키, `Content-Type: application/json`. Authorization 헤더는 거절한다.
- 본문은 최대 8192바이트의 JSON 객체 하나다. 중복 키, 모르는 키, 형 변환은 422다.
- 모든 요청에 `v:1`과 `op`가 있다: `hello`, `consent`, `message`, `run`, `cancel`.
- `turn`, `conversation`은 화면이 만드는 난수 16바이트의 소문자 16진수다. `turn`은 발화마다, `conversation`은 대화마다 새로 만든다.
- 응답은 `Cache-Control: private, no-store`다.

## 2. 구버전 교섭

기존 `{"capability":true}` 응답에 `assistantVersion:1`이 **있을 때만** 이 경로를 쓴다. 없거나 다른 값이면 기존 화면 경로를 그대로 쓴다. 한 차례를 두 경로로 보내지 않는다. 이 경로가 실패해도 같은 발화를 기존 경로로 자동 재전송하지 않는다.

서버 설정은 서로 독립이며 모두 기본 OFF다. 기존 Workers AI 대화(`DANDURI_WORKERS_NATIVE_TOOLS=1` 포함)와 서울시 행사 키가 이미 준비돼 있어야 한다.

| 설정 | 없을 때 |
| --- | --- |
| `DANDURI_ASSISTANT=1` | 경로 전체가 404 |
| `DANDURI_ASSISTANT_OFFICIAL_AUTO=1` | 명확한 요청도 `confirm` |
| `DANDURI_ASSISTANT_WEB=manual` 또는 `auto` | 웹 호출 없음 |
| `DANDURI_ASSISTANT_PLACES=1` | 모델에 장소 도구를 주지 않음 |

`manual`은 사용자가 그 카드에서 직접 누른 경우만, `auto`는 `web_auto` 동의가 있는 계정의 자동 호출까지 허용한다.

## 3. hello: 준비 상태와 동의 현황

요청 `{"v":1,"op":"hello"}`. 외부 호출과 저장이 없다.

응답 키는 `v, kind:"hello", ticket, notice, consent, features`다.

- `ticket`: 180초 미만 유효. 여러 `message`에 재사용할 수 있다. 만료 전에 새로 받는다.
- `notice`: `{version, purposes:[{id, version, required, title, purpose, data, recipient, overseas}]}`. 첫 진입 화면은 이 문구를 **한 화면에 모두** 표시하고 항목마다 따로 선택하게 한다. 미리 체크하지 않는다. 기존 동의를 승계하지 않는다.
- `consent`: `{rev, purposes:{<id>:{granted, version, epoch}}}`. `rev`는 불투명 문자열이다. 저장된 버전이 현재 문구와 다르면 `granted:false`다.
- `features`: `{officialAuto:boolean, web:"off"|"manual"|"auto", places:boolean}`.

| 목적 `id` | 구분 | 외부로 나가는 것 |
| --- | --- | --- |
| `chat` | 필수 | 현재 메시지와 최근 대화 최대 두 쌍 → Cloudflare |
| `official_auto` | 선택 | 없음. 서버가 서울시 공개 목록을 읽는다 |
| `web_auto` | 선택 | 서울 자치구와 행사 종류만 → Tavily |
| `places_auto` | 선택 | 검색 조건과 공개 장소 후보의 이름·종류·동네 → Cloudflare |

`required`는 AI 대화를 쓰는 데 필요하다는 뜻이다. 거절해도 앱의 다른 기능은 그대로다.

## 4. consent: 동의와 철회

요청 `{"v":1,"op":"consent","noticeVersion":2,"consentRev":"…","choices":{"chat":true,"official_auto":true,"web_auto":false}}`. `noticeVersion`은 `hello`의 `notice.version`을 그대로 보낸다. `choices`에는 바꿀 항목만 넣는다.

응답 `{"v":1,"kind":"consent","consent":{…}}`.

- 기록은 계정의 커플 공간과 좌석 단위다. 상대방에게 적용되지 않는다. 같은 계정의 다른 기기에는 함께 적용된다.
- 목적마다 버전과 세대가 따로 있다. 실제로 바뀔 때만 그 목적의 세대가 1 오른다.
- 동의를 켜는 요청은 화면이 본 `consentRev`가 현재와 같아야 한다. 아니면 409 `consent_changed`다. 현재 값은 `hello`로 다시 받는다.
- 철회만 담은 요청은 `consentRev`와 `noticeVersion`이 오래됐어도 처리한다.
- 어느 항목이든 바뀌면 진행 중이던 차례는 모두 무효다.
- **200을 받은 뒤에만** 켜졌거나 철회됐다고 표시한다. 오류면 “변경을 확인하지 못했어요”라고 한다.

## 5. 봉투

`message`, `run`, `cancel`과 모든 오류는 같은 모양이다.

```
{ v:1, turn, state, text, execution, action?, result?, historyProof?, error? }
```

- `turn`: 요청의 차례. 요청을 해석하지 못했으면 `null`.
- `text`: 그대로 표시할 한국어 문장. 문장에서 상태나 동작을 추출하지 않는다.
- `execution`: 이 차례의 공개 정보 조회에 관한 서버의 사실.
  - `none`: 조회하지 않았다.
  - `read`: 조회를 시도했다.
  - `unknown`: 이미 시작했을 수 있다.
  - 저장, 일정 변경, 예약은 어떤 값에도 포함되지 않는다. 서버는 이 경로에서 아무것도 저장하지 않으며, “저장됨”은 앱의 일정 저장 응답으로만 표시한다.
- `historyProof`: `{turns, proof}` 객체 전체를 그대로 보관했다가 다음 `message`나 `run`의 `history`에 그대로 넣는다. 화면이 내용을 만들거나 고치지 않는다. 새 값이 오면 통째로 바꾼다. 없으면 이전 값을 유지한다. 600초 미만 유효하며 오래되면 `history`를 뺀다.

| `state` | HTTP | `execution` | 추가 키 | 화면 동작 |
| --- | --- | --- | --- | --- |
| `answered` | 200 | `none` | `historyProof` | 답변 표시 |
| `asking` | 200 | `none` | `historyProof` | 질문 표시, 입력 대기 |
| `confirm` | 200 | `none` | `action`, `historyProof` | 카드 표시. **사용자가 누른 뒤에만** `run` |
| `ready` | 200 | `none` | `action`, `historyProof` | 누름 없이 `run` 한 번 |
| `done` | 200 | `read` | `result`, `historyProof` | 결과 표시 |
| `failed` | 4xx·5xx | 셋 중 하나 | `error` | 안내. 자동 재전송 금지 |
| `cancelled` | 200·409 | `none`·`unknown` | 409면 `error` | 취소 안내. 늦은 결과 무시 |

화면의 대기 상태는 둘뿐이다. `message` 응답 전은 `waiting`, `run` 응답 전은 `searching`이다. 취소 버튼은 이 두 상태에서만 보인다.

## 6. message

```
{ v, op:"message", ticket, turn, conversation, consentRev, message, history?, tools? }
```

`message`는 최대 160자이며 기존 개인정보 필터를 통과해야 한다. 모델은 한 번만 호출한다. `tools`는 화면이 그릴 수 있는 도구의 배열이며 생략하면 `["search_events"]`다. 권장 클라이언트 제한은 25초다.

### action

아래는 `search_events`다. `search_places`의 차이는 11절에 있다.

`run`에 **객체 전체를 그대로** 돌려준다. 화면이 값을 만들거나 고치지 않는다.

| 키 | 값 |
| --- | --- |
| `name` | `search_events` |
| `args` | `{district, category, need}` |
| `label` | 표시용 `서울 성동구 전시`. 웹에 보내는 검색어와 같다 |
| `trigger` | `auto` 또는 `user` |
| `web` | `auto`, `once`, `off` |
| `reason` | `clear`, `consent`, `area`, `wording`, `web_consent` |
| `unsupported` | 확인해 줄 수 없는 요청 조건의 배열 |
| `expiresAt` | Unix 초. 발급 뒤 180초 이내 |
| `receipt` | 서버 서명 |

- `category`: `exhibition`, `performance`, `event`.
- `need`: `basic`, `web`(웹 검색을 직접 요청), `reviews`(후기), `new`(새로 생긴 곳).
- `unsupported`: `date`, `reviews`, `new`, `web`. 표시 문구는 서버 `text`에 이미 들어 있다.
- `web:"once"`는 이번 한 번만 구와 종류를 Tavily에 보낸다는 뜻이다. 서버 `text`가 이를 알리며 사용자가 눌러야 한다. 지속 동의로 저장하지 않는다.
- `ready`는 항상 `trigger:"auto"`, `reason:"clear"`이고, `confirm`은 항상 `trigger:"user"`다.

`ready` 조건은 모두 만족해야 한다: 유효한 도구 인자, 지금 말 또는 서명된 최근 사용자 말에서 확인되는 구 하나, 부정·과거 표현 없음, 서버 자동 설정, `chat`과 `official_auto` 동의, 필요한 웹 권한. 구를 모르면 `asking`, 나머지는 `confirm`이다.

## 7. run

```
{ v, op:"run", turn, conversation, consentRev, action, history? }
```

`turn`과 `conversation`은 `message`와 같다. 한 번만 쓸 수 있다. 행사에는 두 번째 모델 호출이 없고, 장소에는 최대 한 번 있다. 권장 클라이언트 제한은 60초다.

### 행사 result

```
{ kind:"events", asOf, query:{district,category,need}, official, web, unsupported }
official: { status, source, sourceUrl, total, items }
web:      { status, reason, items }
```

`official.status`

| 값 | 뜻 |
| --- | --- |
| `ok` | 오늘 기준 자료에서 구와 종류가 맞는 행사가 있다. `items` 1~3개, `total`은 전체 수 |
| `empty` | 자료는 정상이고 맞는 행사가 없다 |
| `unavailable` | 자료를 확인하지 못했다. **0건이 아니다** |

공식 항목의 키는 `id, title, venue, district, kind, start, end, price, free, sourceUrl, rank, reason, reasonText`다. `rank`는 서버의 정렬 순서이며 AI 추천이 아니다. `reason`은 `free`, `ongoing`, `soon`, `later`다.

`web.status`

| 값 | 뜻 | 호출 |
| --- | --- | --- |
| `not_needed` | 공식 자료로 충분하다 | 0 |
| `not_allowed` | 필요하지만 이번 실행에 웹 권한이 없다 | 0 |
| `ok` | 링크가 있다 | 1 |
| `empty` | 검색했지만 쓸 링크가 없다 | 1 |
| `limited` | 앱 한도 또는 제공자 제한 | 0~1 |
| `unavailable` | 실패 | 0~1 |

- `web.reason`: `null`, `official_empty`, `requested`, `reviews`, `new`.
- 웹 항목은 `{title, host, url, verified:false}`뿐이다. `title`은 빈 문자열일 수 있으며 그때는 `host`를 표시한다. 일정에 담기 버튼을 붙이지 않는다. 본문 발췌, 평점, 후기 수, 혼잡도, 가격은 주지 않는다.
- 웹을 부르는 경우는 공식 `empty`, 또는 `need`가 `basic`이 아닐 때뿐이며 최대 1회다. 보내는 값은 `label`과 같은 구·종류뿐이다.
- 공식 `unavailable`이고 `need`가 `basic`이면 웹으로 대신하지 않고 `failed`/503 `official_unavailable`이다.
- 공식 `empty`이고 웹이 실패해도 `done`이다. 두 상태를 각각 표시한다.

`kind`와 `name`에 모르는 값이 오면 `text`만 표시한다.

## 8. cancel

`{"v":1,"op":"cancel","turn":"…"}` → 200 `cancelled`. 실행 전이면 `execution:"none"`, 실행 허가 뒤면 `unknown`이다. 취소가 먼저 기록되면 외부로 보내지 않는다. 허가가 먼저면 이미 보냈을 수 있고, 결과는 서버가 버린다. 사용량은 돌려주지 않는다.

## 9. 오류

`error`는 `{code, retryAfter?}`다. `retryAfter`는 초이며 표시용이다.

| HTTP | `code` | 화면 |
| --- | --- | --- |
| 401 | `login` | 로그인 필요. **로그인이 실제로 없을 때만** |
| 403 | `scope` | 커플 연결 없음, 공간 종료, 출처 불일치 |
| 403 | `consent_required` | 동의 화면 |
| 403 | `expired` | 티켓·영수증·이력 만료 또는 불일치. 다시 물어보기 |
| 404 | `disabled` | 기능 꺼짐. 기존 경로 사용 |
| 409 | `already_used` | 이미 처리한 차례. 결과를 다시 주지 않음 |
| 409 | `consent_changed` | `hello` 후 현재 동의 표시 |
| 409 | `notice_changed` | `hello` 후 새 문구 표시 |
| 409 | `cancelled` | 취소됨 |
| 413·422 | `too_large`·`invalid` | 요청 오류 |
| 429 | `ai_daily`·`ai_minute` | AI 한도 |
| 503 | `ai_busy`·`ai_unavailable`·`ai_invalid` | AI 혼잡·실패·답변 확인 실패 |
| 503 | `account_unavailable` | 계정 확인 실패. **로그아웃으로 처리하지 않음** |
| 503 | `official_unavailable` | 공식 자료 확인 실패 |
| 503 | `places_unavailable` | 공개 장소 목록 확인 실패. 0건이 아님 |
| 503 | `storage` | 저장소 확인 실패 |

## 10. 서버 보장

- 외부 전송 직전에 한 트랜잭션에서 차례, 취소, 동의, 공급자 제한을 확인하고 허가를 기록한다. 이 커밋이 전송의 선형화 지점이다. 커밋을 확인하지 못하면 보내지 않는다.
- 소속 확인은 전송 직전에 새로 하거나 시작한 지 2초 이내인 것만 쓴다. 결과 전달 전에는 항상 새로 확인하고, 이어서 취소와 동의를 다시 확인한다.
- D1과 Render 저장소는 한 트랜잭션이 아니다. 마지막 소속 확인 뒤에 일어난 탈퇴까지 막는다고 주장하지 않는다.
- 사용자 발화, 모델 답변, 검색 결과를 저장하지 않는다. 동의 기록과 해시된 차례 상태만 남긴다.

## 11. 장소 확장

### 행사 계약과의 차이

| 항목 | 행사 | 장소 |
| --- | --- | --- |
| `action.name` | `search_events` | `search_places` |
| `args` | `district, category, need` | `district, category, keyword` |
| `action.web` | `auto`·`once`·`off` | 항상 `off` |
| 자동 실행 동의 | `chat`, `official_auto` | `chat`, `places_auto` |
| `result.kind` | `events` | `places` |
| 자료 | 서울시 행사, 필요할 때 웹 | OpenStreetMap, 소상공인 상가정보. 웹·카카오 호출 없음 |
| `run`의 모델 호출 | 0 | 0~1 (설명) |
| 차례 전체의 모델 호출 | 1 | 1~2 |

행사의 요청, `action`, `result` 모양은 바뀌지 않았다. 기존에 공유한 초안에서 화면이 바꿔야 할 점은 넷이다: 동의 항목이 셋에서 넷이 됐고, `notice.version`이 2이며, `features.places`가 생겼고, 장소를 그릴 수 있으면 `tools`를 보낸다.

장소를 받으려면 `message`에 `"tools":["search_events","search_places"]`를 넣는다. 넣지 않은 화면에는 장소 `action`을 보내지 않는다. 별도 대화 방식은 없으며 같은 모델 호출이 두 도구와 일반 답변 중 하나를 고른다. 서버는 문구로 도구를 정하거나 강제하지 않는다.

### 모델 도구의 JSON 스키마

```json
{"name":"search_places","parameters":{"type":"object","properties":{
  "district":{"type":"string","enum":["강남구","…서울 25개 구…","중랑구","unknown"]},
  "category":{"type":"string","enum":["food","cafe","culture","shop","experience"]},
  "keyword":{"type":"string","maxLength":20}},
 "required":["district","category","keyword"],"additionalProperties":false}}
```

`keyword`는 메뉴, 업종, 동네, 상호의 일부다. 없으면 빈 문자열이다. 서버는 한글·영문·숫자·공백만 20자, 세 단어까지 허용하며, 사용자가 지금 말이나 서명된 최근 말에 쓰지 않은 단어는 빼고 `unsupported`에 `keyword`를 넣는다. “추천”, “근처”, 종류 이름처럼 검색에 필요 없는 말도 뺀다. 구의 근거 확인은 행사와 같다.

### action의 차이

- `label`: `서울 성동구 카페` 또는 `서울 성동구 카페 · 디저트`.
- `reason`: `clear`, `area`, `wording`, `consent`.
- `unsupported`: `keyword`, `quality`. `quality`는 분위기, 후기, 인기, 가격, 영업·예약·주차처럼 공개 목록에 없는 조건을 사용자가 말했다는 뜻이다.
- 동의가 유효하고 구와 종류가 분명하면 추가 확인 없이 `ready`다.

### 장소 result

```
{ kind:"places", query:{district,category,keyword}, list, explanation, usage, unsupported }
list:        { status, relaxed, more, items }
explanation: { status, text }
usage:       { modelCalls }
```

- `list.status`: `ok` 또는 `empty`. 목록을 읽지 못하면 `done`이 아니라 503 `places_unavailable`이다.
- `list.relaxed`: 키워드로 찾은 곳이 없어 키워드 없이 다시 찾았다는 뜻. 서버 `text`가 이를 알린다.
- `list.more`: 보여 준 것 말고도 더 있다.
- `list.items`: 1~3개. 키는 `n, id, name, category, categoryLabel, district, address, lat, lng, source, sourceLabel, sourceUrl`이다. 모든 값은 서버의 공개 목록 원본이며 모델이 쓴 값이 아니다.
  - `n`은 1부터 이어지는 카드 번호다. 카드 순서와 같다. 순위나 평점이 아니다.
  - `id`는 `osm-…` 또는 `semas-…`다. 담기에는 이 값을 쓴다.
  - `source`는 `OpenStreetMap` 또는 `SEMAS`다. OpenStreetMap 카드에는 출처 표시가 꼭 필요하다.
- `explanation.status`

| 값 | 뜻 | `text` |
| --- | --- | --- |
| `ok` | 모델이 쓴 문장이 검사를 통과했다 | 모델 문장. 이름은 서버가 채웠다 |
| `fallback` | 모델 호출이 실패했거나 문장이 검사를 통과하지 못했다 | 빈 문자열 |
| `limited` | AI 한도라 설명을 부르지 않았다 | 빈 문자열 |
| `skipped` | 결과가 없거나 `places_auto` 동의가 없어 부르지 않았다 | 빈 문자열 |

`explanation.text`가 있을 때만 “AI 설명”으로 구분해 표시한다. 설명이 실패해도 카드와 `done`은 유지한다. `usage.modelCalls`는 이 `run`에서 실제로 보낸 모델 요청 수다. `message`의 한 번은 포함하지 않는다.

### 설명 호출의 경계

- 보내는 것: 구, 종류, 키워드, 후보 최대 5개의 번호·이름·종류·동네. 사용자의 문장과 대화, 계정, 저장한 장소, 상세 주소, 좌표, 공개 ID, 후기는 보내지 않는다.
- 모델은 `{"picks":[2,1],"text":"[2]부터 둘러보는 건 어때요?"}`만 답할 수 있다. 번호는 준 후보 안에서만 고르며 이름 대신 번호를 쓴다. 서버가 번호를 원본 이름으로 바꾼다.
- 문장의 모든 단어는 정해진 일반 표현과 이 검색의 구·종류·키워드·동네 안에 있어야 한다. 벗어나면 문장만 버린다. 지어낸 상호나 확인하지 않은 특징은 표시되지 않는다.
- 이 호출도 계정 소속, 동의, 취소, 공용 AI 한도를 다시 확인한 뒤 한 번만 보낸다. 한도를 늘리지 않는다.
- 설명까지 한 장소 차례는 기존 AI 한도를 두 번 쓴다. 기본 한도는 전체 1분 2회, 계정 하루 10회, 전체 하루 20회라서, 바로 다음 질문이 429 `ai_minute`일 수 있다. 실행 시점에 남은 한도가 없으면 `limited`로 카드만 보낸다.
