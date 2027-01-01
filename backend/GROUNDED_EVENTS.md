# 서울 행사 웹 대조와 AI 추천 v1

이 문서는 AI 비교만 한 번 수행하는 v1 경로를 설명한다. 모델의 도구 제안부터 시작할 때는 [별도 동의 v2의 함수 호출 계약](GROUNDED_TOOL.md)을 사용한다. 같은 턴에서 두 경로를 함께 실행하지 않는다.

## 적용 조건

기본은 꺼짐이다. 검토와 화면 연동이 끝난 뒤 운영자가 별도로 `DANDURI_GROUNDED_EVENTS=1`을 선택해야 한다. 기존 Workers Chat 무료 확인과 설정, Tavily 검색·무료·PAYG 꺼짐 확인과 설정, 서울시 행사 키(샘플 제외), 허용된 2인 커플 공간 및 동일한 영속 할당량 저장소가 필요하다. 이 변경에는 배포·설정 변경이 없다.

기존 `POST /v1/workers-chat`에 `{"capability":true}`를 보냈을 때 `groundedEventsVersion === 1`과 `webSearchVersion === 1`이 모두 있어야 제공한다. 기능 광고는 현재 잔량이나 서울시 응답을 보장하지 않는다. 꺼진 경우 새 필드는 생략되고 새 경로는 404다. 기존 대화 티켓, 과거 대화 증명, 웹 전용 티켓은 이 경로에서 사용할 수 없다.

## 사용자 동의와 한 번의 확인

- 앱에서 사용자 발화로 확정한 서울 자치구 하나와 행사 종류 하나만 사용한다. 지역이나 종류가 불명확하면 빠진 조건만 묻는다. 모델의 제안은 실행 권한이 없다.
- 기존 웹 검색 동의 v1은 공개 검색어를 Tavily에 보내는 용도다. **별도의 행사 추천 동의 v1**은 서울시 상세 링크와 일치한 최대 세 건의 익명 특징을 Cloudflare Workers AI에 보내 추가로 최대 한 번 비교하는 용도다. 기존 대화·도구·코스 동의로 대체하지 않는다. 예시 문구는 “서울시 자료와 일치한 행사만 AI가 한 번 비교해요. 행사 종류, 무료 표시, 기간 구분과 임시 번호를 보내요. 대화, 이름, 링크, 정확한 날짜는 보내지 않아요.”이다.
- 두 동의를 구분해 같은 화면에 표시할 수 있다. 버전과 계정·기기 세션에 맞는 동의가 이미 유효하면 반복해 묻지 않는다. 앱은 철회 가능하게 관리하고, 요청마다 두 항목을 명시한다. 서버는 개별 요청의 값과 취소 상태로 판단한다. 단말 내부에서만 바뀐 동의는 서버가 알 수 없다.
- 미리보기의 정확한 검색어와 추가 AI 비교 여부를 한 줄에 표시한다. “서울 마포구 행사 · 웹 검색 후 일치한 행사만 AI로 비교할까요?”처럼 제시한다. 이 제안이 현재 대화에서 유일한 대기 건일 때만 버튼 또는 “응 찾아줘” 같은 직접 긍정을 해당 건의 확인으로 사용한다. 긍정 발화를 일반 채팅이나 검색 API에 다시 전송하지 않는다. 제안 전의 긍정, 단순 동의, 다른 턴, 모델 응답으로 자동 실행하지 않는다.

## 요청과 상태

모두 같은 출처의 HTTPS `POST /v1/grounded-events`로 보낸다. `Origin`과 커플 세션 쿠키가 필요하다. `Authorization`은 허용하지 않는다. JSON 객체 한 개, 최대 1024바이트이며 중복·추가 키와 형 변환을 거부한다. 클라이언트는 `credentials: "same-origin"`, `redirect: "error"`, `cache: "no-store"`와 취소 신호를 사용한다. 응답은 `private, no-store`이다.

### 미리보기

```json
{"mode":"preview","turn":"11111111111111111111111111111111","district":"마포구","category":"event","consent":true,"consentVersion":1,"groundedConsent":true,"groundedConsentVersion":1}
```

