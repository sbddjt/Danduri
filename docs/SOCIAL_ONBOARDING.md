# 실사용 계정과 소셜 로그인

## 가입과 커플 연결

카카오로 로그인한 뒤 약관에 동의하고 닉네임을 확인하면 계정이 만들어지고 홈이 열린다. 프로필 사진은 선택 사항이다. 소셜 프로필이 없으면 닉네임만 입력한다. 가입 전용 코드는 없다. 커플 연결 전에도 장소 검색과 행사 조회, 개인 장소 저장을 사용할 수 있다.

이어 홈의 **상대방 초대**에서 링크를 공유한다. 받는 사람이 계정이 없으면 가입 후 같은 초대로 돌아간다. 초대한 사람의 닉네임과 제공된 프로필 사진을 확인한 뒤 **연결하기**를 누르면 커플 공간이 열린다. 커플 초대는 48시간 동안 한 번 사용할 수 있다. 기존 개인 장소는 개인 보관함에 남으며, 원하는 장소의 **공유**를 누른 경우에만 공동 보관함에 추가된다.

기존 두 아이디는 개발 검증용으로 유지한다. 비밀번호 로그인과 기존 비밀번호·복구 흐름도 계속 사용할 수 있다. 기존 사용자에게 소셜 로그인 방법을 추가할 때는 PWA에서 해당 아이디로 로그인하고 프로필 → 계정과 로그인에서 제공사를 선택한다. 시작할 때의 기존 세션과 연결을 확정할 때의 세션이 일치해야 한다. 제공사 고유 식별자의 해시로 연결하며, 닉네임과 이메일로 계정을 합치지 않는다. 연결 해제 후 남는 로그인 방법이 없다면 해제할 수 없다. 제공사 계정의 외부 앱 동의 철회는 각 소셜 계정의 보안 메뉴에서 할 수 있다.

## 제공사 등록

세 제공사는 Render의 HTTPS 웹 콜백을 공유 구조로 사용한다. Android에서도 인증은 시스템 브라우저로 진행한다. 아이디와 시크릿은 각 서비스 콘솔에서 확인해 Render의 **Environment**에서만 등록한다. OAuth 제공사나 D1 설정 없이도 기존 비밀번호 로그인은 사용할 수 있다.

| 제공사 | 콘솔 설정 | Render 항목 | 승인된 리디렉션 URI |
| --- | --- | --- | --- |
| 카카오 | **내 애플리케이션 → 애플리케이션 추가**. **카카오 로그인 → 사용 설정**과 **OpenID Connect**를 활성화한다. **앱 → 플랫폼 키 → REST API 키**에서 리디렉션 URI를 추가하고 해당 키와 Client Secret을 확인한다. **동의항목**은 닉네임과 선택 프로필 사진만 설정한다. | `DANDURI_KAKAO_CLIENT_ID`에 REST API 키, `DANDURI_KAKAO_CLIENT_SECRET`에 Client Secret | `https://danduri-analysis-beta.onrender.com/v1/social/kakao/callback` |
| Google | **Google Auth Platform → Branding**에서 앱 이름과 연락 이메일을 입력한다. **Audience**는 개인 계정 사용 시 External을 선택하고 테스트 상태라면 두 Google 계정을 테스트 사용자로 등록한다. **Clients → Create Client → Web application**에서 승인된 리디렉션 URI를 입력한다. 승인이 요구되는 경우 등록한 정책 페이지와 소셜 로그인 흐름을 제출한다. | `DANDURI_GOOGLE_CLIENT_ID`, `DANDURI_GOOGLE_CLIENT_SECRET` | `https://danduri-analysis-beta.onrender.com/v1/social/google/callback` |
| 네이버 | **Application → 애플리케이션 등록 → 네이버 로그인 → PC 웹**에서 서비스 주소를 Render PWA 주소로 설정하고 Callback URL을 추가한다. 제공 정보는 별명과 프로필 사진만 요청한다. **내 애플리케이션 → 멤버관리**에서 두 사람 중 앱 소유자가 아닌 계정을 테스터로 추가한다. 모든 네이버 사용자에게 공개하는 경우 사전 검수가 필요하다. | `DANDURI_NAVER_CLIENT_ID`, `DANDURI_NAVER_CLIENT_SECRET` | `https://danduri-analysis-beta.onrender.com/v1/social/naver/callback` |

