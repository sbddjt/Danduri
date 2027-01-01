# 서울 행사 추천의 Cloudflare 함수 호출 계약

[Gemma 4 26B 모델 문서](https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/)에서 함수 호출과 OpenAI 호환 채팅, 도구 선택 설정을 확인했다. [Traditional function calling 예시](https://developers.cloudflare.com/workers-ai/features/function-calling/traditional/)는 도구 선언과 모델의 함수명·문자열 인자·호출 ID 응답을 보여 준다. 아래의 **같은 ID를 쓰는 `role:tool` 후속 입력은 로컬 모의 시험만 통과했다.** 해당 모델과 실제 Cloudflare 호환 엔드포인트의 수락 여부, 실제 호출 ID 형식, 빈 인자 반환률, 순위 응답 품질은 미검증이다.

## 활성 조건과 소비량

- 기본 OFF다. [기존 행사 추천](GROUNDED_EVENTS.md)의 모든 조건에 더해 기존 `DANDURI_WORKERS_NATIVE_TOOLS=1`과 별도 `DANDURI_GROUNDED_TOOL=1`이 필요하다. 배포 설정은 바꾸지 않았다.
- `POST /v1/workers-chat`의 `{"capability":true}` 결과에서 `nativeToolsVersion`, `webSearchVersion`, `groundedEventsVersion`, `groundedToolVersion`이 모두 숫자 1일 때만 제공한다. 일반 채팅의 과거 제안과 `historyProof`는 대화 기록 전용이다.
- 제안 직전까지 기존 대화 동의 v4, 네이티브 도구 동의 v1, 웹 검색 동의 v1과 **행사 도구 동의 v2**를 모두 확인한다. v1 행사 동의를 승계하지 않는다. 한 번 유효하게 동의한 범위는 다시 묻지 않는다. 예시 문구는 “AI가 웹 검색을 한 번 제안해요. 검색어를 확인하고 승인하면 공개 검색을 한 번 하고, 서울시 행사 자료와 일치한 익명 후보만 AI가 한 번 비교해요. 제안만 받아도 AI 한 번을 사용해요.”이다.
- 제안 AI 최대 1회, 승인 후 Tavily basic 최대 1회, 검증된 후보가 있을 때 최종 AI 최대 1회다. 기존 Web/AI 영속 할당량과 계정·공간·좌석·세션 검사를 공유한다. AI 상한은 기존 설정 이내이며 분당 20회, 하루 300회, 좌석당 하루 150회를 넘지 않는다. 취소·만료·오류에도 사용한 시도는 환급하지 않는다. 일반 채팅, v1 미리보기, 웹 단독 검색과 병행하지 않는다.

## 같은 출처의 POST /v1/grounded-events

### 1. 제안

사용자 발화에서 서울 자치구와 행사 분류를 하나씩 확정한 경우에만 아래 객체를 보낸다. `turn`은 매 제안마다 새로 생성한 난수 16바이트의 소문자 16진수다. 아래 예제는 합성 값이다.

```json
{"mode":"offer","turn":"11111111111111111111111111111111","district":"마포구","category":"event","consent":true,"consentVersion":1,"chatConsent":true,"chatConsentVersion":4,"nativeToolsConsent":true,"nativeToolsVersion":1,"groundedConsent":true,"groundedConsentVersion":2}
```

서버는 검증된 구·종류를 보관할 해시에 결합한다. 모델에는 고정 문장만 주며 `native_definitions`에서 인자 없는 `offer_web_search` 하나만 제공한다. `tool_choice:"auto"`, `parallel_tool_calls:false`다. 모델은 선택지만 제안하며 검색어나 실행 권한을 만들지 않는다. `finish_reason:"tool_calls"`, 단일 assistant 메시지, 단일 함수, 문자열로 된 빈 JSON 객체, 최대 128자의 안전한 ASCII 불투명 ID(`[A-Za-z0-9][A-Za-z0-9_-]{0,127}`)만 허용한다. 특정 공급자 접두사를 요구하지 않는다. 유효한 단일 도구에 수반된 최대 300자의 안전한 문장 또는 공백은 버리고 표시·서명·재전송하지 않는다. 개인정보·추론·다른 도구·복수 호출·임의 인자·일반 종료는 차단한다.

성공 응답 예시

```json
{"query":"서울 마포구 행사","ticket":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","expiresAt":1798772580,"proposal":"offer_web_search","reply":"앱 제안 · 웹 출처 검색 · 실행 전","receipt":"1798772400.bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"}
```

이 단계에서 Tavily와 서울시 자료를 조회하지 않는다. `receipt`는 기존 서명 방식을 별도 용도에 적용한다. 계정·세션·발급 시각·턴·난수 티켓·정규화 조건·동의 버전·제안명·고정 안내문·호출 ID를 묶는다. `grounded_turns`에서 제안 시작을 한 번만 허용한다. `grounded_offers`에는 턴 해시, 발급 초, 임시 공급자 호출 ID와 서명값 해시만 보관한다. 승인 시 원자적으로 소모하고 취소 시 삭제한다. 만료 후에는 사용할 수 없으며 다음 도구 트랜잭션 성공 시 만료분을 정리한다. 호출 ID는 앱으로 반환하지 않는다.

### 2. 검색어 승인과 실행

응답의 정확한 `query`와 추가 AI 비교 안내를 한 번 표시한다. 이 턴만 대기 중이면 “응 찾아줘” 또는 승인 버튼을 확인으로 쓴다. 최초 요청의 `mode`를 `recommend`로 교체하고 `confirmed:true`, 응답의 `ticket` 및 `receipt`만 추가한다. 그 밖의 필드는 모두 동일해야 한다. 모델 제안이나 이전 턴의 긍정으로 실행하지 않는다.

```json
{"mode":"recommend","turn":"11111111111111111111111111111111","district":"마포구","category":"event","consent":true,"consentVersion":1,"chatConsent":true,"chatConsentVersion":4,"nativeToolsConsent":true,"nativeToolsVersion":1,"groundedConsent":true,"groundedConsentVersion":2,"confirmed":true,"ticket":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","receipt":"1798772400.bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"}
```

승인 후 당일 서울시 자료와 Tavily 결과를 기존 방식으로 대조한다. 일치 후보가 없으면 `no_verified`로 끝난다. 일치 시 최초 고정 system·user 메시지 뒤에 다음 두 메시지를 붙인다. 이 예시에서 유일한 식별자는 공급자가 만든 일회성 도구 호출 연결 번호다.

```json
[
  {"role":"assistant","content":null,"tool_calls":[{"id":"call_abc123","type":"function","function":{"name":"offer_web_search","arguments":"{}"}}]},
  {"role":"tool","tool_call_id":"call_abc123","content":"{\"candidates\":[{\"index\":0,\"kind\":\"exhibition\",\"free\":false,\"window\":\"ongoing\",\"span\":\"multi\"}]}"}
]
```

최종 요청은 `tools` 없이 `tool_choice:"none"`이다. 두 AI 요청 모두 원문 대화·명칭·구·주소·좌표·날짜·사용자 및 행사 ID·외부 텍스트·링크를 받지 않는다. 응답은 [기존 v1 순위와 사유 검증 및 한국어 결과 스키마](GROUNDED_EVENTS.md#결과-표시)를 따른다. 새로운 도구 호출, 임의 문장, 거짓 사유, 출력 오류는 503으로 끝낸다. 400 등 후속 도구 메시지 거절 시에도 재시도나 일반 대화로의 자동 전환을 하지 않는다.

### 3. 만료와 철회

180초는 최초 제안 요청을 등록한 시점부터 계산한다. 한국 날짜가 바뀌면 더 빨리 만료된다. 동의 철회·새 턴·화면 전환·세션 종료 시 앱은 대기 중 응답을 폐기하고 요청을 중단하며, 별도의 신호로 `{"mode":"cancel","turn":"11111111111111111111111111111111"}`을 보낸다. 세션 종료 전 취소한다. 성공 응답은 `{"status":"cancelled"}`다. [기존 오류 코드](GROUNDED_EVENTS.md#오류)를 적용한다. 동의 누락·잘못된 형식은 422, 서명·세션 범위 변경 및 만료는 403 또는 인증 해제 시 401, 중복 시도는 409다. 어떤 오류에도 자동 재시도하지 않는다.

## 로컬 검증

`python -m unittest backend.test_grounded_tool`의 ASGI 시험은 실제 HTTP 요청 본문을 모의 전송 계층에서 대조한다. 모델의 두 번째 후보 선택, 동일 호출 ID, 미검증 결과 배제, 호출 순서와 횟수, 병렬·재사용·변조·만료·취소, 429와 후속 입력 거부를 검사한다. 실제 공급자에 연결하지 않는다.
