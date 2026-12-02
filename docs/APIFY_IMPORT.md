# Apify 기반 인스타그램 가져오기

Android와 iPhone 웹앱의 기존 Instagram 가져오기 요청이 같은 FastAPI 분석 경로를 사용한다. 서버 기본값은 수집 꺼짐이다. 이 상태에서 링크, 캡션, 스크린샷, 직접 검색과 공동 저장의 기존 흐름을 사용할 수 있다.

## 게시물과 릴스 처리

1. 공유 URL의 추적 쿼리를 없애고 게시물 식별자를 확인한다. 허용 목록은 식별자로 대조하며 `/p/`와 `/reel/`로 공유된 같은 게시물은 같은 커플의 분석 캐시를 사용한다.
2. 게시물은 Instagram Scraper의 `directUrls`와 `resultsType: posts`를, 릴스는 Reel Scraper의 `username` 배열에 직접 URL을 넣는다. Actor 실행과 결과 조회를 분리해 `usageTotalUsd`도 기록한다. 제공된 원본 URL·식별자가 요청과 맞을 때만 캡션, 해시태그, 장소 태그, 썸네일·여러 이미지, 영상·음성 URL, 전사를 채택한다. [게시물 스키마](https://apify.com/apify/instagram-scraper/input-schema) · [릴스 스키마](https://apify.com/apify/instagram-reel-scraper/input-schema) · [실행 응답](https://docs.apify.com/api/v2/actor-run-get)
3. 캡션·해시태그·장소 태그를 먼저 대조한다. 부족하면 응답에 포함된 전사를 합치고, Gemini 텍스트 분석으로 장소별 이름·지점·주소 단서를 받는다. 미디어 사용까지 승인된 경우에만 이미지 최대 3장과 짧은 영상 또는 음성을 순서대로 시도한다. 영상에서 자막과 음성을 함께 볼 수 있다. 영상·음성은 제공사가 표시한 길이 45초 이내, 파일 4MB 이내만 처리하고, 이미지는 장당 1.5MB로 제한한다. 미디어는 승인된 Meta CDN 호스트에서만 받고 외부 리디렉션을 따라가지 않는다.
4. 기존 OSM·서울 공공 상가정보로 검증한 후보만 표시한다. 일치하지 않은 단서는 직접 검색에 사용한다. 사용자 선택 후 기존 공동 저장 API를 호출한다. 앱은 수집한 캡션 원문, 미디어 파일, 미디어 URL, 전사를 저장하지 않는다. Neon에는 정규화한 식별자의 해시, 분석 결과와 사용량만 남긴다. Apify가 만드는 실행 데이터셋과 보관 정책은 별도로 적용된다.

## 무료 크레딧과 끄는 방법

- 기본 한도는 **하루 5회, 월 60회, 월 $1.20**이며 집계는 UTC 기준이다. 실행당 최대 **$0.02**를 먼저 예약한다. 비용 응답이 비었거나 통신이 끊기면 해당 실행을 최대치로 계속 계산한다. Actor는 Free 기준 게시물 결과당 약 $0.0027, 릴스 약 $0.0026이다. 릴스 전사는 분당, 제공사 영구 영상 다운로드는 MB당 별도 과금이므로 두 옵션을 모두 껐다. Gemini 호출은 기존 Gemini 예산에서 별도로 차감한다. [Apify 무료 요금과 소진 동작](https://apify.com/pricing) · [릴스 옵션과 과금](https://apify.com/apify/instagram-reel-scraper/input-schema)
- DB 트랜잭션으로 실행을 선점한다. 같은 커플의 같은 게시물에 10분 안에 중복 실행하지 않는다. 확인된 분석 결과는 24시간, 빈 결과나 일부 오류가 있는 결과는 10분을 기본으로 재사용한다. 재시작하거나 요청이 겹쳐도 기존 Neon 기록을 사용한다. 청구 한도 응답 후 월말까지 새 수집을 멈추며 속도 제한 응답은 10분 뒤 풀린다.
- Free 계정을 사용하고 카드와 충전 수단을 등록하지 않는다. 코드에는 결제·구독 변경 기능이 없다. Actor 실행 한도는 별도 플랫폼 사용량이나 같은 Apify 계정의 다른 실행까지 제한하지 않으므로 한도 확인은 Apify Console의 Billing에서도 한다. 급히 끄려면 Render에서 `APIFY_ENABLED=0`으로 저장하고 다시 배포한다.

## 가입, 키와 Render 설정

1. [Apify Free](https://apify.com/pricing)의 **Start for free**를 눌러 계정을 만든 후 Console의 Billing에서 Free와 결제수단 미등록을 확인한다.
2. **Settings → API & Integrations → Personal API tokens → Create a new token**에서 단둘이용 토큰을 만든다. 이름을 지정하고 발급 직후 보관한다. [공식 토큰 절차](https://docs.apify.com/integrations/api#api-token)
3. Render의 **danduri-analysis-beta → Environment**에서 아래 값을 관리한다. 토큰은 해당 화면의 비밀 변수에만 입력한다.

| 서버 환경변수 | 배포 기본값 / 활성 조건 |
| --- | --- |
| `APIFY_ENABLED` | 비워 두거나 `0`. 권한 확인 후 `1`. |
| `APIFY_RIGHTS_CONFIRMED` | 기본 꺼짐. 허용된 게시물의 자동 수집, 추출 결과 보관, Gemini 무료 처리까지 권한이 확인된 후 `1`. |
| `APIFY_FREE_CONFIRMED` | 결제수단 없는 Free 계정을 확인한 후 `1`. |
| `APIFY_API_TOKEN` | 서버에 발급한 토큰. |
| `DANDURI_APIFY_ALLOWED_URLS` | 허용된 공개 게시물·릴스 HTTPS URL들을 공백으로 구분. 목록에 없는 게시물은 공급사를 호출하지 않는다. |
| `APIFY_MEDIA_RIGHTS_CONFIRMED` | 기본 꺼짐. 원본 이미지·영상·음성 전송이 허용된 후 `1`. |
| `APIFY_DAILY_LIMIT` / `APIFY_MONTHLY_LIMIT` | 기본 `5` / `60`. |
| `APIFY_MONTHLY_BUDGET_MICROUSD` | 기본 `1200000` ($1.20). |

운영에서 기존 지정 커플 두 사람의 로그인만 수집을 사용할 수 있다. 새 계정이나 Neon 데이터 이전은 필요 없다. 승인 범위가 좁으면 해당 URL만 넣는다. 일반 공개 게시물 전체를 대상으로 확대하려면 적용되는 수집·AI 처리 권한과 URL별 검증 결과를 바탕으로 별도 정책을 정한다. [공급사 이용 및 데이터 권한 조사](INSTAGRAM_LINK_RESEARCH.md)

## 통합 검증과 실제 벤치마크

모의 Actor 응답을 FastAPI 요청에 연결해 게시물과 릴스 스키마, 복수 장소, 미디어 처리 순서, 검증 실패, 출처 호스트 제한, 두 계정 캐시, 동시 실행 선점, 크레딧 차단을 재현한다. 테스트는 외부 수집이나 모델 호출 없이 임시 저장소에서 실행한다.

```powershell
py -m unittest backend.test_apify
py -m backend.verify_apify usage
py -m backend.verify_apify run .handoff/out/approved-instagram-cases.json --approved-live --replay
```

`usage`는 Render 환경 내에서 같은 `DANDURI_DATABASE_URL`을 사용한다. 로컬 데이터에 대한 조회는 `--sqlite`로 지정한다. 검증 JSON은 URL과 기대 장소를 담은 배열로 준비한다. 각 항목은 `{"url":"…","expected":[{"name":"…","address":"…","id":"…"}]}` 형식이다. 실제 URL·세션은 Git에 보관하지 않는다. 도구는 인증 정보를 가려서 입력받고 결과에는 사례 번호, 원문 확보, 장소명·주소·지점 확인, 응답 시간, 공급사 보고 비용과 캐시 재사용 결과를 기록한다. 24시간 캐시에 있던 응답은 신규 링크 통계에서 제외한다.

## Render 토큰의 일회성 검증

`APIFY_VERIFY_ONCE`에 새 진단 ID를 설정하고 수집을 끈 채 배포하면, 서버가 Apify 계정 인증 API와 월 사용량 API를 먼저 확인한다. 두 Instagram Actor에는 메타데이터 GET만 보낸다. Free와 남은 크레딧이 확인된 경우에만 Apify의 Hello World Actor를 한 번 시작한다. 해당 Actor에는 짧은 테스트 문구만 전달한다. 실행 상태와 키-값 저장소의 고정 결과를 읽고 기본 데이터셋의 조회 권한을 확인한다. 최대 실행 시간 15초, 메모리 128MB, 실행 비용 상한 $0.02를 요청한다. [Apify Hello World](https://apify.com/apify/hello-world) · [실행 상한](https://docs.apify.com/api/v2/actors-runs-post)

진단 ID는 Neon에서 한 번 선점하고, 동일 ID로 재시작되면 다시 실행하지 않는다. 완료 후 환경변수 값을 `off`로 저장한다. Render 로그에는 상태 코드, 정해진 검사값, 금액만 기록한다. 기존 인스타 캐시와 운영 쿼터는 변경되지 않는다. Hello World 성공은 인증과 공통 실행·읽기 권한을 검증한다. 실제 Instagram Actor의 입력별 성공률, 공급사 가용성과 콘텐츠 권리는 별도로 검증한다.

제한 토큰이 계정 정보나 월 사용량 조회에서 `403`을 반환할 수 있다. 이 경우 Apify Billing에서 무료 플랜과 $0.02 이상의 잔여 크레딧을 운영자가 확인한 후에만 `free-confirmed-`로 시작하는 새 진단 ID를 사용한다. `401`, 유료 플랜, 잔여 크레딧 부족에는 이 절차를 적용하지 않는다. Actor 계정 읽기 권한을 확대하지 않고도 Hello World의 실행과 결과 조회를 확인할 수 있다.

2026-12-02 Render 커밋 `804177a`에서 등록 토큰으로 검사했다. 계정 정보와 월 사용량은 `403`, 두 Instagram Actor 메타데이터는 각각 `200`이고 Limited permissions였다. Hello World 실행 요청 `201`, 완료 조회 `200`, 기본 키-값 결과와 데이터셋 조회 모두 `200`이었다. 고정 결과를 검증했고, 실행 한도 $0.02와 Apify 보고 비용 $0.000062를 확인했다. 콘솔의 Free 월 $5.00 한도 내였으며 Instagram이나 Gemini는 호출하지 않았다.

## 게시물별 환경변수를 없애는 권한 관리안

향후 Render에는 공급사 비밀키와 운영 차단 스위치만 둔다. Neon에는 허용 범위와 근거를 기록한다. 승인 범위는 개별 게시물, 게시자가 승인한 전체 계정, 또는 공급 계약이 명시적으로 허용한 공개 게시물 범위 중 하나로 정한다. 각 기록에는 권한 발급 주체, 근거 문서 참조, 해당 제공사, 게시물·릴스 종류, 처리할 데이터 종류, 허용 목적·지역, 유효기간, 철회 여부, 정책 버전을 둔다.

1. 회원이 링크를 공유하면 기존 URL 정규화와 커플 인증을 수행한다. 승인 범위를 공급사의 이용 문서나 권한 있는 메타데이터로 대조한 뒤, 일치하는 경우에만 수집한다. 짧은 링크에서 작성자를 확인할 수 없는 경우, 현재 권한으로 쓸 수 있는 작성자 조회 경로를 사용한다. 확인할 수 없는 경우에는 링크 저장과 수동 분석을 제공한다.
2. 캡션과 위치, 썸네일·영상·음성은 각각 허용 여부를 적용한다. AI 처리자에게 넘기기 전에 별도의 전송·보유 범위도 확인한다. 기본값은 수집 및 AI 전송 차단이다.
3. 공급사 한도와 기존 분석 캐시는 유지한다. 캐시 키에는 권한 정책 버전을 포함하고, 권한이 만료·철회되면 자동 분석 캐시를 재사용하지 않는다. 사용자가 이미 공동 저장한 기록의 처리 범위는 수집 원본의 보유와 구분하여 정의한다.

운영 활성화 전 공급사와 권한 제공 주체에게 한국에서 개인용 앱이 사용할 수 있는 범위, 별도 Meta 승인 또는 공식 API 권한, 자동 수집 및 재가공·표시 허용 범위, Google Gemini 무료 API로의 전송과 입력 활용 가능성, 파생 주소·좌표의 저장 기간과 삭제·철회 절차를 확인한다. 허용 범위가 게시자 단위까지라면 해당 게시자의 새 링크는 추가 설정 없이 분석할 수 있다. 임의 공개 링크 전반을 지원하려면 그 범위까지 명시된 근거가 필요하다. [Meta 자동 수집 설명](https://about.fb.com/news/2021/04/how-we-combat-scraping/) · [Apify 이용조건](https://docs.apify.com/legal/general-terms-and-conditions) · [Gemini 추가 약관](https://aistudio.google.com/docs/terms)