[카카오 설정 가이드](https://developers.kakao.com/docs/ko/kakaologin/prerequisite) · [Google Cloud 콘솔](https://console.cloud.google.com/auth/clients) · [Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect) · [네이버 로그인 개발 안내](https://developers.naver.com/docs/login/overview/overview.md) · [네이버 사전 검수](https://developers.naver.com/docs/login/verify/verify.md)

카카오부터 배포하려면 Render의 `DANDURI_SOCIAL_PROVIDERS`에 `kakao`만 지정한다. 제공사 키·시크릿과 D1 연동 확인을 모두 통과한 경우에만 해당 로그인 버튼이 표시된다. Google과 네이버는 각 제공사의 실제 검증 차례에 등록한다. [내 애플리케이션](https://developers.kakao.com/console/app) · [Render 서비스 설정](https://dashboard.render.com/web/srv-dc7fff6k1f9s73dkic20)

배포 뒤에도 카카오가 표시되지 않으면 Render Logs의 `social_config` 줄에서 실행 중인 서버의 설정 상태를 확인한다. 정상 형식은 `kakao_selected=True kakao_client_id_set=True kakao_client_secret_set=True bridge_key=valid_format`이다. 이 줄에는 환경변수의 실제 값이 들어가지 않는다.

### Google과 카카오를 함께 사용하기

1. [Google Auth Platform](https://console.cloud.google.com/auth/overview)에서 **Branding**을 설정한다. **Audience**가 **Testing**이면 실제 사용할 Google 계정을 테스트 사용자에 추가한다. 단둘이는 로그인에 `openid profile`만 요청한다.
2. [OAuth 클라이언트](https://console.cloud.google.com/auth/clients)에서 **Web application**을 만들고 승인된 리디렉션 URI에 `https://danduri-analysis-beta.onrender.com/v1/social/google/callback`을 그대로 입력한다. 서버에서 완료하는 리디렉션 방식이므로 승인된 JavaScript 원본과 Android·iOS 전용 클라이언트는 추가할 필요가 없다.
3. [Render Environment](https://dashboard.render.com/web/srv-dc7fff6k1f9s73dkic20/env)에 `DANDURI_GOOGLE_CLIENT_ID`와 `DANDURI_GOOGLE_CLIENT_SECRET`을 저장하고 `DANDURI_SOCIAL_PROVIDERS`를 `kakao,google`로 지정한 뒤 배포한다. Google 키를 APK나 Cloudflare에 복사하지 않는다. 이미 배포된 Android 앱과 iPhone 웹앱은 서버에서 새 로그인 옵션을 받아온다.
4. 로그인 전 화면에 두 버튼이 표시되는지 확인한다. 카카오로 가입한 사람이 보낸 초대로 다른 사람이 Google에서 신규 가입하면 같은 초대로 돌아온다. 같은 사람이 자신의 기존 카카오 계정에 Google도 연결하려면, 먼저 그 기존 계정에 로그인한 뒤 웹앱의 프로필 → 계정과 로그인에서 Google을 추가한다.

온보딩은 TimeTree의 메신저 초대 링크와 네이버의 간소한 가입 가이드처럼, 필요한 정보만 받은 뒤 사용자가 할 행동을 한 가지씩 제시한다. 기존 설계의 토스·당근·트리플 조사에서는 탐색 구조와 버튼 위계를 참고했다. 해당 앱들의 최신 비공개 가입 환경은 이번에 직접 조작해 확인하지 못했다. 버튼 자산은 개발자 사이트에서 받은 공식 자산을 사용한다. [기존 UI 조사](UX_BENCHMARK.md) · [TimeTree 초대 안내](https://support.timetreeapp.com/hc/ko/articles/203005579) · [카카오 디자인](https://developers.kakao.com/docs/ko/kakaologin/design-guide) · [Google 디자인](https://developers.google.com/identity/branding-guidelines) · [네이버 디자인](https://developers.naver.com/docs/login/bi/bi.md)

첫 화면은 토스 디자인팀이 공개한 가입 사례의 주요 버튼 위치와 TimeTree의 시작 화면 → 로그인 방법 선택 흐름을 참고했다. 단둘이의 한 장면을 화면 전체에 배치하고 시작 버튼은 첫 프레임부터 누를 수 있게 했다. 서울의 골목에서 카페로 걸어가는 남녀를 따뜻한 저녁 빛과 자연스러운 자세로 그린 이미지다. 기본 이미지 생성 도구에서 만들었고, 175KiB WebP와 5초짜리 카메라 움직임을 사용한다. 시스템에서 동작 줄이기를 선택한 사용자는 정지 이미지를 본다. [토스 가입 개선 사례](https://toss.tech/article/signup) · [TimeTree 기존 계정 로그인](https://support.timetreeapp.com/hc/en-us/articles/205141919-How-to-log-in-to-your-account-and-use-existing-data) · [Apple 온보딩 가이드](https://developer.apple.com/design/human-interface-guidelines/onboarding)

## D1과 Render 활성화 순서

2026-12-02에 Sites 버전 15를 운영에 반영했다. 기존 바인딩에 소셜 테이블 네 개와 두 격리 트리거를 추가했다. 운영에서 기존 세션 조회 200, 서명 없는 새 인증 경로 401, 서명한 스키마 준비 검사 200을 확인했다. Render에는 카카오 값과 서버 간 인증 키의 짝을 별도로 설정해야 한다.

1. 운영 변경 전 기존 D1 백업 또는 Time Travel 복구 지점을 기록한다. recovered D1 체크아웃에 `backend/d1/social.ts`를 `lib/danduri-social.ts`로, `backend/d1/route.ts`를 `app/api/duo/social/route.ts`로 복사한다. 이전 Site 소스에서 시작하면 `backend/d1/catalog-places-duo.patch`를 `git apply --unidiff-zero`로 적용해 검증된 상가정보 저장을 연결한다. 기존 `/api/duo` 주소는 유지한다.
2. 테스트 D1에서 `backend/d1/social.sql`을 실행한다. 운영 Sites의 Drizzle에는 이전 마이그레이션을 수정하지 않고 `0007_remove_signup_code_limit.sql`을 추가했다. 카카오로 가입한 계정과 이전 비밀번호 계정은 기존 트리거로 서로에게 커플 초대를 사용할 수 없다. 커플별 정원과 초대 만료는 기존 D1 규칙을 사용한다.
3. `DANDURI_SOCIAL_SECRET`을 32바이트 난수의 64자리 소문자 16진수로 생성한다. 같은 값을 Render 환경변수와 D1 서비스를 호스팅하는 Worker 비밀 변수에 등록한다. D1 서비스의 비밀 바인딩과 배포 권한은 운영자가 확보해야 한다. D1 경로 배포 후 서명 없는 호출은 401이어야 한다.
4. 초기 배포의 `DANDURI_SOCIAL_ENROLLMENT_DIGESTS`와 가입 전용 링크는 현재 코드에서 사용하지 않는다. 가입은 카카오 인증과 약관 동의로 진행하고, 커플 초대만 별도로 전달한다. 예전에 사용한 가입 초대 기록은 마이그레이션에서 지우지 않는다.
5. 등록한 OAuth 키를 Render에 반영해 배포한 후 각 제공사의 취소·성공, 최초 승인, 서버 재시작 후 세션, 초대 재사용 거부, 서로 다른 계정의 공동 데이터 격리를 확인한다. Safari와 홈 화면에 설치한 PWA에서 각각 확인하고, iPhone에서 Safari와 PWA 세션이 별개일 경우 홈 화면 앱에서 로그인한다.

서버 교환에 Google과 카카오는 S256 PKCE, nonce, RS256 서명, 발급자, 수신자, 만료 검증을 사용한다. 네이버는 공식 REST 명세의 state·서버 토큰 교환·인증 사용자 정보 API를 사용한다. 제공사 토큰은 저장하지 않는다. Android 복귀는 기기에만 있는 검증값과 결합한 2분짜리 1회 코드이며, 인증이 끝나면 기존 D1 쿠키 세션을 사용한다. Safari/PWA의 세션 역시 기존 앱과 같은 백엔드를 사용한다.

## AI 권한을 새 커플 공간으로 전환

1. 신규 계정 두 개로 커플 연결을 마친 뒤 각자의 로그인 세션에서 `/v1/couple`의 `space.id`가 같은지, `space.people`이 두 명인지 확인한다. 실사용 공간 ID를 운영자끼리만 확인한다.
2. Render에 이미 설정된 `DANDURI_REQUIRE_COUPLE=1`을 유지하고 `DANDURI_COUPLE_SPACE`를 **새 커플 공간 ID 한 개**로 교체한다. 구 설정 값은 롤백에 대비해 운영자만 보관한다. 기존 테스트 공간의 AI 접근은 끊기고 테스트 장소·일정·Instagram 보관함은 남는다. Neon의 기존 캐시와 무료 사용량 장부를 삭제하거나 이관하지 않는다.
3. 새 커플의 각 계정에서 분석 가능 여부와 테스트 계정의 `couple_not_enabled` 응답을 확인한다. 이때 `APIFY_ENABLED`는 꺼진 상태를 유지한다. 수집 권한이 해결된 뒤 Apify를 켜는 경우에도 해당 공간 인증과 별도의 Apify 제한을 통과해야 한다.
4. 문제가 있으면 Render의 `DANDURI_COUPLE_SPACE`만 이전 값으로 복원한다. 소셜 로그인 자체를 중지해야 하면 해당 제공사 환경변수를 제거하거나 이전 Render 배포를 복구한다. DB 테이블을 내리면 이미 가입한 계정의 로그인 방법이 사라지므로 기본 롤백에 포함하지 않는다.

## 로컬 검증

`node backend/d1/test-social.mjs .handoff/site-service/.sites-checkout`은 임시 D1에서 레거시 DB를 먼저 만들고 가상 계정으로 마이그레이션을 확인한다. Windows가 Workers 실행 파일을 막는 환경에서는 `--sqlite`를 붙이면 Node 내장 SQLite를 이용해 같은 schema와 Worker 코드를 시험한다. Python의 `backend.test_social`은 가상 콜백, RSA 서명 및 nonce, 동의·권한, 기존 쿠키와 Android 복귀를 확인한다.
