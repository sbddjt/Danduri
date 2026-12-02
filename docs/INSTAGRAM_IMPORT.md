# Instagram 자동 장소 찾기 검증과 FastAPI 설계

2026-12-02 기준. 공개 응답을 직접 확인한 항목, 업체가 문서에 공개한 항목, 가입이나 권한이 필요한 항목을 아래에 기록했다.

Wander·플린·쏙핀 등 서비스의 공개 자료, Apify·Bright Data의 무료 한도와 적용 조건, 새 URL 네 건의 대조 결과는 [인스타그램 링크만으로 장소 찾기](INSTAGRAM_LINK_RESEARCH.md)에 정리했다.

## 직접 확인한 범위

Meta Graph `v27.0/instagram_oembed`에 토큰 없이 HTTPS GET을 보냈다. 사용자 제공 주소는 추적 쿼리를 제거했다. HTML 원문, 계정 정보, 캡션은 저장하지 않았다. [Meta Instagram oEmbed](https://developers.facebook.com/docs/graph-api/reference/instagram-oembed/) · [무토큰 정책](https://developers.facebook.com/docs/graph-api/reference/oembed-post)

| 입력 | HTTP | 결과 |
| --- | --- | --- |
| 사용자가 준 카페 게시물 | 200 | `version`, `provider_name`, `provider_url`, `type`, `width`, `html` |
| Apify 공개 문서의 릴스 예시 `DX7lzTOJ1p6`, `DXSL4JKEzK1` | 각각 200 | 같은 여섯 필드. 구조화된 캡션, 위치, 원본 이미지·영상 URL과 음성 필드 없음. |
| 별도 공개 문서의 릴스 링크 한 건 | 400 | 오류 `24/2207045`, 요청한 리소스를 찾지 못함. 삭제·제한·주소 오류의 구분은 확인하지 못했다. |

내장 서울 OSM 인덱스 26,973행에서 검증했다. `Blue Bottle Coffee`의 정확 일치는 1건으로 북촌로5길 76에 연결됐다. `스타벅스`는 정확 이름만으로 61건이 일치해 지점 확인이 필요했다. 존재하지 않는 검증 문자열은 0건이었다. 이 실험은 게시물 자체에서 장소명을 추출한 결과나 인식률 측정과는 별개다.

### 사용자 제공 릴스·게시물 6건

같은 엔드포인트로 URL마다 1회 요청했다. 시간은 작업 PC에서 HTTP 응답을 받는 데 걸린 값이며 AI 추출·지도 대조를 포함하지 않는다.

| 유형 | 식별자 | oEmbed | 분석용 원문 확보 | 장소·주소 / 지도 매칭 | 정확도 | 시간 |
| --- | --- | --- | --- | --- | --- | ---: |
| 릴스 | `Dd-8z4ozwGx` | 200 | 미확보 · 임베드 HTML만 | 미실행 | 산정 불가 | 387ms |
| 릴스 | `DZzjcAMyO3T` | 200 | 미확보 · 임베드 HTML만 | 미실행 | 산정 불가 | 229ms |
| 릴스 | `DUIsSujgcNY` | 200 | 미확보 · 임베드 HTML만 | 미실행 | 산정 불가 | 238ms |
| 릴스 | `DcAFMxHTMpG` | 200 | 미확보 · 임베드 HTML만 | 미실행 | 산정 불가 | 231ms |
| 게시물 | `DZCudSrk-6x` | 200 | 미확보 · 임베드 HTML만 | 미실행 | 산정 불가 | 222ms |
| 게시물 | `DWn11y6gRwC` | 200 | 미확보 · 임베드 HTML만 | 미실행 | 산정 불가 | 293ms |

6건 모두 표시용 HTML과 기본 제공자 메타데이터를 반환했다. 캡션·해시태그·위치 태그·이미지/영상/음성 URL의 JSON 필드는 모두 없었다. 브라우징 도구로 원본 페이지를 각각 열었으나 본문을 읽지 못했다. 게시물이 비공개·삭제됐다는 근거는 없다. 이미지·영상 분석, 장소 수와 여러 장소 처리, OSM 매칭에는 입력이 부족했다. 정답 장소·주소 확인 없이 정확도를 백분율로 계산하지 않는다.

응답 범위는 222~387ms, 평균 약 267ms였다. 실제 API 비용은 $0이다. Apify 공식 Free 단가로 6건이 모두 기본 결과 한 건씩 반환되고 추가 이벤트가 없다면 릴스 4건과 게시물 2건은 합계 $0.0158 상당이다. 예시 텍스트 추출 한 번씩을 더하면 표준 단가 합계는 약 $0.022이며, 미디어 다운로드·이미지 토큰·전사·호스팅을 포함하지 않는다. Apify와 OpenAI 호출 비용 및 전체 처리 시간은 실측하지 않았다.

대체 시험은 각 게시물의 캡션이나 간판·주소가 보이는 스크린샷을 원래 URL과 함께 입력한다. 사용자가 확인한 실제 장소·주소를 정답으로 두고, 한 게시물에 여러 장소가 있으면 주소가 다른 지점은 각각 대조한다. 단서가 없거나 모호하면 원본 링크만 저장한 상태에서 수동 검색으로 연결한다.

## 기술 비교

| 방식 | 확보 가능한 입력 | 가격 및 조건 | 안정성·채택 |
| --- | --- | --- | --- |
| Apify 공식 Post Scraper | 게시물 URL에서 캡션, 캐러셀 이미지 URL, 영상 게시물의 영상 URL 등. 위치는 결과가 제공할 때만 단서로 사용한다. | 문서상 Free 플랜 결과 1,000건당 $2.70. Apify 계정과 서버 토큰 필요. [Post Actor](https://apify.com/apify/instagram-post-scraper) | 기술적으로 유력하나 실행은 미검증이다. 비공식 수집, 비공개·삭제·제한 게시물, 원본 URL 만료와 Instagram 변경에 영향을 받는다. |
| Apify 공식 Reel Scraper | 릴스 캡션, 썸네일, 영상 URL. 옵션에 따라 영상 다운로드·전사·위치 관련 데이터. 전사 유무와 정확도는 콘텐츠마다 다르다. | 문서상 Free 플랜 기본 결과 1,000건당 $2.60. 다운로드·전사 등은 이벤트별 단가 확인이 필요하다. 두 공식 Actor 페이지의 ‘from $1’과 Free 플랜 단가를 구분한다. Apify Free가 제공하는 월 $5 크레딧에도 계정이 필요하다. [Reel Actor](https://apify.com/apify/instagram-reel-scraper) · [이벤트 요금](https://apify.com/apify/instagram-reel-scraper/pricing) · [플랜](https://apify.com/pricing) | Post와 같은 권한·안정성 검토가 필요하다. 댓글·프로필·참여 지표를 단둘이 파이프라인에 넣을 이유가 없다. |
| Meta Instagram oEmbed | 공개 임베드 가능 URL의 표시용 HTML과 제공자 메타데이터. 성공 응답에도 추출용 구조화 캡션·원본 파일 필드가 없다. | 현재 Meta 문서상 무토큰 엔드포인트당 시간당 1,000회. [Meta 무토큰 정책](https://developers.facebook.com/docs/graph-api/reference/oembed-post) | 미리보기에는 적합하다. 장소 추출을 위해 HTML을 파싱하는 데이터 공급 경로로 사용하지 않는다. |
| Instagram Messaging API·Webhook | 사용자가 단둘이의 Instagram 프로페셔널 계정에 보낸 DM. 메시지 텍스트와 `ig_post`·`ig_reel` 공유 유형, 메시지에 따라 URL·제목·미디어 식별자나 첨부가 있다. 전체 캡션과 원본 영상은 보장되지 않는다. | Meta 앱, 프로페셔널 계정, 웹훅과 접근 토큰·메시징 권한. 외부 사용자 접근에는 검토가 필요할 수 있다. 프로페셔널 계정과 페이지 연결 요건은 선택한 로그인 방식에 따라 확인한다. [Message 참조](https://developers.facebook.com/docs/graph-api/reference/message) · [메시징 변경 이력](https://developers.facebook.com/documentation/business-messaging/instagram-messaging/changelog/) | 공식적인 별도 입력 경로다. Android 공유 인텐트를 대체하거나 제삼자 DM을 읽는 기능이 아니다. 기존 Android UX의 우선순위에서는 보류한다. |
| OpenAI | 제공받은 캡션, 이미지 속 간판·자막, 합법적으로 받은 영상의 샘플 프레임, 분리한 음성의 전사. 링크만 입력해 원본을 확보하는 서비스는 아니다. | GPT-5.4 nano 예시로 입력 $0.20, 출력 $1.25/100만 텍스트 토큰. 2,000 입력·500 출력이면 약 $0.001025. 이미지 비용은 입력량에 따른다. 음성은 별도 전사 호출로 공식 요금표를 따른다. [모델](https://developers.openai.com/api/docs/models/gpt-5.4-nano) · [요금](https://developers.openai.com/api/docs/pricing) | 장소명·주소 단서 추출에 사용한다. 사진, 프레임, 음성의 단서는 오인식할 수 있어 지도 데이터와 다시 대조한다. 서버 결제·키가 필요해 호출하지 않았다. |
| 기존 OSM 장소 인덱스 | 실제 장소 ID·이름·주소·좌표·분류·별칭·출처. 게시물의 내용을 읽어 오지는 않는다. | 내장 인덱스는 외부 호출 비용이 없다. 출처 표기와 파생 데이터 이용 조건을 준수한다. [OSM 저작권과 이용 조건](https://www.openstreetmap.org/copyright) | 기존 서울 장소 검색을 그대로 재사용한다. 인덱스 범위 밖, 신규·폐업, 동명이점은 별도 처리한다. |

Apify 사용권은 Meta 콘텐츠를 수집·처리할 권한과 별개다. 공개 게시물이라도 무단 자동 수집은 Meta가 차단하는 범주에 들어갈 수 있다. Apify도 제3자 서비스의 조건과 권리를 별도로 적용한다. 본문·프레임·음성의 저작권과 개인정보, 공급자의 재사용 권한을 확인한 뒤에만 테스트 계정과 정해진 비용 한도로 시험한다. 이번에 Actor를 호출하거나 가입하지 않았다. [Meta의 수집 정책 설명](https://about.fb.com/news/2021/05/scraping-by-the-numbers/amp/) · [Apify 약관](https://docs.apify.com/legal/general-terms-and-conditions)

참고 앱은 UX 기준으로 사용한다. PLIN·PingPlace·쏙핀은 공유 또는 링크로 장소를 찾는다고 안내하고, 핀핀은 스크린샷 보완과 주소 확인을 안내한다. Pinmyreel은 AI와 지도 대조, 결과 미탐지 가능성을 공개한다. 이 공개 문구에서 각 서비스의 수집 공급자를 확인할 수 없었고, 여기오디의 내부 구현도 확인하지 못했다. [PLIN](https://apps.apple.com/kr/app/id6748636707) · [PingPlace](https://apps.apple.com/kr/app/pingplace/id6820899236) · [쏙핀](https://ssokpin.com/) · [핀핀](https://apps.apple.com/kr/app/id6815517639) · [Pinmyreel](https://pinmyreel.com/terms)

## 선정과 출시 범위

**기본 경로는 공유 텍스트 또는 사용자 캡션·캡처 → 장소 단서 추출 → OSM 후보 대조 → 주소 확인**이다. 글이 들어오면 로컬 검색을 먼저 실행한다. 확실한 결과가 있을 때는 서버를 호출하지 않아도 된다. 정보가 부족하면 같은 화면에서 **캡션 붙여넣기**, **스크린샷 첨부**, **직접 장소 검색**을 제공한다.

**임의의 링크만으로 자동 추출**하려면 사용할 권한이 있는 콘텐츠 공급자가 필요하다. 현재 비교 대상에서는 Apify Post/Reel이 이 UX에 기술적으로 가장 가깝다. 다만 공급자의 이용 권한과 실측 성공률·비용을 확인할 때까지 기본 경로에서 비활성화한다. 승인된 공급자가 생기면 같은 FastAPI 인터페이스에 교체 가능한 어댑터로 붙인다. 화면에서 성공을 미리 약속하지 않는다.

## FastAPI 인터페이스

기존 Workers/D1은 계정·커플·공동 코스를 계속 처리한다. FastAPI는 분석만 한다. 기존 로그인 origin에서 인증한 게이트웨이가 내부 분석 서비스에 서명한 요청을 전달한다. 분석 서비스의 외부 공개가 필요하다면 짧은 수명의 분석 전용 토큰을 발급한다. 기존 세션 쿠키, Apify·OpenAI 인증 키를 Android 또는 WebView에 전달하지 않는다. FastAPI는 단일 인스턴스부터 시작하고 작업 큐나 새 DB는 긴 영상 분석이 실제로 필요해질 때 도입한다. 기존 Cloudflare Workers는 그대로 Python ASGI 서버 역할을 맡지 않는다.

| 엔드포인트 | 입력과 결과 |
| --- | --- |
| `POST /v1/imports/analyze` | JSON의 `url`, `shared_text`, 선택적 `caption`. 검증된 결과를 `candidates`로 반환하거나, 처리 가능한 단서가 부족하면 `needs_input`과 `reason`, 가능한 `actions`를 반환한다. |
| `POST /v1/imports/analyze-screenshot` | 사용자가 선택한 단일 JPEG·PNG와 선택적 링크·캡션. Android 사진 선택기와 미리보기 후 분석 버튼에서만 전송한다. 링크가 없어도 결과를 볼 수 있다. |
| `GET /v1/imports/{id}` | 승인된 외부 수집 또는 영상 처리를 붙일 때 쓰는 선택적 상태 조회. 긴 요청만 `202`로 돌려주고 요청자만 완료·실패 상태를 읽는다. |

두 POST는 `Idempotency-Key`를 계정과 본문 해시에 묶는다. `candidates`의 장소 필드는 `place_id`, `name`, `address`, `lat`, `lng`, `source`, `dataset_version`이다. 추출 근거는 별도 `evidence`에 `caption`, `image`, `frame`, `transcript` 등 범주와 짧은 입력 인용 또는 프레임 시점을 둔다. `needs_input` 이유는 `no_evidence`, `content_unavailable`, `no_catalog_match`, `provider_unavailable` 등이다. `invalid_url`은 422, 인증 실패는 401/403, 제한은 429로 응답하고 Android는 임시 저장을 유지한다.

### Android와 장소 후보 검증

1. 기존 `MapActivity`의 `ACTION_SEND`와 `danduriReceive`에서 링크와 공유 글을 보존한다. Instagram URL은 허용한 호스트의 HTTPS `/p/` 또는 `/reel/` 경로로 정규화하고 쿼리·프래그먼트를 제거한다. 사용자가 준 URL을 서버가 임의로 따라가지 않는다. 승인된 공급자 API만 고정 호스트로 호출한다. 기존 지도 링크와 코스 링크 분기는 유지한다.
2. 로컬 장소 찾기로 후보를 만들고 현지 주소가 모호하면 같은 화면에서 선택하도록 한다. AI가 필요한 경우에만 사용자 동의와 함께 텍스트나 이미지가 분석 서버로 넘어간다. 현재 로컬 WebView의 읽기 전용 요청 범위를 유지하고, 전용 네이티브 요청 또는 제한된 인증 게이트웨이를 통해 분석을 연결한다.
3. 모델 스키마는 장소명·지점·동네·근거만 반환한다. 모델이 만든 주소·좌표·ID는 채택하지 않는다. 정규화한 이름과 별칭으로 검색한 뒤 동네·주소·좌표 단서로 순위를 매긴다. 높은 확신의 후보도 사용자가 주소를 본 뒤 저장한다. 후보가 여러 개면 원래 장소 문구와 함께 표시하고, 일치가 없으면 가상 장소를 만들지 않는다.
4. 영상은 공급자가 허용할 때만 소수 프레임을 추출하고 음성은 별도 전사한다. 파일은 형식·바이트·재생 길이와 디코딩 크기를 제한한다. 예비 상한은 이미지 1장·5MB, 영상 30초·프레임 6장으로 시작해 실측으로 조정한다. 사용자 원본은 해당 요청 종료 후 삭제한다. 로그인 정보, 원문과 미디어를 운영 로그에 남기지 않는다.
5. 확인된 장소만 기존 개인 저장·주변 코스·공유로 넘긴다. 원본 링크만 저장과 오프라인 검색에는 기존 로컬 데이터 형식을 유지한다. 분석 실패가 공유 초안이나 저장 기록을 지우지 않는다.

### 공급자 테스트와 비용 승인

첫 공급자 시험은 권한 확인과 사용자 승인 후 진행한다. 권한이 확인된 공개 게시물과 릴스 각각 10건에서 URL별 캡션·이미지·원본 영상·전사 유무, 실행당 비용·대기 시간, 삭제·비공개 처리, 주소와 지점 정확도를 따로 기록한다. 합의한 비용 상한, 일일 호출 수와 중복 요청 차단을 먼저 설정한다. 테스트에는 댓글, 프로필 수집이나 콘텐츠 재배포를 포함하지 않는다. API 키는 서버 비밀 저장소, 테스트 증거와 운영 기록은 식별 가능한 원본을 뺀 통계로만 관리한다.

## 구현된 개발용 분석 서버

`backend/providers.py`는 공급자 계약과 Apify 어댑터, `backend/analysis.py`는 OpenAI Responses와 OSM 후보 확인을 맡는다. `backend/main.py`의 단일 POST는 링크·캡션·선택한 스크린샷을 받는다. 스크린샷은 앱에서 축소해 전달하고, 서버에서 형식·크기를 확인하고 메타데이터를 제거한다. 앱은 개발 빌드에서만 ADB reverse로 연결하며 릴리스 APK에는 서버 연결 설정이나 키가 없다. 운영에서 쓰려면 기존 계정과 연결된 HTTPS 게이트웨이가 필요하다. 위의 별도 이미지 엔드포인트와 비동기 조회는 후속 설계다.

로컬 SQLite 캐시의 키는 정규 URL·입력 해시, 지도 데이터 버전, 공급자 권한 목록 버전과 모델 설정으로 계산한다. 후보는 24시간, 일부 미탐 결과는 10분 유지한다. 캡션 원문·이미지·인증 정보는 기록하지 않는다. 제공 글이나 스크린샷이 달라지면 새로 분석한다.

### 발급과 예상 비용

- **Apify.** 권리자가 허용한 공개 URL과 허용 처리 범위를 먼저 확인한다. 가입을 결정한 뒤 Console → **Settings → API & Integrations → Personal API tokens → Create a new token**에서 전용 토큰과 만료일·권한을 정한다. 서버에만 `APIFY_API_TOKEN`, `DANDURI_CONTENT_PROVIDER=apify`, 공백으로 구분한 정규 URL을 `DANDURI_APIFY_ALLOWED_URLS`로 설정한다. 코드에서 Post는 기본 데이터 모드, Reel은 다운로드·음성 옵션을 끈 상태다. 기본 데이터의 캡션과 선택적으로 반환된 위치명만 사용한다. 실제 반환율은 미검증이다. 공시 Free 단가는 Post $2.70, Reel $2.60/1,000건이며 월 $5 크레딧은 계정이 있어야 쓸 수 있다. [토큰 발급](https://docs.apify.com/integrations/api) · [Apify 가격](https://apify.com/pricing) · [Post](https://apify.com/apify/instagram-post-scraper) · [Reel](https://apify.com/apify/instagram-reel-scraper)
- **OpenAI.** API Platform의 조직 프로젝트에서 단둘이 전용 프로젝트를 만들고 프로젝트의 **API Keys → Create new secret key** 또는 **Members → Add service account**로 서버 키를 만든다. Responses 쓰기와 해당 모델 접근만 허용하고, 서버의 `OPENAI_API_KEY` 및 필요시 `DANDURI_OPENAI_MODEL`에 넣는다. 신규 선불 API 계정의 최소 충전은 $5이며 자동 충전을 원치 않으면 결제 화면에서 끈다. GPT-5.4 nano 예시 비용은 입력 2,000·출력 500 토큰에 약 $0.001025다. 이미지 비용은 크기와 디테일에 따라 별도다. [프로젝트와 키](https://help.openai.com/en/articles/9186755-managing-projects-in-the-api-platform) · [최소 충전](https://help.openai.com/en/articles/8264644-setting-up-and-managing-prepaid-api-billing) · [이미지 비용](https://developers.openai.com/api/docs/guides/image-cost-calculator)
- **교체 후보 Bright Data.** 공식 Post/Reel 상품은 공개 게시물·릴스의 설명, 해시태그, 릴스 메타데이터 등을 안내하며 신규 계정에 월 5,000 무료 크레딧을 공시한다. 같은 Meta 권한 검토와 실제 결과 샘플이 필요해 가입하거나 연동하지 않았다. [게시물 API](https://brightdata.com/products/web-scraper/instagram/posts) · [릴스 API](https://brightdata.com/products/web-scraper/instagram/reels)
# 2026-12-02 장소 인식 재검증

## 사용자 사례

- 공유 진단에는 한 요청에서 본문·클립보드 공유 텍스트가 각 69자, 제목 0자, 미디어 첨부 없음으로 남았다. 실제 공유 화면에서 URL 수신을 확인했다. 원문이나 전체 이미지의 자동 저장은 하지 않는다. 로그에는 입력 유형·길이, 후보 수, 처리 시간, 호출 횟수만 남긴다.
- 제공한 이미지에서 `육미안 연남`과 `연남동`을 확인했다. 공식 주소는 서울 마포구 동교로38길 5 2층이다. 기존 OSM에 같은 지점이 `연남 육미안`으로 있었다. 이전 매칭에서 이미지가 `육미안 연남`으로 읽혔을 때 후보가 없었고, 단독 `육미안`은 강남 지점을 가리켰다. 당시 Gemini의 원문 답을 보관하지 않아 실제 OCR 출력은 확인하지 못했다. [공식 매장 안내](https://yukmian.kr/)
- 일반화한 수정은 동네가 앞에 붙은 지도 이름의 별칭, 지점·주소·동네 기반 순위, 명시된 서울 외 지역의 오매칭 차단이다. 텍스트·이미지의 지점·주소·다른 표기를 따로 추출한다. 긴 스크린샷의 최대 변 길이를 1600px에서 1920px로 바꿨다. 해상도 변화만 따로 통제한 정확도 실험은 하지 않았다.

## 공식 접근 경로

| 방법 | 관측과 결정 |
| --- | --- |
| Meta Instagram oEmbed | 2026-06-15부터 공개 콘텐츠 임베딩에 토큰과 앱 검토 요구가 제거됐고, 토큰 없는 한도는 엔드포인트당 시간당 1,000건이다. 이전 공개 게시물·릴스 7개 모두 HTTP 200과 HTML을 반환했고 캡션·위치 필드는 0개였다. Meta 문서가 임베딩 외 메타데이터·콘텐츠 활용을 금지하므로 HTML을 분석 입력으로 사용하지 않는다. [Instagram 공식 문서](https://developers.facebook.com/documentation/instagram-platform/oembed) · [2026 변경](https://developers.facebook.com/docs/graph-api/reference/oembed-post) |
| Apify | Free 월 $5 크레딧이며 카드 등록은 필요 없다. Instagram Scraper는 Free에서 1,000결과당 $2.70이므로 해당 단가만 적용하면 20건은 약 $0.054다. Actor·추가 이벤트·저장 비용과 실패·재시도는 별도다. Reel Scraper는 캡션, 자막, 영상·썸네일 등을 광고하며 단둘이 사례의 반환 여부는 미시험이다. 원본 접근과 복제·AI 전송 권한부터 확보한 뒤 Apify Free 가입, Actor 입력·비용 확인, Console에서 API 토큰 발급, Render 비밀 변수와 허용 URL 설정 순으로 검토한다. 가입, 호출, 유료 전환은 하지 않았다. [Free 요금](https://apify.com/pricing) · [Instagram Scraper](https://apify.com/apify/instagram-scraper) · [Reel Scraper](https://apify.com/apify/instagram-reel-scraper) · [Meta 자동 수집 안내](https://about.fb.com/news/2021/04/how-we-combat-scraping/) |
| Gemini URL Context·Grounding | URL Context는 공개 접근 가능한 웹·이미지를 읽을 수 있지만 로그인 제한이나 영상·음성을 읽는 경로가 아니다. 현행 모델의 무료 검색 Grounding은 지원되지 않아 운영에 연결하지 않았다. 권한 보유 영상이라면 공식 업로드 입력을 사용해 Gemini로 자막·프레임·음성을 분석하는 구조를 검토할 수 있다. 단둘이 운영은 선택한 스크린샷과 캡션만 전송한다. [URL Context](https://ai.google.dev/gemini-api/docs/url-context) · [모델 요금](https://ai.google.dev/gemini-api/docs/pricing/) · [Gemini 영상 입력](https://ai.google.dev/gemini-api/docs/video-understanding) |
| 국내·공공 장소 | 서울 OSM에 없는 장소는 부재로 단정하지 않고 전국 지도 검색으로 연결한다. 카카오 로컬은 키와 앱 활성화가 필요하고, 2026-07-21 이후 계정에서 처음 활성화한 앱에 무료 쿼터가 적용된다. 네이버 구 Search API는 API HUB로 이관 중이며 외부 결과를 앱 데이터베이스에 저장해 사용하는 것은 약관에 맞는 별도 권한이 필요하다. 서울시 문화행사 데이터는 공식 일정 확인에 활용하며 음식점 전수 지도는 별도 공공데이터의 라이선스와 최신성을 검증해야 한다. [카카오 로컬](https://developers.kakao.com/docs/ko/local/dev-guide) · [카카오 쿼터](https://developers.kakao.com/docs/ko/getting-started/quota) · [네이버 약관](https://developers.naver.com/products/terms/) · [서울 문화행사](https://data.seoul.go.kr/dataList/OA-15486/A/1/datasetView.do) |

## 서비스 벤치마킹

- Wander는 개인정보 처리방침에 Apify로 공개 게시물을 가져오고 Vertex AI·Anthropic·Deepgram·Groq에 분석을 요청한다고 밝힌다. 공개한 처리방식만 확인했다. [Wander 개인정보 처리방침](https://www.wandermaps.com/privacy)
- PLIN은 소셜 링크를 지도에 담고, 쏙핀은 공유·직접 검색과 공동 컬렉션을 연결한다. PingPlace는 한 게시물의 복수 장소, Mapstr는 여러 소셜·웹 출처의 지도 가져오기, KPin은 장소 확인과 국내 지도 연결을 제공한다고 공식 소개한다. 단둘이는 복수 후보, 주소 비교, 실패 뒤 검색, 공동 저장을 적용했다. [PLIN](https://apps.apple.com/me/app/plin-korea-local-vibes/id6748636707) · [쏙핀](https://ssokpin.com/) · [PingPlace](https://apps.apple.com/kr/app/pingplace/id6820899236) · [Mapstr](https://en.mapstr.com/faq) · [KPin](https://kpin.place/intro/ko)

## 비교 결과

- 사용자 링크 `DX04vVTzk3y`도 HTTP 200이었다. 반환 필드는 버전, 제공자 이름과 URL, 타입, 너비, 임베드 HTML이었다. 전체 공개 URL 8건의 임베드 성공은 8/8, 캡션·위치 필드 제공은 0/8이다. 임베드를 장소 분석에 사용하지 않아 링크 자체에서 검증된 장소를 얻은 비율은 0/8이다.
- 서울 지도에서 확인한 20개 장소·복수 장소와 오매칭을 확인하는 입력 3개를 같은 조건으로 시험했다. 기대 지점이 상위 후보에 포함된 사례와 첫 후보 또는 첫 여러 후보가 정확한 사례가 각각 16/20에서 20/20으로 바뀌었다. 오탐은 1/3에서 0/3이었다. 23개 검색의 측정 시간은 약 13ms에서 15ms였다. 이 수치는 고정 장소 단서를 사용하는 로컬 검색이며 Gemini·외부 호출이 0회다. 실제 Instagram 20건의 인식률, OCR 해상도별 변화, 장기 사용자 추가 입력률은 측정하지 않았다.
- 재실행은 `python -m backend.benchmark_places`로 한다.

## 공동 게시물 보관과 검색 회귀

- 공동 게시물은 쿼리를 제거한 인스타 URL로 하나만 저장한다. 연결한 장소는 합쳐지므로 두 사용자가 추가한 장소가 서로 덮어쓰이지 않는다. 현재 커플 세션의 공간에서만 접근하며 기존 장소·일정 테이블과 별도다. 전국 지도에서 확인한 주소를 직접 남길 수 있고 이때 위치 좌표는 만들지 않는다.
- Gemini에 최대 4장의 정규화 이미지를 한 번에 전달한다. 이미지 순서와 중복을 제거한 해시를 함께 사용해 같은 커플만 결과를 공유한다. AI 결과는 일치하는 후보가 없어도 24시간 재사용한다. 선택한 이미지 파일과 캡션 원문은 공동 게시물에 보관하지 않는다.
- 지도 기반 입력 29개에서 현재 검색은 기대 장소 24/24와 오탐 방지 5/5를 통과했다. 기존 벤치마크 기준 코드(`b5f8314`)를 같은 고정 입력에 적용하면 각각 17/24와 2/5다. 실제 Instagram 신규 원문이나 새 Gemini OCR을 29회 실행한 결과는 아니다.
- Bright Data도 공식 Instagram Scraper 페이지에서 월 5,000건 무료를 안내한다. 제공사의 무료 범위와 대상 플랫폼의 자동 수집·콘텐츠 전달 허용 범위를 각각 확인해야 하며 운영 제공자는 기존처럼 비활성화 상태다. [Bright Data 제품 안내](https://brightdata.com/products/web-scraper/instagram) · [Meta 자동 수집 안내](https://about.fb.com/news/2021/04/how-we-combat-scraping/) · [Apify 무료 요금](https://apify.com/pricing)

## 운영 배포 후 링크만 재확인

- 공개 릴스 4개와 게시물 4개를 공식 Graph API v27.0 oEmbed에 다시 요청했다. 모두 HTTP 200을 반환했으며 필드는 `version`, `provider_name`, `provider_url`, `type`, `width`, `html`이었다. 별도 캡션·위치·주소 필드는 0/8이다. Meta가 허용하는 사용 범위는 게시물 표시이므로 HTML을 장소 추출에 사용하지 않았다. [공식 oEmbed 제한](https://developers.facebook.com/documentation/instagram-platform/oembed)
- Wander는 Apify로 공개 게시물을 받아 텍스트·이미지·영상 프레임·음성을 외부 서비스로 분석한다고 공개한다. 플린은 앱 소개에서 공유 링크에서 장소 추천을 가져오는 기능을 설명하며, 쏙핀은 약관에 공개 게시물 장소 정보 수집·요약을 명시한다. 플린과 쏙핀의 Meta 접근 방식이나 공급자는 확인하지 못했다. [Wander 개인정보 처리방침](https://www.wandermaps.com/privacy) · [플린 앱 소개](https://apps.apple.com/kr/app/id6748636707) · [쏙핀 서비스 약관](https://ssokpin.com/terms/service)
- Meta API의 권한 있는 프로 계정 미디어와 DM `ig_post` Webhook을 구분한다. DM은 공유 시 미디어 ID·URL·제목을 제공하지만 전체 캡션·정확한 주소에 대한 접근을 보장하지 않는다. 미디어 조회 범위와 이용 권한을 먼저 확인하는 데 적합하며 일반 공유 URL을 처리하는 운영 경로로 연결하지 않았다. [프로 계정 API 권한](https://developers.facebook.com/docs/instagram/platform/instagram-api/changelog/) · [메시지 API 변경](https://developers.facebook.com/documentation/business-messaging/instagram-messaging/changelog)
- 국내 지도는 Instagram 링크에서 장소명을 읽는 단계와 별개다. 카카오는 도로명·좌표·지도 링크를 반환하므로 이미 읽은 상호와 지점 검증에 적합하다. 첫 활성화 앱의 무료 쿼터를 확인하고, Developers 로그인 → 앱 등록 → 카카오맵 사용 설정 ON → 앱의 플랫폼 키에서 REST API 키 확인 순서로 준비한다. 월 0원 조건에서는 비즈월렛 및 유료 설정을 활성화하지 않는다. 보관과 다른 지도 표시 조건은 결과를 연동하기 전에 각각 확인한다. [카카오맵 설정](https://developers.kakao.com/docs/ko/kakaomap/common) · [쿼터](https://developers.kakao.com/docs/ko/getting-started/quota) · [로컬 API](https://developers.kakao.com/docs/ko/local/dev-guide)
- 네이버 지역 검색의 신규 신청은 NAVER API HUB를 이용한다. 네이버클라우드 로그인 → NAVER API HUB에서 지역 검색 API와 현재 무료 조건 확인 → 애플리케이션 등록 → 클라이언트 키 확인 순이다. 구 API의 무료 수치를 신규 HUB에 적용하지 않는다. 전국 음식점 보완에는 무료·자동 승인·이용 범위 제한 없음으로 안내된 공공 상가정보도 비교한다. 이는 행정동·반경 등 지역 단위 조회에 적합하다. [네이버 이관 공지](https://developers.naver.com/notice/article/32530) · [HUB 등록](https://guide.ncloud-docs.com/docs/apihub-migration) · [공공 상가정보 API](https://www.data.go.kr/data/15012005/openapi.do)
- 실제 Android에 `DX04vVTzk3y`를 URL만 전달했을 때 운영 로그는 `source=provider`, `reason=provider_disabled`, Gemini 0회였다. 공동 보관함 링크 저장은 정상이다. 원본 URL을 검색한 예비 확인에서 `DZCudSrk-6x`는 게시자가 공개한 지도 노트에서 정확한 원본 링크와 여러 장소를 발견했다. 같은 방식으로 확인한 두 링크에는 신뢰할 수 있는 연결 자료를 찾지 못했다. 게시자가 제공·허용한 정확한 URL 대조를 추가 후보로 검토하며 자동 수집은 운영에 연결하지 않았다. [게시자 공개 지도 예](https://neer.my/SEYdnS?smp=2RyJVwxGp6POQEjddbl)

| 실제 제공 캡처의 단서 | Gemini·지도 결과 |
| --- | --- |
| 동두천솥뚜껑삼겹살 강남점, 테헤란로1길 20 | 강남역점과 정확한 도로명으로 매칭 |
| 쿠히치 연남, 동교로46길 42-22 | 연남점과 정확한 도로명으로 매칭 |
| 대호손칼국수, 양천향교역 | 이름을 읽었으나 현재 장소 인덱스 미매칭 |
| 우대포 마곡 | 마곡 단서를 읽었으나 현재 장소 인덱스 미매칭. 압구정점은 표시하지 않음 |
| 합정 독막로3길 35 1층 | 상호를 확인하지 못해 후보 없음. 인덱스의 같은 건물 2층 가게는 표시하지 않음 |

강남·연남은 같은 요청에서 두 장소를 분리했고, 강서 두 곳은 두 번째 요청에 함께 넣었다. 공개된 매장 정보와 사용자 사진의 주소를 대조했다. 사진 5장 중 4장의 상호를 읽었고 2장의 정확한 지도 지점까지 확인했다. [강남역점 공식 매장 리스트](https://www.xn--y89as3bn6gvna08gbxvtb56j150c.com/php/board.php?board=store&command=list&no=&page=2&page=5) · [쿠히치 연남 예약처](https://www.tabling.co.kr/place/677cd59c66de5f06988f86ea)