`turn`은 앱이 매 제안마다 안전한 난수 16바이트로 만든 32자리 소문자 16진수다. `district`는 서울 25개 자치구의 정식 명칭이다. `exhibition`은 전시, `performance`는 서울시 정규화 분류인 공연·기타, `event`는 이 둘과 축제·팝업·체험을 포함한다. 검색어는 각각 “서울 {구} 전시”, “서울 {구} 공연”, “서울 {구} 행사”로만 만든다. 리뷰, 정밀 위치, 선호도, 대화문, 임의 기간은 받지 않는다.

```json
{"query":"서울 마포구 행사","ticket":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","expiresAt":1798772580}
```

예시 티켓과 시각은 가상 값이다. 서버가 발급한 무작위 32바이트 티켓만 사용한다. 유효기간은 발급 후 180초 미만이며 한국 날짜 변경 시 더 빨리 만료된다. `expiresAt`은 Unix 초다. 미리보기는 세션과 저장소만 확인하며 검색과 모델 호출을 하지 않는다.

### 실행

```json
{"mode":"recommend","turn":"11111111111111111111111111111111","district":"마포구","category":"event","consent":true,"consentVersion":1,"groundedConsent":true,"groundedConsentVersion":1,"confirmed":true,"ticket":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"}
```

같은 값으로 한 번만 전송한다. 기존 `/v1/tavily-search`, `/v1/events`, 추가 일반 채팅 호출을 병행하지 않는다. 서버는 세션·커플 공간·좌석·턴의 해시와 티켓·구·종류·두 버전을 묶은 해시를 검증하고 영속 트랜잭션에서 대기를 실행 중으로 바꾼다. 한 번 실행 중으로 바뀌면 실패해도 다시 사용할 수 없다. 세션이나 좌석이 바뀌면 기존 티켓을 사용할 수 없다. `grounded_turns`에는 해시 두 개, 발급 초와 상태만 남기며 다음 접근 시 만료분을 정리한다.

### 취소와 철회

```json
{"mode":"cancel","turn":"11111111111111111111111111111111"}
```

같은 세션에서 동의값이나 티켓 없이 취소한다. 성공은 `{"status":"cancelled"}`이다. 대기·실행 중 모두 취소할 수 있고 미리보기와 경합해도 취소 상태를 기록한다. 두 동의 중 하나라도 철회되거나 화면 이탈, 새 질문, 조건 변경, 로그아웃, 계정·좌석 변경 시 앱은 즉시 해당 턴을 무효화하고 기존 요청을 중단한다. 가능하면 세션 종료 전에 **별도 신호**로 취소 요청도 보낸다. 이미 보낸 외부 요청을 회수하거나 사용량을 환급할 수 없다. 응답 시 대화·턴·세션·두 동의·기한이 모두 유지되는지 다시 확인하고 늦은 응답은 버린다. 오류·시간 초과·취소에 자동 재시도하지 않는다.

## 결과 표시

```json
{
  "status":"recommended",
  "asOf":"2027-01-01",
  "reply":"서울시 자료와 일치한 ‘합성 전시’ 행사를 추천해요. 공식 안내에 무료로 표시돼 있어요.",
  "verified":[{"id":"00000000000000000001","title":"합성 전시","venue":"합성 전시장","district":"마포구","kind":"전시","start":"2027-01-01","end":"2027-01-02","price":"무료","free":true,"sourceUrl":"https://culture.seoul.go.kr/event/detail?id=101","rank":1,"reason":"free","reasonText":"공식 안내에 무료로 표시돼 있어요."}],
  "independent":[],
  "leads":[{"status":"unverified","sourceUrl":"https://culture.seoul.go.kr/event/detail?id=109"}]
}
```

