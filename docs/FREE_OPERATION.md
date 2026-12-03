# 단둘이 월 운영비 0원 검토

## Workers AI 운영 설정

- 기본 공급자는 Workers AI의 Gemma 4 26B A4B다. Render의 서버 환경변수에 `DANDURI_AI_PROVIDER=cloudflare`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`을 설정한다. Cloudflare 계정의 Workers Free 요금제를 확인한 뒤 `DANDURI_CLOUDFLARE_FREE_CONFIRMED=1`을 켠다. 토큰은 서버 비밀값에만 입력한다. [Workers AI REST](https://developers.cloudflare.com/workers-ai/get-started/rest-api/)
- Render와 공유하는 PostgreSQL에 UTC 날짜별 9,000 Neurons를 배정한다. 요청 전 예상 사용량을 예약하고 응답의 실제 입력·출력 토큰을 Gemma 요율인 100만 토큰당 9,091·27,273 Neurons로 환산해 정산한다. 사용량이 없거나 응답이 실패하면 예약분을 유지한다. Gemini의 분·일·월 호출 수 제한은 Workers AI에 적용하지 않는다. 계정 전체 10,000 Neurons의 무료 상한은 Cloudflare가 적용한다. [Workers AI 요금과 한도](https://developers.cloudflare.com/workers-ai/platform/pricing/)
- 같은 커플의 동일 요청은 기존 캐시를 공유한다. 캐시 적중 시 예산을 사용하지 않는다. 계정 무료 한도 오류는 다음 UTC 일자까지, 기타 429는 Retry-After 또는 60초 동안 외부 호출을 중지한다. 코스는 주변 장소 추천으로 이어지고, 캡션은 기존 장소 검색 결과를 유지한다. 사진만 있을 때 읽을 수 없으면 직접 장소 검색으로 이어진다.
- 실사용 권한은 인증된 커플 공간을 확인한 뒤 Render의 `DANDURI_COUPLE_SPACE`로 연결한다. 이전 값을 운영자만 보관한다. Workers AI를 중지할 때는 공급자를 `off`로 바꾼다. 기존 저장과 일정은 같은 DB를 사용한다.

2026-12-02 기준. 무료 프로젝트와 무료 호스팅 요금은 가입 화면과 콘솔에서도 확인한다. 계정 가입, 결제, 외부 모델 호출, 운영 배포는 진행하지 않았다.

## AI와 구독

| 선택지 | 비용과 제약 | 단둘이 적용 |
| --- | --- | --- |
| 내장 OSM 검색 | 계정과 호출 비용 없이 서울 장소 후보를 찾는다. 링크에서 원문을 수집하거나 사진을 인식하지는 않는다. | 기본값. 외부 호출 중단 후에도 유지한다. |
| Gemini 3.5 Flash-Lite | AI Studio 무료 프로젝트의 Standard 텍스트·이미지 입력과 출력은 무료다. 무료 한도는 프로젝트·모델에 따라 다르며 AI Studio에서 확인한다. Google 일간 한도는 태평양 시간 자정에 초기화된다. 무료 입력·출력은 서비스 개선과 사람 검토에 쓰일 수 있어 개인·민감 정보는 보내지 않는다. | 공개 장소 캡션과 개인정보를 가린 캡처에 한해 적용. 결제를 연결하지 않은 전용 프로젝트로 운영한다. [가격](https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite) · [한도](https://aistudio.google.com/docs/rate-limits) · [약관](https://aistudio.google.com/docs/terms) |
| OpenAI API | 일반 API는 ChatGPT 구독과 요금 체계가 분리돼 있다. 자격을 갖춘 Pro·Business 구독의 소유자는 연계된 API 조직에 프로모션 크레딧을 받을 수 있다. 적용되는 계정에는 결제수단 없이 활성 크레딧을 사용할 수 있다. 구매 크레딧이 남아 있으면 프로모션 소진 후 그 잔액이 쓰일 수 있다. | 기본 꺼짐. 해당 혜택이 있다면 ChatGPT **설정 → 결제** 또는 API Platform **Billing**에서 크레딧을 확인한다. 별도 결제수단·자동충전·구매 잔액을 확인한 뒤 전용 API 키로만 연결한다. [API 과금](https://help.openai.com/en/articles/9039756-managing-billing-for-chatgpt-and-the-api-platform) · [구독 연계 크레딧](https://help.openai.com/en/articles/20001626-api-credits-benefit-for-eligible-chatgpt-subscriptions) |
| Sign in with ChatGPT | 제휴된 앱에서는 로그인과 별도 동의 후 적격 플랜의 사용량을 공유할 수 있다. 상업 파트너 신청 경로가 있다. | 현재 단둘이의 범용 백엔드 인증 수단으로 구성하지 않았다. 사용자 ChatGPT 로그인 세션이나 Codex 자격증명을 복사하지 않는다. [로그인](https://help.openai.com/en/articles/20001410-sign-in-with-chatgpt) · [플랜 공유](https://help.openai.com/en/articles/20001542-using-your-chatgpt-plan-in-other-apps-and-sites) |

무료 AI는 허용된 링크 원문을 가져오는 서비스와 별개다. Apify는 기존 공급자·허용 URL 설정에 더해 `DANDURI_ALLOW_METERED_COLLECTION=1`을 지정한 경우에만 호출한다.

## 2026-12-03 Gemini 및 대체 모델 검증

- 싱가포르 Render Free에서 `gemini-3.5-flash-lite` 호출은 위치 관련 `400 FAILED_PRECONDITION`으로 거절됐다. 일회성 외부 연결에서도 싱가포르로 표시되는 Render 공유 IP를 확인하고 진단 코드를 제거했다. 한국의 로컬 PC에서 동일 키·모델로 실행한 북촌 4곳 코스(628ms), 한국어 캡션(843ms), 모의 JPEG 간판(1,892ms)은 모두 성공했다. 수치는 각각 한 번의 모델 호출이다. Google이 판정한 요청 출발 국가와 프로젝트의 결제 프로필은 확인하지 못했다. [Gemini 지원 지역](https://ai.google.dev/gemini-api/docs/available-regions) · [Render 외부 IP](https://render.com/docs/outbound-ip-addresses)
- Cloudflare 공개 Playground의 Gemma 4 26B A4B는 북촌 코스에서 등록 후보만 선택하고 모의 캡션의 상호·주소를 추출했다. 두 번째 모의 입력에서 폐관 전 체류가 불가능한 곳을 제외했고 영업시간 미확인 후보와 주소가 빠진 캡션도 구분했다. Workers AI 인증 REST의 이미지 처리와 응답 시간은 별도 검증 대상이다. Workers Free는 하루 10,000 Neurons를 제공하며 한도를 넘으면 요청이 실패한다. [Gemma 모델](https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/) · [Workers AI 가격](https://developers.cloudflare.com/workers-ai/platform/pricing/)
- Gemini를 별도로 실행한다면 Vercel Hobby의 서울 함수가 후보에 든다. 서울 함수에서 Google의 지역 판정과 실제 호출 속도를 검증한 뒤 적용한다. [실행 지역](https://vercel.com/docs/regions) · [함수 지역 설정](https://vercel.com/docs/functions/configuring-functions/region) · [Hobby](https://vercel.com/docs/plans/hobby)
- 운영 조합을 검토할 때 Gemini와 Workers AI는 각각 무료 플랜·허용된 처리 범위·실행 환경을 확인한 뒤 사용한다. 인증과 커플 접근 제어는 기존 서버에 두고 외부 호출 전에 제공자별 공유 한도를 차감한다. 두 모델과 공공데이터 조합은 같은 상호·지점·주소, 중복, 방문 순서, 거리·체류 시간 검증을 통과해야 한다. 두 서비스가 불가하면 코스는 기존 데이터로 구성하고, 캡션과 사진은 장소 이름·주소 직접 검색으로 이어진다.

## 키 설정과 자동 중단

1. Google AI Studio **Get API key**에서 단둘이 전용 프로젝트의 키를 만든다. 프로젝트 요금제 표시가 **Free**인지 확인하고 유료 과금을 연결하지 않는다. [Google API 키 안내](https://aistudio.google.com/docs/api-key)
2. 서버 환경변수에만 `GEMINI_API_KEY`, `DANDURI_AI_PROVIDER=gemini`, `DANDURI_GEMINI_FREE_CONFIRMED=1`을 설정한다. 확인 플래그는 운영자가 직접 요금제를 확인했다는 표시다. 프로그램은 키의 Google 요금제를 조회하지 않는다. 기본 모델은 `gemini-3.5-flash-lite`이며 `DANDURI_GEMINI_MODEL`로 바꾼다. 다른 모델을 설정할 때도 무료 텍스트·이미지 지원 여부를 확인한다.
3. `DANDURI_AI_MAX_PER_MINUTE` 기본 3, `DANDURI_AI_MAX_PER_DAY` 기본 10, `DANDURI_AI_MAX_PER_MONTH` 기본 100을 실제 무료 한도 아래로 맞춘다. 하나라도 0이면 외부 모델 호출이 차단된다. 기본값은 제공사 공시 한도가 아닌 단둘이 자체 제한이다. 앱의 일·월 한도는 UTC 기준이고, 분당 한도는 직전 60초에 적용된다.
4. 외부 요청 전에 SQLite 트랜잭션으로 횟수를 예약한다. 실패·타임아웃도 한 번으로 센다. 캐시 응답과 로컬 OSM 검색은 차감하지 않는다. 제공사가 429를 반환하면 숫자 `Retry-After`를 따르되 최소 60초, 헤더가 없으면 24시간 동일 제공사를 차단한다. DB에 기록할 수 없으면 외부 호출을 하지 않는다. 요금이 생길 수 있는 다른 공급사로 자동 전환하지 않는다.
5. 영구 파일을 제공하는 호스트에서는 `DANDURI_AI_QUOTA_PATH`를 그 볼륨의 SQLite 파일로 설정한다. 기본은 분석 캐시 DB다. 디스크가 사라지거나 여러 인스턴스가 각기 다른 파일을 사용하면 앱의 누적 한도가 리셋·분산될 수 있다. 따라서 지역별 프로젝트 한도를 공유하는 무료 Google 프로젝트가 요금 방어의 기준이고, 운영용 누적량에는 공유 영구 저장소가 필요하다. 이 장치는 토큰·계정 잔액 자동 조회나 금액 상한을 제공하지 않는다.

OpenAI를 고를 때는 `DANDURI_AI_PROVIDER=openai`와 `DANDURI_ALLOW_OPENAI=1`을 함께 지정해야 한다. 구독 크레딧으로 쓰더라도 API에서 무료 잔액만 차감하도록 선택할 수 있다는 가정은 하지 않는다. 과금 우려가 없도록 하려면 해당 API 조직의 결제 설정과 잔액을 먼저 확인한다.

## PC를 꺼도 연결되는 배포 선택지

| 후보 | 무료 조건과 지속성 | 현재 FastAPI 적용 |
| --- | --- | --- |
| **Render Free Web Service** | 관리형 HTTPS. 15분 유휴 시 종료되고 다음 요청에서 재시작에 약 1분 걸릴 수 있다. 무료 서비스 시간·대역폭 제한이 있다. 결제수단이 없는 상태에서 대역폭을 초과하면 서비스가 정지한다. 무료 서비스에는 영구 디스크가 없고 로컬 SQLite는 종료·재배포 시 사라진다. 무료 Render Postgres는 30일 후 만료된다. | 기존 FastAPI를 가장 적은 변경으로 두 폰에서 시험할 선택지. 온보딩 없이 0원으로 시작하려면 Free 및 결제수단 미등록을 확인한다. 장기 운용은 별도 영구 저장소와 콜드 스타트 UX가 필요하다. [Render Free](https://render.com/docs/free) |
| **Koyeb Free Instance** | 512MB RAM·0.1 vCPU, 1시간 유휴 시 scale-to-zero. 무료 인스턴스를 제공하지만 계정 확인에 카드 등록을 요구한다. 무료 인스턴스에서 영구 볼륨을 사용할 수 없다. | FastAPI 테스트에 적합하나 결제수단 등록을 피하려는 기준에서는 후순위다. [인스턴스](https://www.koyeb.com/docs/reference/instances) · [Scale to Zero](https://www.koyeb.com/docs/run-and-scale/scale-to-zero) · [결제 FAQ](https://www.koyeb.com/docs/faqs/pricing) |
| **기존 Sites + Cloudflare Workers/D1 계열** | Workers Free는 공시 하루 10만 요청과 호출당 CPU 10ms 제한. D1은 지속형이며 무료 읽기·쓰기 한도에서 제한을 초과하면 오류를 반환한다. 기존 Sites 운영 한도는 별도 확인한다. | 장기 0원에 가깝다. 인증 게이트웨이와 쿼터·캐시 저장소에 D1을 쓸 수 있다. Python Workers의 FastAPI 지원은 확인했으며 기존 uvicorn·로컬 SQLite를 그대로 호스팅하는 방식과 다르다. Pillow 이미지 처리·OSM 검색·CPU 한도를 실측하거나 현재 Sites Worker에 분석 경로를 이식한다. [Workers](https://developers.cloudflare.com/workers/platform/pricing/) · [D1](https://developers.cloudflare.com/d1/platform/pricing/) · [Python FastAPI](https://developers.cloudflare.com/workers/languages/python/packages/fastapi/) |
| **Google Cloud Run** | HTTPS와 요청 기반 scale-to-zero. 무료 할당량이 있으나 Cloud Billing 계정이 필요하고 초과 사용, 네트워크, 빌드·이미지 저장 등으로 비용이 생길 수 있다. | 현재 FastAPI 컨테이너 호환성은 좋지만 고정 0원 우선순위에서는 보류한다. [Cloud Run 요금](https://cloud.google.com/run/pricing) · [Cloud 무료 조건](https://docs.cloud.google.com/free/docs/free-cloud-features) |

두 사람만 쓰는 첫 원격 시험은 **Render Free + 결제 미연결 Gemini 프로젝트**가 단순하다. 이용을 지속할 때는 기존 서비스의 인증과 영구 쿼터를 재사용하는 편이 낫다. 무료 호스팅을 택하더라도 Android 릴리스는 기존 계정으로 인증하는 HTTPS 경로가 필요하다. 현재 개발 APK의 ADB reverse 주소는 PC 밖에서 접속할 수 없다. 호스팅 테스트 전에 PC와 다른 네트워크 또는 모바일 데이터에서 두 시험 계정, 콜드 스타트, 한도 후 로컬 검색, 기존 데이터 보존을 확인한다.
