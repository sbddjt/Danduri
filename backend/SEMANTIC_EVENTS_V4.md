# 대화에서 서울 행사 검색을 제안하는 v4 연동 계약

## 기능 선택과 동의

기본 OFF다. [기존 도구 설정](GROUNDED_TOOL.md)의 전체 조건과 별도 `DANDURI_SEMANTIC_EVENTS=1`이 필요하다. 이 변경에 배포 설정이나 화면 변경은 없다. 모든 요청은 같은 출처의 HTTPS POST, 커플 세션 쿠키와 Origin을 사용한다. Authorization 헤더는 보내지 않는다. JSON 객체에 중복 키, 임의 속성, 형 변환을 허용하지 않는다.

1. `/v1/workers-chat`에 `{"capability":true}`를 보낸다. 응답의 `semanticEventsVersion`, `webSearchVersion`, `nativeToolsVersion`, `groundedEventsVersion`, `groundedToolVersion`이 모두 숫자 1일 때만 이 경로를 제공한다. 하위 호환을 위해 기능 응답의 `proposalVersion`은 여전히 3이다. v4는 새 필드로 명시적으로 선택한다. 기능이 없을 때 기존 v3를 유지한다.
2. 현재 기기·계정·세션에서 대화 v4, 네이티브 도구 v1, 웹 검색 v1, **대화 기반 행사 추천 v3** 동의를 각각 확인한다. 기존 행사 동의 v1·v2를 승계하지 않는다. 유효한 동의는 매 턴 다시 묻지 않는다. 미동의 시 이 모드를 쓰지 않는다. 일반 채팅 동의만 있으면 기존 대화 경로를 쓸 수 있다.
3. 사용자에게 “AI가 현재 공개 질문과 최근 대화 최대 두 쌍을 보고 서울 행사 검색을 제안할 수 있어요. 표시된 검색어를 승인하면 웹 검색을 한 번 하고, 서울시 자료와 일치한 후보가 있으면 AI가 한 번 더 비교해요.”라고 안내할 수 있다. 기존 대화 개인정보 필터는 유지한다. 단말에서도 민감한 대화를 차단한다.
4. 승인 전에는 대화 요청만 한 번 보낸다. `/v1/grounded-events`의 예전 `offer`·`preview`, `/v1/tavily-search`, 별도 행사 조회나 추가 AI 제안 요청을 병행하지 않는다.

## 대화 요청

`POST /v1/workers-chat`의 본문 한도는 8192바이트다. 아래 예시는 가상 값이며 티켓·증명은 실제 서버 응답을 사용한다. `conversation`은 대화마다, `turn`은 발화마다 새로 발급하는 난수 16바이트의 소문자 16진수다. 첫 발화는 history를 생략한다. ticket은 기능 응답의 채팅 티켓이며 300초 미만 유효하다.

```json
{
  "ticket":"1798772400.aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "historyVersion":2,
  "conversation":"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
  "turn":"11111111111111111111111111111111",
  "proposalVersion":4,
  "semanticEventsVersion":1,
  "consent":true,"consentVersion":4,
  "nativeToolsConsent":true,"nativeToolsVersion":1,
  "webSearchConsent":true,"webSearchVersion":1,
  "groundedConsent":true,"groundedConsentVersion":3,
  "message":"그냥 이번 주에 볼 만한 걸로 찾아줘",
  "history":{
    "turns":[{"user":"산책하다가 들를 수 있는 마포구 행사가 궁금해","reply":"어떤 종류의 행사를 좋아해요?"}],
    "proof":"1798772350.bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"
  }
}
```

프런트는 `district`, `category`, `preference`, URL, 검색어, 도구 호출, 실행 여부를 보내지 않는다. 발화 한 건은 최대 160자다. 후속 발화는 이전 요청의 user와 서버 reply 원문을 최근 1~2쌍 순서대로 유지하고 직전 historyProof를 history.proof로 사용한다. 기존 v3의 정상적인 서명 기록도 사용 가능하다. 600초 미만의 서명과 같은 세션·좌석·conversation을 검증하고 매번 개인정보 필터를 재적용한다. 만료된 기록은 버린다.

## 응답에 따른 동작

### 일반 답변과 모델의 확인 질문

```json
{"reply":"서울 어느 구가 좋을까요?","proposal":"none","toolOnly":false,"historyProof":"1798772401.cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc"}
```

