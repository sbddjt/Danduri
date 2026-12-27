# 푸시 운영 통합 준비

## 2026-12-04 실기기 결과

격리 QA의 D1 기록에서 갤럭시 계정이 보낸 제안과 iPhone 계정이 보낸 제안이 모두 수락됐음을 확인했다. 두 제안의 장소마다 서로 다른 두 자리의 공동 저장 기록이 있었고, 두 제안의 대기열은 비어 있었다. 수락으로 일정이 자동 생성되는 경로는 사용하지 않는다.

| 확인 항목 | 결과 |
| --- | --- |
| 갤럭시 계정 → iPhone 장소 제안 | 기존 홈 화면 앱과 분리된 QA 웹앱에서 잠금 화면 Web Push 수신을 사용자가 확인 |
| iPhone 수락 → 갤럭시 | 해당 수락의 FCM 알림을 실제 갤럭시에서 확인 |
| iPhone 계정 → 갤럭시 새 장소 제안 및 갤럭시 수락 | 격리 저장소에서 새 제안과 수락 및 두 사람의 공동 저장 확인 |
| 갤럭시 QA 프로세스 미실행 | FCM 수신과 해당 제안 상세로 이동 확인 |
| iPhone의 백그라운드·앱 미실행을 분리한 개별 수신 및 갤럭시 수락 푸시의 아이폰 화면 표시 | 증빙 미확인. 두 기기 출시 검증에서 각각 재현 |

제공된 개인 잠금 화면 캡처를 저장소에 복사하지 않았다. 운영 앱·데이터에는 변경을 가하지 않았다.

## PC가 필요 없는 구성

- 기존 운영 iPhone 웹앱의 HTTPS 오리진과 서비스 워커 경로를 유지한다. Android와 iPhone은 기존 Render 공동 API를 사용한다. Render는 영구 운영 인증으로 Firebase HTTP v1과 Web Push에 전송한다. PC 로컬 QA 서버, Quick Tunnel, 시험 계정 및 QA VAPID는 이 경로에 들어가지 않는다.
- 기존 운영 Sites Worker와 D1에 현재 제안 핸들러와 `0008_push.sql`을 반영한다. 기존 행은 이동하지 않는다. 제안을 저장할 때 해당 기기의 발송 대기열을 만들고, 커플이 끊기면 관련 기기 구독을 정리한다.
- 상시 실행되는 Cloudflare Cron Worker는 5분마다 대기 중인 알림을 확인한다. 실패 후 재시도할 항목이 있을 때만 HTTPS Render를 호출한다. Render는 기존 Free를 유지한다. 유휴 뒤 첫 요청은 재시작을 기다릴 수 있으며, 발송 실패 시 앱 내 알림과 공동 저장으로도 확인할 수 있다. [Render Free](https://render.com/docs/free#spinning-down-on-idle) · [Cloudflare Workers 한도](https://developers.cloudflare.com/workers/platform/limits/) · [D1 무료 한도](https://developers.cloudflare.com/d1/reference/faq/)
- 제안·수락이 사용 중인 공통 구조는 기기 구독, 대기열, 만료, 재시도, 기기별 중복 방지, 상태 조회다. 일정 알림·기념일·마음 보내기는 각각 수신자 권한, 이벤트 키, 만료와 상세 화면 경로를 정한 뒤 같은 구조를 사용한다.

## 운영 준비 순서

1. 마지막 운영 배포에서 사용한 커밋, 설치 패키지와 버전, 기존 APK 서명, 현재 D1 마이그레이션, Sites 및 Render 롤백 후보를 기록한다. 기존 카카오 설정, D1 바인딩, Render 오리진과 세션 쿠키 이름을 유지한다. 실제 데이터의 저장함·일정·프로필 사진·추억이 기존 경로에서 읽히는지만 출시 중 확인한다.
2. 운영 갤럭시의 실제 설치 ID `kr.ohucollect.day.beta`를 운영 Firebase 프로젝트의 Android 앱으로 등록한다. 앱 스토어용 `kr.ohucollect.day`가 별도 대상일 때는 Firebase에도 별도로 등록한다. `kr.ohucollect.day.pushqa` 설정을 재사용하지 않는다. Android 클라이언트 JSON과 FCM HTTP v1 서비스 계정은 같은 운영 Firebase 프로젝트를 사용해야 한다. [Firebase Android 앱 등록](https://firebase.google.com/docs/android/setup) · [FCM 인증](https://firebase.google.com/docs/cloud-messaging/send/v1-api)
3. 운영 VAPID 키 쌍과 서버 간 호출 비밀을 운영용으로 발급해 지정 서비스의 Secrets에 넣는다. 시험 환경에서 자동으로 복사하지 않는다. 기존 iPhone 홈 화면 앱에서 새 웹 버전이 열린 뒤 **프로필 → 알림 설정 → 이 기기에서 알림 켜기**로 운영 구독을 등록한다. QA 주소의 구독은 운영 주소에 이전되지 않는다. iPhone은 iOS 16.4 이상 홈 화면 앱이 필요하다. [WebKit 홈 화면 Web Push](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)
4. 기존 활동 기록 보존 검증을 거친 뒤 Sites의 D1 마이그레이션과 핸들러, Render와 웹 셸을 배포 후보로 준비한다. 호스팅 환경에서는 `DANDURI_PUSH_ENABLED=1`이 설정되기 전까지 백그라운드 푸시가 비활성화된다. 기존 앱 내 제안·알림은 별개로 시험한다. 재시도 Worker는 운영 D1과 기존 Render 호스트에 바인딩한다.
5. `codex/profile-settings`의 알림 설정은 `pushPreferences`, `danduriPushStatus()`, `danduri:push-status`를 재사용한다. 장소 제안과 수락의 수신 항목은 `0009_profile_settings.sql` 적용 후 관리할 수 있다. D1 배달 검증과 로컬 화면 검증을 마쳤으며 운영 후보 APK 및 홈 화면 앱으로 권한 상태, 다중 기기 설정 적용과 실제 푸시를 확인한다.
6. 두 기기의 운영 후보에서 새 제안과 수락, 알림 클릭, iPhone 백그라운드와 미실행 상태, 구독 끄기와 재등록을 시험한다. QA와 다른 실제 오리진·앱 ID에서 검증 범위를 기록한다. Android는 기존 ID와 서명으로 덮어쓰고 최초 설치 시간과 로그인·기존 기록을 확인한다.

## 롤백

먼저 `DANDURI_PUSH_ENABLED=0`으로 백그라운드 발송을 끄고 Cron을 중지한다. 이전 웹 셸이나 Render를 복원해야 할 때는 기존 세션·커플·기록을 그대로 두고, D1에는 연결 해제된 커플의 제안이 노출되지 않는 필터를 유지한다. 푸시 테이블과 제안·공동 저장을 삭제하지 않는다. 이미 설치한 Android 버전보다 이전 APK를 강제로 설치하는 대신 필요하면 이전 화면 코드의 더 높은 버전을 같은 키로 서명해 덮어쓴다. 격리 환경에서 롤백 후보로 실제 확인한 뒤 운영 적용한다.

운영 Firebase 앱 등록, 운영 Secrets 입력, 프로필 개편 병합, 운영 후보의 실기기 및 롤백 검증은 아직 남아 있다. 유료 기능을 도입하거나 운영에 배포하지 않았다.
