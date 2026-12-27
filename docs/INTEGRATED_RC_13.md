# 단둘이 0.7.0-rc.13 통합 후보

## 설치 및 범위

2026-12-04 갤럭시의 기존 단둘이를 rc.12에서 rc.13으로 업데이트했다. 같은 `kr.ohucollect.day.beta` 패키지와 서명을 비교한 뒤 덮어썼으며, 최초 설치 시각이 유지됐다. 이 APK는 기존 Render API 주소를 사용한다. 시험용 Firebase를 운영 패키지에 연결하지 않았다. 새 D1/API 배포와 운영 푸시 활성화는 승인 전 보류했다.

`main`은 현재 기능 브랜치의 조상이다. 기존 운영 기반 위에서 장소 제안, 푸시, 프로필·기념일·홈 설정이 하나의 공유 UI와 서버 후보에서 함께 실행된다. 작업 브랜치의 통합 후보이며 운영 브랜치에는 병합하지 않았다.

## 기능과 실행 화면

아래는 실제 앱 코드를 가상 계정으로 실행한 화면이다. 운영 사용자 사진과 기록이 없는 로컬 경로에 보관한다.

| 화면 | 기능과 스크린샷 |
| --- | --- |
| 홈 | [커플 사진·함께한 시간·일정](../.handoff/ux/integrated-candidate/05-home.png), [받은 장소 제안](../.handoff/ux/integrated-candidate/place-proposal-incoming.png), [수락 및 일정 잡기](../.handoff/ux/integrated-candidate/place-proposal-accepted.png) |
| 둘러보기 | [장소·행사](../.handoff/ux/integrated-candidate/06-events.png), [행사 상세](../.handoff/ux/integrated-candidate/16-event-detail.png), [영화 상세](../.handoff/ux/integrated-candidate/18-movie-detail.png), [주변 장소](../.handoff/ux/integrated-candidate/30-nearby.png), [장소 상세](../.handoff/ux/integrated-candidate/26-discovered-place.png) |
| 저장 | [개인·공동 저장 진입](../.handoff/ux/integrated-candidate/07-saved.png), [공동 저장](../.handoff/ux/integrated-candidate/20-shared-saved.png), [둘 다 가고 싶은 곳](../.handoff/ux/integrated-candidate/24-mutual-places.png), [인스타 가져오기](../.handoff/ux/integrated-candidate/11-import.png), [지도 링크 가져오기](../.handoff/ux/integrated-candidate/31-map-link-import.png) |
| 데이트 | [데이트 탭](../.handoff/ux/integrated-candidate/08-dates.png), [일정 상세](../.handoff/ux/integrated-candidate/29-date-day.png), [지도에서 장소 고르기](../.handoff/ux/integrated-candidate/23-date-place-map.png), [예상 비용](../.handoff/ux/integrated-candidate/28-date-budget.png), [추억 사진](../.handoff/ux/integrated-candidate/week-partner-memory.png) |
| 프로필 | [메인](../.handoff/ux/profile-settings/01-profile.png), [편집](../.handoff/ux/profile-settings/02-edit.png), [커플 관리](../.handoff/ux/profile-settings/03-couple.png), [기념일](../.handoff/ux/profile-settings/05-anniversaries.png), [홈 미리보기](../.handoff/ux/profile-settings/04-home-settings.png), [알림 설정](../.handoff/ux/profile-settings/06-notifications.png) |
| 계정과 기기 | [카카오 로그인 진입](../.handoff/ux/integrated-candidate/02-login.png), [커플 초대](../.handoff/ux/integrated-candidate/04-invite.png), [오프라인 검색](../.handoff/ux/integrated-candidate/13-offline.png) |

홈 꾸미기의 커플 헤더·사진·함께한 시간·기념일·일정은 실제 홈과 같은 렌더링 함수를 쓴다. 미리보기에서 일정이나 프로필 버튼을 눌러 편집 화면을 벗어나는 동작은 차단한다. 설정과 우리의 공간에 반복되던 테마 진입은 홈 꾸미기에 모았다. 공통 하단 탭, 아이콘과 버튼, 바텀 시트를 재사용한다. Chromium 320×568·390×844·844×390과 iPhone 13 WebKit에서 기본 동선을 검증했다.

## 성능

표의 브라우저 값은 동일한 PC의 로컬 fixture에서 한 번씩 측정한 관측값이며 통신망, 실제 카카오 로그인, Render 절전 해제와 운영 D1 지연은 포함하지 않는다.

| 동작 | 모바일 Chromium | iPhone형 WebKit |
| --- | ---: | ---: |
| 이동 시작부터 커플 홈 표시 | 115ms | 74ms |
| 둘러보기 전환 및 제목 렌더 | 264ms | 45ms |
| 검색 버튼부터 장소 결과 표시 | 96ms | 163ms |
| 프로필에서 수동 동기화 완료 | 41ms | 58ms |