일상 대화·정체성·후속 질문·모호한 조건·미지원 요청은 모델이 직접 문장으로 답할 수 있다. 문장에서 도구 이름, 버튼, 인자를 추출하지 않는다. 기존 검사를 통과하지 못한 일반 답변만 한 번 더 본다. 이때 `3가지` 같은 한정된 수량, `한 시간 정도`, `두 분`, 문장 첫머리의 `여자친구와`, `추천:` 형식의 라벨, 따옴표와 짝이 맞는 `*` 강조를 허용한다. 답변의 모든 단어가 산책·영화·대화 같은 일반 활동과 제안 표현의 고정 목록에 있어야 하며, 장소·행사를 비롯해 목록에 없는 단어가 하나라도 있으면 거절한다. 원문, 줄바꿈을 이은 형태, 강조를 뺀 형태, 허용 표현을 모두 지워 이은 형태에 개인정보·실행 주장 검사를 다시 적용한다. 도구 호출이 있는 응답의 문장은 기존 검사만 적용한다. 웹 검색과 공식 자료 조회는 없다.

### 도구 호출에서 지역이 미확정인 경우

```json
{"reply":"서울 어느 구에서 찾아볼까요?","proposal":"none","toolOnly":true,"clarification":"district","historyProof":"1798772401.cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc"}
```

도구가 구를 unknown으로 제안했을 때만 서버가 이 질문을 표시한다. toolOnly가 참이면 모델이 일반 답변을 쓰지 않았음을 뜻한다. 승인할 offer가 없으므로 질문만 표시하고, 다음 발화는 새 turn과 서명된 문맥으로 보낸다.

### 승인 대기

```json
{
  "reply":"앱 제안 · 웹 출처 검색 · 실행 전",
  "proposal":"offer_web_search",
  "toolOnly":true,
  "historyProof":"1798772401.cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc",
  "offer":{
    "query":"서울 마포구 행사",
    "ticket":"dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd",
    "receipt":"1798772400.eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
    "expiresAt":1798772580
  }
}
```

reply는 서버가 서명한 실행 전 안내다. 실제 검색 결과로 표시하지 않는다. `offer.query` 원문과 추가 AI 비교 안내를 한 번 표시한다. 현재 화면과 대화에 대기 중인 제안이 하나일 때만 “응 찾아줘” 같은 직접 긍정이나 확인 버튼을 해당 건의 승인으로 사용한다. 승인 발화를 일반 채팅으로 다시 보내지 않는다. 조건이 달라지면 기존 턴을 취소하고 변경 요청을 새 대화 턴으로 보낸다. 대화 기록에는 원래 reply만 넣고 검색어·카드·출처·티켓을 추가하지 않는다.

## 검색어 승인

`POST /v1/grounded-events`를 한 번 호출한다. 한도는 1024바이트다. 최초 채팅과 같은 conversation·turn, 반환받은 offer의 query·ticket·receipt를 그대로 복사한다. **이 경로의 consent는 웹 동의 v1이고 chatConsent는 대화 동의 v4다.** 일반 채팅의 ticket이나 historyProof를 대신 쓸 수 없다.

```json
{
  "mode":"recommend","confirmed":true,
  "conversation":"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
  "turn":"11111111111111111111111111111111",
  "semanticEventsVersion":1,
  "query":"서울 마포구 행사",
  "ticket":"dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd",
  "receipt":"1798772400.eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
  "consent":true,"consentVersion":1,
  "chatConsent":true,"chatConsentVersion":4,
  "nativeToolsConsent":true,"nativeToolsVersion":1,
  "groundedConsent":true,"groundedConsentVersion":3
}
```

서버는 제안 턴과 모델이 고른 조건을 원자적으로 묶는다. 기기 세션·커플 공간·좌석·대화·턴·티켓·버전·모델 계정·검색어·호출 ID를 확인한 뒤 영속 저장소에서 승인 권한을 한 번만 소모한다. 승인 요청이 사용 가능한 75종 중 다른 검색어로 바뀌어도 거부한다. 도구 ID 및 원문 대화는 승인 입력에 없다.

