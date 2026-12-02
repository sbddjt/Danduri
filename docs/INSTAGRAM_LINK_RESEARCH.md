# 인스타그램 링크만으로 장소 찾기

## 현재 결론

대상은 두 사람이 평소 Instagram에서 발견한 일반 공개 게시물과 릴스다. 사용자가 공유한 URL만 받아 게시물의 단서를 읽고, 정확한 지점과 주소를 확인해 저장하는 흐름을 목표로 한다. 실제 서비스 중 Wander가 이 흐름에 Apify를 사용한다고 공개했다. Apify와 Bright Data 모두 소량 무료 이용을 제공하지만, 공개 문서에서 한국의 개인 개발자가 임의의 공개 게시물 원문을 받아 Gemini 무료 API로 처리할 수 있는 범위까지 확인하지 못했다. 따라서 두 공급자의 API를 호출하거나 운영에 활성화하지 않았다.

## 서비스별로 공개된 내용

| 서비스 | 외부에서 확인한 이용 흐름과 공개 기술 | 확인하지 못한 정보 |
| --- | --- | --- |
| Wander | 공개 URL을 Apify로 수집하고 Google Vertex AI, Anthropic, Deepgram, Groq에 텍스트·이미지·영상 프레임·음성 분석을 맡긴다고 명시한다. 게시물·전사·추출 장소를 계정에 보관한다. Creator Studio에서는 별도로 본인이 연결한 프로 계정의 캡션·미디어 URL·게시물 링크 등을 공식 API로 읽는다. | Meta 또는 게시자와 맺은 계약, Apify Actor 이름, 필드별 수집률과 처리 시간. [개인정보 처리방침](https://www.wandermaps.com/privacy) · [Creator Studio](https://www.wandermaps.com/creators) |
| 플린 | 앱스토어에 Instagram 공유 후 장소를 찾아 지도로 저장하는 흐름이 공개돼 있다. | 캡션·태그·릴스 원본의 확보 방법과 수집 계약. [App Store](https://apps.apple.com/kr/app/id6748636707) |
| 쏙핀 | 공유, AI 장소 분석, 지도 저장을 안내한다. 공식 사이트·마켓·공개 이용약관을 확인했다. | 수집 공급사, 게시물의 각 필드 확보 방식, 계약. [공식 사이트](https://ssokpin.com/) · [이용약관](https://ssokpin.com/terms/service) · [Google Play](https://play.google.com/store/apps/details?id=com.commitsw.ssokpin&hl=ko) |
| Mapstr | 공식 FAQ에서 Instagram·TikTok에서 본 장소 가져오기를 안내한다. | 캡션·미디어 확보에 쓰는 공급사와 계정 권한. [공식 FAQ](https://en.mapstr.com/faq) |
| PingPlace | 앱스토어에 소셜 공유와 게시물 내 복수 장소 탐지를 안내한다. | 캡션·장소 태그·영상 확보 경로, 정확도와 계약. [App Store](https://apps.apple.com/kr/app/pingplace/id6820899236) |
| KPin | 개인정보 처리방침에 프로 계정의 공개 캡션·미디어 메타데이터를 읽는 Instagram Graph API 사용 가능성과 Gemini 및 국내 지도·검색 공급사를 명시한다. | 일반 개인 계정의 임의 URL을 지원하는 구체적인 엔드포인트와 공급 계약. [시연](https://kpin.place/intro/en) · [개인정보 처리방침](https://kpin.place/privacy/en) · [이용약관](https://kpin.place/terms/en) |

공개된 기술은 해당 업체의 설명이다. 타 서비스의 계약 상대와 권한 범위, 단둘이로의 권한 이전, 미공개 내부 처리를 확인할 수 있는 공개 자료는 찾지 못했다.

## 단둘이에 적용할 수 있는 범위

| 접근법 | 받을 수 있는 데이터와 인증 | 비용·안정성·적용 범위 |
| --- | --- | --- |
| Apify Instagram Scraper / Reel Scraper | 공식 설명은 공개 게시물과 릴스 URL, 캡션·해시태그·게시자, 게시물별 위치·미디어 필드, 전용 Reel Actor의 전사와 선택적 영상 다운로드를 안내한다. Apify API 토큰을 사용한다. 게시물마다 필드가 있을지는 실제 응답 확인이 필요하다. | Free 월 $5 크레딧, 카드 없이 시작. 범용 Actor 기준 결과 1,000개당 $2.70. 결과 20개면 기본 결과 요금 약 $0.054이며 전용 Actor의 시작·전사·미디어 등은 해당 가격표를 따로 확인한다. 응답 시간·성공률·장기 안정성 미측정. 제3자 권리와 접근 권한은 약관상 별도로 적용된다. [요금제](https://apify.com/pricing) · [범용](https://apify.com/apify/instagram-scraper) · [릴스](https://apify.com/apify/instagram-reel-scraper) · [약관](https://docs.apify.com/legal/general-terms-and-conditions) |
| Bright Data Instagram Scraper API | 공개 게시물·릴스용 구조화 결과와 예시 스키마를 제공한다. 공급사 토큰을 사용한다. 실제 개별 게시물의 캡션·위치 태그·영상 파일·전사 제공 여부는 각각 확인해야 한다. | 공식 표시 기준 월 5,000개까지 카드 없이 무료. 충전 잔액이 없으면 소진 후 요청 오류가 나고, 잔액이 있으면 $1.50/1,000건의 종량제가 적용된다. 성공률·처리 시간 미측정. 이용정책은 제3자 권리를 침해하는 사용을 금지한다. [제품·가격·소진 처리](https://brightdata.com/products/web-scraper/instagram) · [이용정책](https://brightdata.com/acceptable-use-policy) |
| Meta 공식 Instagram API | 인증한 프로 계정의 자체 미디어, 또는 조건에 맞는 프로 계정을 알고 있을 때 Business Discovery로 공개 메타데이터와 미디어를 조회할 수 있다. Messaging API의 공유 게시물 이벤트는 프로 계정의 받은 편지함으로 들어온 메시지를 전제로 하며 미디어 ID·URL·제목과 같은 첨부 정보를 제공한다. | 모든 공개 게시물 URL을 직접 역조회하는 공식 범용 권한은 확인되지 않았다. 사용자 소유 프로 계정이나 받은 편지함을 전제하는 흐름은 현재 요구에 적용 범위가 좁다. [Meta 공식 API](https://www.postman.com/meta/instagram/overview) · [Messaging 변경 기록](https://developers.facebook.com/documentation/business-messaging/instagram-messaging/changelog) |
| 기타 API와 오픈소스 | Feedframer는 본인이 관리하도록 연결한 프로 계정의 게시물을 제공한다. Instaloader 소스에는 수집을 위한 코드와 요청 제한 대응이 있다. | Feedframer Free는 연결 계정 1개 범위다. 오픈소스의 코드 이용허락은 Instagram 게시물 데이터 이용 조건과 별개다. 운영 후보로 적용하지 않았다. [Feedframer 요금](https://feedframer.com/pricing) · [Instaloader 저장소](https://github.com/instaloader/instaloader) |
| 공개 검색과 외부 지도 | 검색 인덱스에 나타난 게시물 링크와 공개 작성자가 직접 연결한 장소를 수동 대조할 수 있다. | 아래 실험에서 4건 중 1건을 주소까지 확인했다. 검색 API로 자동화하려면 인덱스 접근뿐 아니라 결과를 앱에 표시·캐싱할 수 있는 조건도 확인해야 한다. [Brave API 가입 조건](https://api-dashboard.search.brave.com/documentation/quickstart) |
| Gemini URL Context / Google Search Grounding | URL Context는 도구가 열 수 있는 공개 텍스트·이미지·PDF를 처리한다. 릴스 영상·음성은 URL Context의 지원 형식 밖이다. Grounding은 검색 자료를 참고하지만 게시물 원본 제공을 보장하지 않는다. | 일반 공개 Instagram URL의 정확도 미측정. 모델·도구별 무료 할당량은 다르고, Grounding 검색 결과의 표시·저장에는 별도 제약이 있다. [URL Context](https://ai.google.dev/gemini-api/docs/url-context) · [Gemini 약관](https://aistudio.google.com/docs/terms) |
| Android / iPhone 공유 | Android는 Instagram이 인텐트로 전달한 URL과 선택적 공유 텍스트를 받을 수 있다. iPhone 웹앱에는 단축어·붙여넣기로 URL을 전달한다. | 공급사 가입 비용은 없다. URL 뒤의 원본 미디어와 위치는 공유 과정에서 별도 권한으로 전달되지 않는다. |

Meta는 사전 승인 없이 제품에서 데이터를 자동 수집하는 행위를 약관 위반으로 설명한다. 미국 법원이 2024년 Bright Data에 유리하게 판단한 사건은 당시 증거와 로그아웃 상태의 약관 적용 범위에 관한 판단이었다. 국내에서 해당 공급사를 통해 캡션·영상·음성을 받아 별도 사업자의 AI에 전달하거나 보관할 수 있는 계약 조건은 이 판결이나 공급사의 공개 가격표에서 확인되지 않는다. Gemini 무료 처리에서 입력이 Google 제품 개선에 사용될 수 있다는 조건도 권한 판단에 포함한다. [Meta의 자동 수집 설명](https://about.fb.com/news/2021/04/how-we-combat-scraping/) · [미국 연방법원 기록](https://www.govinfo.gov/app/details/USCOURTS-cand-3_23-cv-00077/USCOURTS-cand-3_23-cv-00077-7) · [Gemini 추가 약관](https://aistudio.google.com/docs/terms)

## 새 링크 대조 실험

URL의 게시물 식별자만 공개 검색에서 대조했다. 이전에 실패한 oEmbed 호출과 기존 단둘이 결과 캐시는 사용하지 않았다. 확인된 주소는 2026-09-30 공식 상가정보의 상호·주소 행으로 검증했다.

| 입력 식별자 | 원본 URL과 연결된 외부 장소 단서 | 주소 검증 |
| --- | --- | --- |
| `DWn11y6gRwC` | 공개 작성자 지도에 정확히 같은 Instagram 링크가 레브두에 연결됐다. | 서울 송파구 백제고분로45길 19 2층. [작성자 지도](https://map.neer.my/HO2m8M?smp=lPeLRZamkGmQ2q289Dn) · [공식 상가정보 파일](https://www.data.go.kr/data/15083033/fileData.do) |
| `DZzjcAMyO3T` | 정확히 같은 링크와 장소를 연결하는 근거 미확인. | 미측정 |
| `DUIsSujgcNY` | 정확히 같은 링크와 장소를 연결하는 근거 미확인. | 미측정 |
| `DcAFMxHTMpG` | 정확히 같은 링크와 장소를 연결하는 근거 미확인. | 미측정 |

수동 공개 자료 대조는 1/4였다. 이번 링크 대조에서 원본 수집 API·Gemini 호출·결제는 0건이었다. 자동 원문 확보율, 정확한 지점 매칭률, 걸린 시간, 실제 요청별 비용, 추가 입력 비율은 미측정이다. 공급 권한을 확인한 후 처음 보는 20개 이상을 게시물·릴스·지점이 있는 업소·신규 업소·팝업·전시·복수 장소·영상에만 상호가 나온 경우로 나누어 같은 지표를 비교할 수 있다.

## 무료 이용 확인과 연결 기준

1. 공급사에 공개 게시물·릴스의 URL별 조회 조건과 한국에서 두 사람이 쓸 때 적용되는 권한을 서면으로 확인한다. 사용자 Instagram 로그인 없이 허용되는 게시물 범위, 캡션·위치·이미지·영상·음성의 제공 권한, Gemini 무료 API로의 전달 및 처리, 주소·좌표·링크 등 파생 데이터 저장과 삭제 조건을 포함한다. 공급사마다 1건의 정의와 미디어·전사의 별도 과금도 확인한다.
2. 권한이 확인된 경우 Apify Console에서 Free를 선택하고 `Settings → API & Integrations → Personal API tokens → Create a new token`에서 발급한다. Bright Data는 제품 페이지의 `Start free`로 가입한 후 대시보드에서 API 토큰을 발급한다. 카드·잔액 충전·자동 충전은 사용하지 않는다. 토큰은 Render의 서버 환경 변수에만 입력한다. [Apify 토큰 공식 절차](https://docs.apify.com/integrations/api#api-token) · [Bright Data 무료 가입](https://brightdata.com/products/web-scraper/instagram)
3. 기존 공급사 인터페이스에 게시물별 실제 반환 필드를 매핑하고 짧은 영상·이미지·캡션을 허용 범위에서만 전송한다. Gemini는 장소명·지점·지역·주소 단서를 구조화하고 OSM·공공 상가정보의 확인 후보를 표시한다. 운영 활성화 전 커플 인증, 게시물 정규화, 중복 요청 방지, 공급사·Gemini의 별도 일·월 한도를 검증한다.

현재 앱은 공유 URL로 서버 분석을 요청하고 결과를 같은 커플에서 재사용한다. 기본 공급사는 꺼져 있고, 기존 Apify 코드는 캡션·전사·위치명 텍스트에 한정된다. Android의 URL 단독 자동 경로가 공급사 자료를 Gemini에 넘기는 동작, 전체 미디어 분석, 공급사 월 한도는 승인된 공급원을 확보한 뒤 확인할 작업이다. 현재 운영에서는 링크 공동 저장과 캡션·스크린샷·직접 검색을 이용할 수 있다.