- `verified`는 AI 추천순이다. 1건이면 그 한 건에 대한 사유만 고른다. `independent`는 서울시 자료에서 따로 찾은 대안으로 동일한 카드에서 `rank`, `reason`, `reasonText`를 뺀 구조다. 두 목록 합계 최대 3건이다. 대안에는 웹 일치나 AI 추천 표시를 붙이지 않는다.
- `leads`는 일치하지 않은 웹 주소 최대 3건이다. 반드시 “미확인 웹 단서”로 분리한다. 자동 열기·프리뷰·저장 없이 안전한 HTTPS 링크만 사용한다. 모든 텍스트는 일반 문자열로 표시하고 HTML로 처리하지 않는다. 결과와 출처를 모델 대화 이력, 저장소, 일정이나 기록에 자동으로 넣지 않는다.
- 일치가 없으면 `status:"no_verified"`, `verified:[]`이며 모델 호출이 없다. 서버의 한국어 `reply`를 그대로 표시한다. 대안과 단서는 모두 비어 있을 수 있다. 일치란 상세 링크와 서울시 행사 레코드의 대조이며 당일 개장, 잔여석, 평점, 후기나 혼잡도를 보증하지 않는다.
- 한국 날짜 기준 당일 `ok` 상태의 서울시 문화행사 자료만 사용한다. 서울시 정규화 목록 최대 500건에서 중복 ID와 다른 행에 공유된 링크를 먼저 제외한다. 서울문화포털의 식별자 있는 행사 상세 경로나 서울시 공공예약의 상세 주소만 허용하며 원본 `detail_url`과 완전히 같아야 한다. 일반 홈페이지, 유사 제목, 프래그먼트, 다른 쿼리와 외부 주최사 링크는 대조 근거로 쓰지 않는다. 필수 텍스트, 구, 분류, 서울 좌표 범위, 시작·종료일 순서, 종료 전 또는 종료일 당일, 90일 이내 시작 여부를 확인한다.

## 모델 경계와 할당량

Gemma 4 26B의 고정 시스템 지시와 다음 형태의 사용자 역할 JSON 한 개만 전송한다.

```json
{"candidates":[{"index":0,"kind":"exhibition","free":true,"window":"ongoing","span":"multi"}]}
```

`kind`는 `exhibition|performance_other|festival|popup|experience`이다. `free`는 공식 무료 표시를 확인한 경우만 참이다. 거짓에는 미상도 포함한다. `window`는 행사 기간 내 `ongoing`, 1~7일 후 시작 `soon`, 그 뒤 `later`이다. `span`은 하루 `single` 또는 그 이상 `multi`이다. 모델 결과는 `{"ranking":[{"rank":1,"index":0,"reason":"free"}]}` 형식으로만 허용한다. 입력 번호 전체를 한 번씩 사용하고 순위는 1부터 연속이다. 사유는 해당 행의 window 또는 span 값, 무료 확인 시에만 free를 쓴다. 서버가 한국어 문구와 카드를 구성한다.

Tavily basic 1회, 보고된 사용량은 정확히 1이어야 한다. 기존 임대와 계정별·전역 한도를 공유한다. Workers 호출은 최대 1회이며 일반 대화와 같은 할당량과 대기 시간을 적용한다. 기존 설정의 낮은 상한을 유지하며 최대 분당 20회, 하루 전체 300회, 좌석당 하루 150회다. 별도 증액·추가 공급자·실패 시 재시도가 없다.

## 오류

오류 본문은 `{"detail":"고정 코드"}` 형태다. 후보와 공급자 본문은 포함하지 않는다. 요청 전체 제한은 65초다.

| HTTP | detail | 앱 처리 |
| --- | --- | --- |
| 401 | unauthorized | 세션 확인 |
| 403 | invalid_origin, invalid_scope, couple_not_enabled, expired, cancelled | 대기 해제, 이전 결과 폐기 |
| 404 | disabled | 기능 숨김 |
| 409 | already_used | 중복 처리 중지 |
| 413, 422 | input_too_large, invalid_request | 요청 구성과 동의 상태 점검 |
| 429 | quota, busy, already_used, rate_limited | 한도 안내, 자동 재전송 금지 |
| 503 | feed_unavailable, couple_unavailable, quota_storage, credit_unavailable, usage_unverified, not_configured, malformed, disabled, timeout, unavailable | 확인 실패 안내, 추천 카드 생성 금지 |

Workers 제한은 기존 `Retry-After`와 `X-Danduri-AI-Status`(minute, daily, busy), 일일 한도는 `X-Danduri-AI-Reason`을 사용할 수 있다. 응답 검증 실패는 503 unavailable과 `X-Danduri-AI-Status: answer_invalid`다. 검증 실패나 한도 초과를 “검색 결과 없음”으로 표시하지 않는다.
