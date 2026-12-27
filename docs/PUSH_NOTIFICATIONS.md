# 백그라운드 알림 설정과 출시 검증

2026-12-04 기준 제안 생성과 수락만 기기 알림을 만든다. 사용자가 커플을 연결한 뒤 홈 또는 알림 목록에서 알림을 켠다. iPhone의 설치 안내는 홈 화면으로 설치하지 않은 상태에서만 보인다. 받은 푸시에는 장소 이름, 메모와 로그인 정보가 들어가지 않는다. 알림을 열면 앱이 현재 세션과 커플을 확인한 뒤 최신 제안 상태를 표시한다.

## 검증 환경

1. 운영과 분리된 빈 D1을 만든다. `backend/d1/wrangler.push-staging.example.toml`을 로컬 설정으로 복사하고 새 DB의 이름과 ID를 넣는다. 빈 DB에 `backend/d1/drizzle/0004`부터 `0008`까지 숫자 순서로 적용한다. 배포에 이미 들어 있는 마이그레이션은 재적용하지 않는다.
2. 시험 Worker에 `DANDURI_SOCIAL_SECRET`과 `STAGING_SEED_SECRET`을 각각 서로 다른 32바이트 난수의 64자리 16진수로 등록한다. 시험 Worker의 `POST /api/duo`에 시드 시크릿을 Bearer 헤더로 보내 가상 계정 두 개를 만든다. JSON에는 `action: "signup"`, `nickname`, 영문·숫자 4~32자의 `username`, 15~128자의 `password`를 넣는다. 실제 계정은 사용하지 않고 시드 완료 후 `STAGING_SEED_SECRET`을 해제한다.
3. 시험 Render 서비스의 `DANDURI_COUPLE_ORIGIN`을 이 Worker의 HTTPS 오리진으로 지정하고 동일한 시험용 `DANDURI_SOCIAL_SECRET`을 설정한다. 기존 [Render 빌드 구성](../render.yaml)을 사용한다. 시험 서비스에는 운영 DB 접속 문자열이나 실제 OAuth 비밀을 넣지 않는다. 두 기기는 시험 계정으로 비밀번호 로그인한 후 기존 초대로 서로 연결한다.
4. iPhone Safari에서 **시험 Render 서비스의 `/together/`**를 열고 홈 화면에 추가한다. Android에는 아래의 별도 앱 ID로 빌드한 APK만 설치하고 같은 시험 Render 호스트를 사용한다.

## Android FCM

