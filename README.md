# 단둘이

인스타그램에서 발견한 장소를 저장하고 두 사람이 함께 데이트를 계획하는 모바일 앱이다.

커플 공간에는 두 사람이 각자의 계정으로 로그인한다. 카카오로 가입한 뒤 홈에서 상대에게 커플 초대 링크를 보내면 된다. 소셜 제공사 설정, 기존 테스트 계정 보호와 AI 권한 전환은 [소셜 온보딩](docs/SOCIAL_ONBOARDING.md)을 따른다. 분석은 Render Free, Neon Free, Gemini Free를 사용한다.

Android에서는 APK를 설치하고, iPhone에서는 Safari의 홈 화면 추가로 웹앱을 설치한다. [운영 웹앱](https://danduri-analysis-beta.onrender.com/together/) · [iPhone 설치와 단축어](docs/IPHONE.md) · [공식 서비스 벤치마킹](docs/UX_BENCHMARK.md)

인스타 링크 분석의 수집 범위, 서버 환경변수, 모의 검증과 승인된 링크 측정 도구는 [Apify 기반 가져오기](docs/APIFY_IMPORT.md)에 정리했다.

## 버전과 개발

| 범위 | 기준 |
| --- | --- |
| 현재 Render 웹앱 | `0.6.26-beta` |
| 안정적인 개발 기준 `main` | `0.6.28-beta` (`7c1cb98`) |
| 검증된 운영 배포 후보 | `0.6.29-beta` (`dbf2a61`), Android와 Render·iPhone 공통 화면 |
| 실사용 안정화 후보 | `0.7.0-rc.18`, 두 기기에서 운영 흐름을 검증한 뒤 0.7.0 확정 |
| D1 통합 검증 | 실제 서버의 모듈과 마이그레이션 `0004`–`0007`을 로컬 workerd에서 실행 |

수정 가능한 화면 소스는 [frontend/pocket](frontend/pocket)에서 관리한다. Android와 iPhone이 읽는 번들은 다음 명령으로 재생성한다.

```sh
npm ci --prefix backend/d1
node tools/build-pocket.mjs
npm test --prefix backend/d1
python -m pip install -r backend/requirements-ci.txt
python -m unittest discover -s backend -t .
```

자동 검증, 브랜치 승격, 웹 캐시, 호환성과 롤백은 [안정화 및 릴리스 절차](docs/STABILITY.md)에 있다. [변경 이력](CHANGELOG.md)과 [D1 테스트 안내](backend/d1/README.md)에서 변경 범위를 확인할 수 있다.

## 로컬 웹 미리보기

프로젝트 루트에서 Node.js로 정적 파일을 실행한다. 별도 패키지 설치는 필요 없다.

```powershell
node tools/preview.mjs
```

브라우저에서 [단둘이 미리보기](http://127.0.0.1:8000/together/)를 연다. APK에 들어가는 화면과 로컬 검색 데이터를 확인할 수 있다. Android 공유 메뉴와 WebView 브리지는 Android에서 검증한다. 미리보기 서버는 정적 파일만 제공하며 로그인·동기화 API를 대신하거나 요청을 운영 서버로 중계하지 않는다.

최신 화면, 공동 일정·추억, 격리 테스트와 운영 반영 순서는 [0.6.12 베타](docs/BETA_0612_QA.md)를 참고한다.

## Android 빌드

원격 UI 베타는 빌드 전에 `DANDURI_RENDER_HOST`에 기존 Render 호스트를 설정한다. 공동 일정과 분석 권한은 기존 커플 로그인에 연결한다. [원격 베타 설정](docs/REMOTE_BETA.md)

JDK 17, Android SDK Platform 36, Build-Tools 35.0.0이 필요하다. 예전 배포 스크립트는 Build-Tools 36.0.0을 사용한다. 프로젝트에 포함된 Gradle Wrapper가 Gradle 8.13을 사용한다. PowerShell에서 `ANDROID_HOME`을 SDK 위치로 지정하거나 `android/local.properties`에 `sdk.dir`을 설정한다.

```powershell
# 인계 작업 중 설치한 프로젝트 전용 SDK를 사용하는 경우
$env:ANDROID_HOME = (Resolve-Path .handoff/android-sdk).Path

.\android\gradlew.bat -p android :app:assembleDebug :app:bundleRelease
```

디버그 APK는 `android/app/build/outputs/apk/debug/`에, 서명 없는 배포 AAB는 `android/app/build/outputs/bundle/release/`에 생성된다. 디버그 APK에는 개발 환경의 디버그 키가 쓰인다. 기존 베타를 업데이트하려면 해당 베타를 서명한 원래 키가 필요하다. `tools/build-android.sh`는 원래 0.5.0 배포 절차를 보존한 스크립트다.

## 주변 데이트 코스

인스타 공유에 함께 전달된 글에서 장소 후보를 확인한다. 링크만 있다면 **캡션 붙여넣기**를 누르거나 서울 장소 검색에서 직접 장소를 고른다. 장소를 담은 직후 **주변 식당·카페로 코스 짜기**를 누르거나, 기존 장소 상세의 **주변 식당·카페 보기**를 연다. 식당과 카페를 선택해서 코스를 미리 보고 **우리 코스에 담기**로 저장한다. 저장한 코스에서 경로 지도와 기존 공유 링크를 열 수 있다.

추천은 APK에 들어 있는 서울 OpenStreetMap 검색 데이터와 직선거리 1.5km를 사용한다. 영업시간, 현재 운영 상태, 평점이나 실제 도보 경로는 방문 전에 따로 확인해야 한다. 공유한 글에 장소 단서가 없는 경우 현재 앱에서는 수동 검색으로 연결할 수 있다. 실기기 결과는 [검증 기록](docs/DEVICE_TEST.md)에 정리한다.

## Instagram 분석 개발 서버

Python 환경에서 루트의 다음 명령을 실행한다. 이 서버는 개발용 루프백에서만 시작한다.

```powershell
python -m pip install -r backend/requirements.txt
python -m unittest backend.test_analysis -v
python -m uvicorn backend.main:APP --host 127.0.0.1 --port 8765 --no-proxy-headers --no-access-log
```

기존 ADB 연결에서 `adb reverse tcp:8765 tcp:8765`를 설정하고 디버그 APK를 설치한다. 단둘이로 Instagram 링크를 공유하면 자동 분석을 시도하고, 링크에서 단서를 확보하지 못하면 캡션, 스크린샷, 직접 검색에서 이어진다. 키 없이도 캡션과 내장 서울 OSM 장소 매칭, 후보 선택, 기존 코스 저장을 시험할 수 있다. [수집 권한과 키 발급 안내](docs/INSTAGRAM_IMPORT.md)

외부 AI와 유료 수집은 초기 설정에서 꺼져 있다. [무료 AI 설정과 배포 비교](docs/FREE_OPERATION.md)에서 Gemini 무료 프로젝트, 자체 요청 한도와 Android 원격 연결에 필요한 조건을 확인한다.

PC 밖에서 두 휴대폰을 연결하는 절차는 [Render·Neon 원격 베타 안내](docs/REMOTE_BETA.md)를 따른다. 운영 커플 계정 DB와 분석 캐시·한도 DB는 별도로 유지한다.

## 복원 범위

- `android/`는 0.5.0 원본의 네이티브 앱, 공유 인텐트, WebView 브리지와 개인 기록 내보내기 코드다.
- `shared/`는 APK에 번들되는 화면, 장소와 코스 데이터다. 0.5.3 시험 APK와 일치하는 HTML·CSS·JS 및 SUIT 글꼴을 반영했다. WebView가 WOFF2를 바이너리 글꼴로 응답하도록 조정했다. 기존 네이티브 버전 번호와 앱 ID를 유지했다.
- `ios/`는 원본에 포함된 0.3 계열 Xcode 참고 프로젝트다.
- `.handoff/`에는 인계 문서, 과거 소스, APK, 화면 자료와 검증 기록을 로컬에 보관한다. 0.5.1 기록은 글꼴·레이아웃·중복 장소 처리 변경을, 0.5.2 기록은 인스타 초안 보존·Android 뒤로 가기·로그아웃 개선을 설명한다. 기록에만 있는 네이티브나 운영 서버 변경의 소스는 복원 범위에 포함되지 않는다.
- 인계본에 없던 Date Beta와 운영 웹 원본은 2026-12-02에 Sites 소스 저장소에서 복구했다. 위치와 검증 범위는 [서버 구조 문서](docs/BACKEND.md)에 있다. 운영 데이터는 별도로 가져오지 않았다.

다음 개발 범위는 인스타 링크 입력, 장소 및 주소 확인, 주변 식당·카페 추천, 이동을 고려한 일정 생성, 저장과 커플 공유다. 기존 개인 보관함·오프라인 검색·일기 동작을 기준으로 회귀를 확인한다.