갤럭시 첫 업데이트 직후 Android 액티비티 콜드 시작에서 `am start -W`는 419ms를 기록했다. 이는 UI와 서버 데이터가 모두 준비되기까지의 시간과 다른 Android 지표다. Render Free는 유휴 후 다시 시작하는 데 약 1분이 걸릴 수 있다. 운영 체감 지연을 확인하려면 두 기기에서 유휴 직후와 연속 실행의 첫 화면, 로그인 세션 및 동기화 완료 시간을 따로 측정해야 한다. [Render Free](https://render.com/docs/free)

## 추억 지도

지난 데이트 전체에 사진이나 방문 장소를 핀으로 표시하는 전용 추억 지도는 없다. 사진과 글은 **홈 → 우리의 추억 → 전체 보기**, 또는 **데이트 → 우리 캘린더 → 지난 일정 → 추억 보기**에서 확인한다. 지도 기능은 **저장 → 함께 갈 곳 → 지도 보기**의 공동 저장 지도와 일정 편집 화면의 장소 결과 지도에 있다.

## 예약 알림과 사진 백업

- 예약 알림은 기존 구독·큐·만료·재시도·상세 이동을 재사용할 수 있다. D1에 발송 예정 시각과 일정 버전을 저장하고, 한국 날짜를 UTC로 계산해 5분 Cron에서 도래 항목만 고른다. 예정 시각·사용자·일정 버전으로 중복을 막고 수정·삭제·연결 해제·권한 변경을 발송 직전에 다시 확인한다. 현재 큐는 제안 상태를 직접 참조하므로 예약 이벤트용 검증을 추가해야 한다. 5분 간격과 Render 절전 해제 때문에 정확한 분 단위 도착 보장은 어렵다. [Cloudflare Workers 제한](https://developers.cloudflare.com/workers/platform/limits/) · [FCM 요금](https://firebase.google.com/pricing)
- 개인 기기 백업은 이미 로컬 일기 사진을 포함할 수 있다. 서버의 공동 JSON 내보내기는 메타데이터 중심이다. 공동 사진까지 포함할 때는 사용자 요청 시 승인된 기록과 사진만 내려받아 파일별 체크섬·크기·형식과 기록 ID를 기록하는 암호화 ZIP을 기기에서 생성하는 방식이 적합하다. 암호는 백업 파일과 따로 보관하고, 복원은 같은 커플 권한을 확인한 뒤 중복 없는 병합으로 처리한다. 서버에 백업 사본을 장기 저장하는 기능이나 기존 원본 사진보다 큰 파일은 이 후보에서 다루지 않는다.

## 운영 구성과 승인 체크

- 추가 월 비용은 이번 변경에서 발생하지 않았다. 서비스 계정 전체 청구 내역은 확인하지 않았다. Workers 및 D1 Free 한도 안에서는 두 사람 규모를 운영할 수 있고, 한도 초과 시 D1 Free는 작업을 거절할 수 있다. FCM은 무료다. 기존 호스팅을 유지하면서 Workers Cron으로 재시도를 처리하고, Render가 불필요하게 깨어나지 않도록 만기 항목이 있을 때만 호출하는 구성이 적합하다. [Cloudflare Workers 한도](https://developers.cloudflare.com/workers/platform/limits/) · [D1 무료 한도 집행](https://developers.cloudflare.com/changelog/post/2026-09-01-d1-free-tier-limit-enforcement/)
- 이후 자주 깨워야 하는 푸시 작업만 Workers로 옮기면 Render 절전 지연을 피할 수 있다. Worker 무료 CPU 시간 안에 FCM 토큰 요청과 Web Push 암호화·발송을 처리하는지 별도 부하 검증이 필요하다. 설치 주소, 카카오 콜백, 세션, 기존 장소 인덱스와 데이터 이전이 필요한 전체 호스팅·DB 교체는 이번 후보에 포함하지 않았다.
- 운영 HTTPS 웹앱, Render API, Cloudflare D1과 Cron을 사용하면 사용자 PC가 발송 경로에 필요 없다. 이전 QA 터널에서는 두 기기 통신을 확인했으나 이번 후보의 운영 자격 증명 및 PC 종료 시험은 아직 진행하지 않았다.
- 운영 D1 스냅샷과 이전 Worker·Render·웹 셸 리비전을 기록하고 0008·0009를 격리 D1에서 시험한다. 릴리스 실패 시 서비스 리비전을 되돌리고 추가 테이블은 보존한다. 운영 데이터 복제본을 사용한 롤백 리허설과 기존 카카오 세션 확인이 남았다. Android 이전 APK가 버전 검사에 걸리면 삭제 대신 이전 코드에 더 높은 버전 코드를 부여하고 기존 서명으로 다시 빌드한다.
- iPhone은 기존 HTTPS 주소의 홈 화면 설치형 앱에서 Web Push를 등록해야 한다. Android는 운영 앱 ID에 맞는 Firebase 설정이 필요하다. 두 실제 기기에서 사진 교환, 설정 분리, 종류별 푸시 켜기·끄기, 화면 잠금·앱 미실행 수신과 알림 클릭을 확인한 뒤 사용자 승인 시 운영에 반영한다.
