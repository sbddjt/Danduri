# 실기기 푸시 시험

## 현재 준비 상태

- 브랜치는 `codex/push-device-qa`다. 프로필 레이아웃은 편집하지 않았다. 알림 설정 화면은 현재 OS 권한과 서버 구독을 따로 표시한다. 프로필에서도 `window.danduriPushStatus()`를 읽고 `danduri:push-status` 이벤트를 구독할 수 있다. 이벤트에는 키와 구독 주소가 없다.
- [임시 HTTPS 시험 웹앱](https://receive-folks-nov-huntington.trycloudflare.com/together/)은 이 PC의 루프백 QA 서버와 별도 로컬 D1에 연결된다. 터널과 PC가 켜져 있는 동안만 열린다. Android QA 패키지는 `kr.ohucollect.day.pushqa`이며 기존 설치본의 ID와 다르다. HTTPS 로그인, 두 시험 계정 연결, VAPID 공개 설정 확인은 완료했다.
- 실제 Firebase 설정으로 빌드한 **단둘이 QA**를 갤럭시에 설치했다. 실기기 FCM 등록, 백그라운드·프로세스 미실행 수신과 제안 상세 이동을 확인했다. iPhone의 실제 Web Push 구독과 잠금 화면 수신, 제안 수락 및 갤럭시의 수락 푸시도 확인했다.
- Cloudflare CLI는 로그아웃 상태였다. 지금 시험은 계정 없는 Quick Tunnel을 사용하고, VAPID 개인키는 Windows DPAPI로 보호한다. Cloudflare Secrets에 올리거나 운영 Render·D1을 변경하지 않았다.

## Firebase 콘솔에서 한 번만 할 일

1. [Firebase 콘솔](https://console.firebase.google.com/)에서 새 시험 프로젝트를 만들고 **Spark**를 유지한다. Analytics는 꺼도 된다. 유료 Blaze, 결제 수단, Firestore와 Storage는 이 시험에 필요 없다.
2. **프로젝트 개요 → 앱 추가 → Android**에서 패키지 이름에 `kr.ohucollect.day.pushqa`를 정확히 입력하고 등록한다. 설정 파일 `google-services.json`을 내려받아 탐색기의 주소창에 `%LOCALAPPDATA%\DanduriPushQA`를 입력하고 그 폴더에 저장한다.
3. **프로젝트 설정 → 클라우드 메시징**에서 **Firebase Cloud Messaging API (V1)**가 사용 설정돼 있는지 확인한다. 필요하면 같은 시험 프로젝트의 [Google Cloud API 라이브러리](https://console.cloud.google.com/apis/library/fcm.googleapis.com)에서 사용 설정한다.
4. **Google Cloud 콘솔 → IAM 및 관리자 → 서비스 계정 → 서비스 계정 만들기**에서 시험 전송용 계정을 만든다. 역할은 **Firebase Cloud Messaging API Admin** `roles/firebasecloudmessaging.admin`만 지정한다. 해당 계정의 **키 → 키 추가 → 새 키 만들기 → JSON**에서 받은 파일을 같은 로컬 폴더에 `firebase-service-account.json`으로 저장한다. 두 파일이 같은 Firebase 프로젝트에 속해야 한다. [Android 앱 등록](https://firebase.google.com/docs/android/setup) · [FCM 전송 역할](https://docs.cloud.google.com/iam/docs/roles-permissions/firebasecloudmessaging)
5. 저장이 끝났다고만 알려 준다. 서비스 계정 파일과 키는 채팅, GitHub, APK에 넣지 않는다. 조직 정책에서 키 생성을 막으면 관리 정책을 유지한 채 알려 준다.

## 두 폰에서 확인할 순서

1. 갤럭시에서는 **단둘이 QA**를 사용하고, iPhone에서는 Safari로 [시험 웹앱](https://receive-folks-nov-huntington.trycloudflare.com/together/)을 열어 **공유 → 홈 화면에 추가**로 만든 아이콘을 사용한다. 운영 홈 화면 아이콘으로 시험하지 않는다.
2. 시험 계정 이름은 각각 `qaandroid`, `qaiphone`이다. 비밀번호는 PC에서 `pwsh -File tools/show-push-qa-login.ps1 -Device android` 또는 `-Device iphone`으로 로컬 창에서 확인한다. 두 계정은 이미 시험 커플로 연결돼 있다.
3. 각 QA 앱에서 **알림 아이콘 → 백그라운드 알림 설정 → 이 기기에서 알림 켜기**를 누른다. 권한이 허용되고 **알림 구독 · 연결됨**까지 보여야 한다. 시험 APK에 FCM 파일이 반영되기 전에는 Android 수신을 시험할 수 없다.
4. 각 칸마다 이전과 다른 장소를 골라 한 번 제안한다. 수신 기기에서 잠금 또는 해당 상태를 유지한 채 알림이 한 번 도착하는지 확인하고, 잠금을 풀고 알림을 눌러 해당 제안이 열리는지 확인한다. 수락 뒤 반대쪽에 수락 알림도 오는지 기록한다.

| 수신 상태 | Android → iPhone | iPhone → Android |
| --- | --- | --- |
| 화면 잠금 | iPhone 잠금 화면에서 제안 푸시 확인 | iPhone 수락 후 화면이 꺼진 갤럭시에 수락 푸시 도착 |
| 다른 앱을 보고 있는 백그라운드 | 미검증 | iPhone QA 계정의 HTTPS 제안으로 갤럭시 백그라운드 수신 확인 |
| 홈으로 나간 뒤 앱이 실행 중이지 않은 상태 | 미검증 | iPhone QA 계정의 HTTPS 제안으로 갤럭시의 프로세스 미실행 수신과 상세 이동 확인 |

Android 설정의 **강제 종료**는 이 표의 미실행 조건과 다르다. 강제 종료 동안은 푸시를 보장할 수 없다. 이미 응답한 알림은 눌렀을 때 현재 상태가 표시돼야 하고, 로그아웃하거나 연결을 해제한 뒤에는 새 알림이 오지 않아야 한다.

## 로컬 운영과 Cloudflare Secrets

- `tools/build-push-qa-apk.ps1 -TrialHost receive-folks-nov-huntington.trycloudflare.com`으로 실수신용 APK를 빌드한다. 기존 QA 패키지 서명과 일치하는 경우에만 업데이트한다.
- 로컬 시험 웹 서버를 다시 시작할 때 `tools/start-push-qa.ps1 -TunnelHost … -FirebaseServerJson …`에 로컬 서비스 계정 파일 경로를 전달한다. DB는 `.handoff/push-qa`에 유지된다. 터널 주소가 바뀌면 iPhone 홈 화면 앱과 Android 시험 호스트가 달라진다.
- 사용자 소유 Cloudflare 계정으로 장기 시험을 진행한다면 먼저 `wrangler login`으로 로그인하고 **별도 시험 D1**을 만든 뒤 `backend/d1/wrangler.push-staging.example.toml` 사본을 사용한다. `tools/set-push-qa-worker-secrets.ps1 -WranglerConfig <시험 설정 경로>`는 시험 Worker 이름과 DB 이름을 확인한 뒤 DPAPI 값을 Wrangler 표준입력으로 전달한다. 원격 시험 Render에는 공개 VAPID 키와 연락처, 브리지 서명 키를 설정하고 `DANDURI_VAPID_CLOUDFLARE_QA=1`을 지정한다. 이 모드는 서명된 서버 간 요청에서만 시험 Worker의 비밀을 읽고, 운영 Worker에는 이 읽기 경로가 연결되지 않는다.
- 운영 DB, Render 운영 서비스와 운영 설치본은 배포·업데이트하지 않는다. 이 작업에는 유료 서비스나 요금제 변경이 없다.
