# 카드 없이 원격 베타 준비

Render Free에서 분석 API를 실행하고 Neon Free PostgreSQL에 분석 캐시와 사용량만 저장한다. 기존 운영 사이트의 커플 계정·공동 저장·일정과 데이터베이스는 그대로 사용한다. 분석용 베타 코드는 기존 커플 로그인과 별개이며 두 휴대폰에 서로 다른 코드를 넣는다.

## 1. 무료 계정과 비밀값 준비

카드 등록, 체험 후 유료 전환, 유료 리소스 선택이 필요하면 진행을 멈춘다. 키, 비밀번호, 연결 문자열, 베타 코드는 채팅·GitHub·공유 스크린샷에 넣지 않는다.

1. **Google AI Studio**의 **Get API key → Create API key**에서 단둘이 전용 프로젝트를 선택한다. 프로젝트 요금제가 **Free**이고 Cloud Billing이 연결되지 않았는지 확인한다. Gemini에 보내는 캡션·스크린샷에는 개인정보를 넣지 않는다. [API 키](https://aistudio.google.com/docs/api-key) · [Google 약관](https://aistudio.google.com/docs/terms)
2. **Neon**의 **Free** 플랜에 가입하고 단둘이 분석 전용 프로젝트를 만든다. 대시보드에서 **Connect → pooled connection**의 PostgreSQL URL을 복사한다. 다른 프로젝트 또는 운영 계정 DB의 URL을 재사용하지 않는다. [Neon Free](https://neon.com/docs/introduction/plans)
3. 프로젝트 루트에서 본인만 보는 터미널로 `python -m backend.issue_beta_codes`를 실행한다. 처음 출력되는 SHA-256 JSON만 Render에 등록한다. 스마트폰에는 각자에게 배정한 원본 코드만 입력한다. 채팅이나 명령줄 인자로 코드를 보내지 않는다. 코드를 교체하려면 새 코드를 생성해 Render의 두 해시를 변경한다.

## 2. Render Free 배포

Render 대시보드에서 GitHub를 연동할 때 `sbddjt/Danduri` 저장소만 허용한다. **New → Blueprint**에서 작업 브랜치 `codex/render-neon-beta`와 루트 `render.yaml`을 선택한다. 생성 확인 화면에서 **Free 웹 서비스 1개**만 표시되는지 확인한다. Neon을 별도로 사용하므로 Render DB나 디스크를 추가하지 않는다. [Render Free](https://render.com/docs/free) · [Blueprint 변수](https://render.com/docs/blueprint-spec)

| Render 환경변수 | 값 |
| --- | --- |
| `GEMINI_API_KEY` | 무료 Google AI Studio 프로젝트 키 |
| `DANDURI_GEMINI_FREE_CONFIRMED` | 결제가 연결되지 않은 것을 확인한 뒤 `1` |
| `DANDURI_DATABASE_URL` | Neon의 pooled PostgreSQL URL |
| `DANDURI_BETA_TOKENS` | 생성 도구가 출력한 해시 JSON |

기본값은 외부 수집 비활성화와 Gemini 호출 분당 3회·하루 10회·월 100회다. 서버는 hosted 모드에서 PostgreSQL과 서로 다른 코드 해시 두 개가 없으면 시작하지 않는다. Neon 연결에는 TLS 인증서 검증을 사용한다. Render가 파일을 지우거나 다시 시작해도 Neon에 기록한 결과와 호출 횟수가 남도록 설계했다. 실패 시 SQLite로 대체하지 않는다.

배포가 성공하면 **공개 Gemini 키나 주소 전체가 포함된 화면이 아닌 Render HTTPS 호스트 이름만** 공유한다. 예를 들어 대시보드가 실제로 보여 준 `…onrender.com` 도메인이다.

## 3. Android 빌드와 두 폰 시험

빌드 머신에 `DANDURI_RENDER_HOST`를 실제 Render 호스트 이름으로 지정하고 APK를 다시 빌드한다. APK에는 호스트 이름만 들어간다. UI 개선판에서는 **인스타에서 담기 → 캡션·스크린샷으로 장소 찾기 → 분석 서버 설정 → 원격 베타 연결**에서 자기 코드를 한 번 입력한다. 코드는 Android Keystore로 암호화해 각 기기에 저장한다. 기존 단둘이 운영 계정은 각자 커플 공간에서 평소처럼 사용한다. HTTPS 리디렉션을 따르지 않으며 로컬 ADB 시험용 연결에는 베타 코드를 전송하지 않는다.

- 키 없는 요청과 취소한 코드가 거절되는지 확인한다. 각 코드로 HTTPS에 접근한 뒤 공개 시험 캡션과 개인정보를 가린 이미지를 Gemini로 실측한다.
- 둘 다 같은 공개 게시물을 공유해 링크 자동 요청, 장소 후보, 주소 확인과 코스 저장을 확인한다. 링크 원문 수집이 꺼져 있으면 같은 화면에서 캡션, 스크린샷, 직접 검색으로 이동한다.
- 서로 다른 모바일 데이터 또는 Wi-Fi에서 저녁 일정과 공동 장소를 추가하고 상대 폰에서 새로 열어 확인한다. 두 계정의 초대, 로그인 유지 및 충돌 처리 결과를 기록한다.
- 동일 입력을 반복해 캐시를 확인하고, 호스팅 서비스를 재시작한 뒤 같은 결과가 캐시로 나오고 호출 횟수도 남는지 확인한다. 분·일·월 한도에 닿을 때 API가 호출되지 않는지 검증한다. 정액 초과를 막기 위해 Gemini와 Neon이 Free인지 다시 확인한다.

Gemini 텍스트·시험 이미지·두 코드 인증은 `python -m backend.verify_remote_beta <실제 Render 호스트> qa-01 --phase before`로 검증한다. 터미널은 코드를 숨겨서 입력받는다. 실제 Render 재시작 후 같은 호스트와 시험 라벨로 `--phase after`를 실행해 응답이 캐시에서 오는지 확인한다. 브라우저 대시보드나 Neon SQL Editor에서 `SELECT count(*) FROM ai_attempts`를 두 단계 사이에 비교하면 재시작 전 사용량 보존도 확인할 수 있다.

Render Logs의 `analysis` 줄에서 `method=osm`은 OSM 검색, `method=gemini`는 Gemini 결과를 OSM과 매칭한 분석이다. `cached=True`와 `api_attempts=0`이 함께 표시되면 저장된 결과를 재사용한 것이다. `elapsed_ms`는 전체 처리 시간, `analysis quota`의 `minute`, `day`, `month`는 공유 한도에 기록된 호출 시도 수다. API 실패도 시도 수에 포함되며, 캡션·링크·인증 값은 로그에 남기지 않는다.

Gemini 3.5 Flash-Lite 텍스트와 이미지 분석은 결제가 연결되지 않은 Free 프로젝트의 제공량 안에서 예상 비용 0원이다. 실제 프로젝트 한도와 사용량은 AI Studio에서 확인한다. 단둘이의 분 3회·일 10회·월 100회 제한은 Google의 한도와 별도로 적용된다. [Gemini 가격](https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite) · [호출 한도](https://ai.google.dev/gemini-api/docs/rate-limits)