Firebase 프로젝트에 시험 앱 **`kr.ohucollect.day.pushqa`**를 등록하고 그 앱의 `google-services.json`을 Git 밖에 저장한다. 운영 설치본을 빌드할 때는 실제 앱 ID에 맞는 클라이언트 항목을 사용한다. Android에 넣는 클라이언트 JSON과 서버 서비스 계정 JSON은 서로 다른 파일이다. [Android FCM 설정](https://firebase.google.com/docs/cloud-messaging/android/get-started)

시험 Render에 Cloud Messaging HTTP v1 API 전송 권한을 가진 서비스 계정 JSON을 `DANDURI_FCM_SERVICE_ACCOUNT_JSON`으로 등록한다. **서비스 계정 JSON을 APK·Git·채팅에 넣지 않는다.** 서버는 이 키로 단기 OAuth 액세스 토큰을 받아 FCM에 전송한다. [FCM HTTP v1 인증](https://firebase.google.com/docs/cloud-messaging/send/v1-api)

```powershell
$env:DANDURI_ANDROID_PUSH_QA = '1'
$env:DANDURI_RENDER_HOST = '시험-호스트.onrender.com'
$env:DANDURI_FIREBASE_CLIENT_JSON = 'C:/키를-보관한-별도-폴더/google-services.json'
$env:ANDROID_HOME = (Resolve-Path .handoff/android-sdk).Path
.\android\gradlew.bat -p android :app:assembleDebug
```

APK는 `android/app/build/outputs/apk/debug/app-debug.apk`에 생성된다. 시험 패키지는 기존 `kr.ohucollect.day.beta`와 별개다. Google Play 서비스가 있는 기기를 사용하고 Android 13 이상에서는 단둘이 알림 권한을 허용한다. Android 설정의 **강제 종료** 상태는 일반적인 앱 닫기와 다르며, 앱을 다시 열기 전에는 수신을 보장할 수 없다. 토큰 변경은 다음 앱 활성화 시 다시 확인한다.

## iPhone Web Push

iOS 16.4 이상에서 HTTPS 홈 화면 앱을 사용한다. 시험 Render의 비밀 설정에 동일한 P-256 VAPID 키 쌍을 넣는다.

| 환경 변수 | 형식 |
| --- | --- |
| `DANDURI_VAPID_PUBLIC_KEY` | 공개키의 압축되지 않은 X9.62 점 65바이트를 패딩 없는 Base64URL로 인코딩한 87자 |
| `DANDURI_VAPID_PRIVATE_KEY` | 개인 스칼라 32바이트를 패딩 없는 Base64URL로 인코딩한 43자 |
| `DANDURI_VAPID_SUBJECT` | 운영 연락처 `mailto:주소` 또는 관리 HTTPS URL |

키 쌍은 로컬 보안 환경에서 생성하고 개인키는 서버에만 보관한다. `cryptography`의 `ec.generate_private_key(ec.SECP256R1())`로 생성한 키에서 `public_bytes(Encoding.X962, PublicFormat.UncompressedPoint)`와 `private_numbers().private_value.to_bytes(32, "big")`를 각각 인코딩할 수 있다. VAPID 키를 교체하면 해당 키로 이전에 구독한 기기에서 알림을 다시 등록해야 한다. [홈 화면 Web Push](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)

## 재시도와 운영 순서

- D1 `0008_push.sql`은 설정, 기기·세션 구독, 전송 대기열, 제안 이벤트 및 연결 해제 트리거만 추가한다. 기존 장소·일정·세션에는 내용을 덮어쓰지 않는다. 수락과 저장은 전송이 실패해도 완료되고, 수신 기기마다 중복 키와 만료 시간을 적용한다. 마감된 제안의 대기 중 새 알림은 발송 전에 걸러진다.
- 연결 해제, 세션 삭제, 계정의 전체 기기 알림 끄기를 구독에 반영한다. 로그아웃한 기기는 재로그인 후 해당 기기에서 알림을 다시 켠다. OS 권한 철회와 Android 토큰 갱신은 앱을 다시 열 때 확인한다. 만료 구독은 공급자 응답으로 정리한다. 공급자가 수락한 직후 확인 응답이 유실되면 같은 알림이 다시 도착할 수 있어, 앱과 서비스 워커에서도 같은 키를 확인한다.
- Render는 저장 직후 발송을 시도한다. 재시도용 [Cloudflare Worker](../backend/push-cron/wrangler.toml)는 5분마다 같은 D1에서 기한이 남은 대기 행을 확인하며, 대기 데이터가 있을 때만 Render의 `/v1/push/drain`을 호출한다. Wrangler 설정을 복사해 대상 DB ID를 넣고 Worker의 `PUSH_DRAIN_URL`, `PUSH_DRAIN_SECRET`을 등록한다. Render의 `DANDURI_PUSH_DRAIN_SECRET`은 동일한 별도 64자리 16진수로 지정한다.
- 출시 순서는 **D1 마이그레이션 → D1 핸들러 → 시험 Render 및 두 기기 검증 → 운영 Render·웹 셸 → Android 배포**다. Sites의 D1 핸들러 사본에 새 `push.ts`와 기존 제안에 필요한 공원 JSON을 포함한다. 수신 문제가 있으면 먼저 재시도 Worker를 끄고 Render에서 공급자 설정을 제거한다. D1의 제안 보관 필터 및 기존 데이터는 보존하고, 푸시 테이블을 삭제하지 않는다.
- FCM, Web Push 및 기존 무료 Workers·D1 범위에서 동작하도록 구성했다. 사용량 한도를 초과하면 무료 플랜에서 요청이 제한될 수 있다. 유료 플랜은 추가하지 않았다. [FCM 요금](https://firebase.google.com/products/cloud-messaging) · [Cloudflare D1 무료 한도](https://developers.cloudflare.com/changelog/post/2026-09-01-d1-free-tier-limit-enforcement/)

## 실기기 검증 체크

둘 다 가상 계정으로 로그인하고 한 기기가 앱을 닫은 상태에서 다른 기기가 제안한다. 알림이 한 번 뜨고 누르면 해당 제안이 열리며, 수락하면 반대쪽에도 알림이 오는지 확인한다. 권한 거부, 여러 기기 동시 등록, 사용자 전체 알림 끄기, 로그아웃·재로그인, 연결 해제, 이미 응답한 알림 누르기를 각각 확인한다. 마지막으로 발송 실패를 시험 환경에서 재현해 기존 제안과 공동 저장이 유지되는지 확인한다. **운영 배포와 실제 종료 상태 수신 검증은 아직 수행하지 않았다.**