성공은 [기존 추천 응답](GROUNDED_EVENTS.md#결과-표시)과 같다. `recommended`일 때 한국어 reply와 AI 순서의 verified 카드 및 출처를 표시한다. `independent`는 서울시 자료에서 따로 찾은 대안, `leads`는 미확인 웹 단서다. 일치한 후보가 없으면 최종 AI를 호출하지 않는다.

```json
{"status":"no_verified","asOf":"2027-01-01","reply":"웹 검색 결과 중 서울시 행사 자료와 일치하는 후보를 확인하지 못했어요.","verified":[],"independent":[],"leads":[]}
```

## 모델과 데이터 경계

- 첫 호출은 기존 Gemma 4 26B, 일반 대화는 `tool_choice:"auto"`, 병렬 도구 비활성이다. 정식 자치구 또는 기존 공개 지명, 행사 종류와 명시적인 검색 요청이 단일 문장으로 모두 확정되는 경우에만 [모델 공식 스키마](https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/)의 `tool_choice:{"type":"function","function":{"name":"offer_web_search"}}`로 같은 한 번의 AI 호출에서 명시된 도구 선택을 요구한다. [공급자 공개 이슈 #561](https://github.com/cloudflare/ai/issues/561)에는 일반 required가 길어진 대화에서 도구를 누락할 수 있고 명시된 함수의 인자도 검증 필요하다고 보고되어 있다. 명시 호출 형식의 실제 운영 호환성은 아직 검증하지 않았다. 최근의 서버 서명 대화가 같은 명시적 검색 조건과 검색 확인 질문을 포함할 때의 긍정도 새 제안만 요구할 수 있다. 단순 긍정, 새 주제, 불명확한 조건, 날짜 조건에는 강제하지 않는다. 모델이 반환한 인자가 확정된 공개 조건과 다르거나 도구가 없으면 503으로 끝내며 자동 실행·재시도하지 않는다. 서버가 검증한 현재 메시지와 서명된 문맥만 넣는다. 텍스트 종료 또는 단일 `offer_web_search` 호출만 허용한다. 검색은 사용자가 정확한 검색어를 승인한 뒤에 시작한다.
- 호출 ID는 접두사 가정 없이 `[A-Za-z0-9][A-Za-z0-9_-]{0,127}`의 불투명 ASCII 문자열만 허용한다. 유효한 단일 함수에 수반된 안전한 문장·공백(최대 300자)은 검증 후 완전히 폐기한다. 표시·서명·로그·재전송하지 않으며 인자는 실제 tool_calls의 arguments만 읽는다. arguments는 UTF-8 기준 최대 192바이트인 중복 키 없는 JSON 문자열이다. 필수 키는 `district`와 `category` 둘뿐이며 additionalProperties는 false다. district는 서울 25개 정식 자치구 또는 `unknown`, category는 `event`, `exhibition`, `performance`만 허용한다. 분류가 불분명하면 모델이 짧게 물어야 한다. preference는 지원하지 않으며 none도 받지 않는다. 카페·식당·영화·서울 밖 검색, 후기·혼잡도·평점 순위, 저장과 예약 실행도 지원하지 않는다.
- 승인 후 당일 서울시 자료와 Tavily basic 1회 결과의 정확한 상세 URL을 대조한다. 검증 후보가 있을 때만 같은 ID의 assistant.tool_calls와 role:tool을 연결한다. 최종 요청에는 승인된 공개 구·종류와 제한된 익명 후보 정보만 포함한다. 첫 대화·이력과 외부 본문·제목·주소·좌표·실제 행사 ID·일정·URL은 재전송하지 않는다. 최종 호출은 tool_choice none으로 고정하고 기존 순위·사유 검증에 실패하면 결과를 표시하지 않는다.
- 제안용 추가 추론은 없다. 이번 대화 턴 최대 AI 1회, 승인 뒤 Tavily 1회, 최종 비교 AI 최대 1회다. 기존 공용 무료 한도를 공유하며 최대 분당 20회, 하루 300회, 좌석당 하루 150회를 올리지 않는다. 더 낮은 설정은 그대로 유지한다.

## 취소와 오류

제안 유효기간은 첫 턴 등록 시점부터 180초 미만이며 한국 날짜가 바뀌면 만료된다. expiresAt은 Unix 초다. 앱에서 동의 철회, 새 턴, 세션 변경, 로그아웃, 화면 이탈 시 즉시 대기 건과 늦은 응답을 무효화하고 진행 중인 요청을 중단한다. 별도 취소 신호로 세션 종료 전에 같은 `/v1/grounded-events`에 아래 요청을 보낸다. 단말에서만 철회한 상태는 서버가 알 수 없다.

```json
{"mode":"cancel","turn":"11111111111111111111111111111111"}
```

취소 성공은 `{"status":"cancelled"}`다. 오류는 `{"detail":"코드"}`이며 [기존 오류 계약](GROUNDED_EVENTS.md#오류)을 따른다. 401·403은 세션과 권한·만료·서명 및 취소, 404는 비활성, 409는 이미 처리한 턴, 413·422는 본문 한도·동의·스키마·이력 검증 오류다. 429는 호출 제한이며, 503에 `X-Danduri-AI-Status: answer_invalid`가 있으면 모델 출력 검증 실패다. 503에는 공급자 거부, 저장소와 공식 자료 오류도 포함된다. 오류를 결과 없음으로 해석하지 않는다. 자동 재시도·재검색·이전 프로토콜로의 자동 전환은 하지 않는다.

실제 공급자의 의미 판단 품질, 호출 ID 형식과 role:tool 호환성은 미검증이다. ASGI 합성 시험은 모델 응답을 지정해 요청 전달, 분기 및 검증만 확인한다.
