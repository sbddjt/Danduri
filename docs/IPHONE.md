# 단둘이 iPhone 웹앱

## 기술 선택

| 방식 | 판단 |
| --- | --- |
| 웹앱만 사용 | 홈 화면에 설치할 수 있고 무료지만 Android 앱의 기존 시스템 공유와 로컬 저장을 이전해야 한다. |
| Android APK와 iPhone 웹앱 병행 | 기존 Android 공유를 유지하고 `shared/together` 화면을 재사용한다. 기존 Render HTTPS 호스트에 올리므로 Apple 개발자 계정이 필요 없다. [Apple 홈 화면 설치](https://support.apple.com/guide/iphone/iphea86e5236/ios) |
| Capacitor | 현재 웹 코드를 재사용하고 네이티브 확장을 붙일 수 있지만 iOS 빌드에 macOS·Xcode와 배포용 서명이 필요하다. [Capacitor iOS](https://capacitorjs.com/docs/ios) |
| Flutter·React Native | 네이티브 동작을 제어할 수 있지만 UI를 다시 구현해야 하며 iOS 빌드·서명 절차가 남는다. [Flutter iOS](https://docs.flutter.dev/deployment/ios) · [React Native 환경](https://reactnative.dev/docs/set-up-your-environment) |
| iOS 네이티브 | 네이티브 Share Extension을 추가할 수 있다. 무료 Personal Team 기기 프로비저닝은 7일 후 만료되어 반복 설치가 필요하다. [Apple 개발자 계정](https://developer.apple.com/help/account/basics/about-your-developer-account/) · [Apple 앱 확장](https://developer.apple.com/documentation/technologyoverviews/app-extensions) |

## 홈 화면에 설치

1. iPhone의 Safari에서 배포 후 `https://danduri-analysis-beta.onrender.com/together/`를 연다.
2. Safari 공유 메뉴에서 **홈 화면에 추가**를 선택한다. **웹 앱으로 열기**가 보이면 켜고 추가한다.
3. 홈 화면의 단둘이를 열고 본인 카카오 계정으로 로그인한다. 기존 아이디 로그인도 사용할 수 있다. 이미 연결된 커플은 **저장**과 **데이트**에서 바로 공동 데이터를 본다.
4. 통합 서버에 해당 커플 공간이 설정되면 같은 로그인으로 행사와 AI 분석을 사용할 수 있다. 신규 계정 등록과 기존 대체 로그인은 기존 계정 페이지로 연결한다.

## 커플 초대가 카톡에서 열리는 경우

카톡의 웹 화면이 홈 화면 단둘이의 로그인 세션을 읽지 못하면, 초대 코드를 복사한 뒤 홈 화면의 **단둘이 → 프로필 → 커플 연결**에 붙여넣고 **초대 확인 → 연결하기**를 누른다. 0.6.13-beta의 **링크와 코드 보내기**는 링크와 48자리 코드를 같은 메시지에 담는다. **초대 코드만 복사**로 코드를 따로 보낼 수도 있다. 이전 운영 웹앱에서는 48자리 코드만 입력하고, 새 웹 화면이 올라간 뒤에는 받은 메시지 전체를 넣을 수 있다. 계정 연결은 두 사람이 사용하는 같은 커플 공간에서만 허용된다.

## Instagram에서 가져오기

기본 경로는 Instagram에서 **링크 복사 → 단둘이 → 인스타에서 장소 가져오기 → 복사한 링크 붙여넣기**다. Safari가 자동 붙여넣기를 제한하면 링크 칸을 길게 눌러 붙여넣는다. 캡션과 스크린샷은 가져오기 화면에서 추가할 수 있다.

단축어를 직접 만들어 한 번 설정할 수도 있다.

1. **단축어** 앱에서 `단둘이에 담기`를 만들고 세부 정보에서 **공유 시트에 표시**를 켠다. 입력은 **URL 및 텍스트**를 선택한다.
2. **URL 인코딩** 동작에 **단축어 입력**을 지정한다. **텍스트** 동작에서 `https://danduri-analysis-beta.onrender.com/together/#incoming=` 바로 뒤에 **URL 인코딩 결과** 변수를 같은 줄로 넣는다.
3. **URL 열기** 동작에 앞의 **텍스트** 결과를 지정하고 저장한다. 이후 Instagram에서 시스템 공유 시트를 열고 **단둘이에 담기**를 선택한다.

어떤 입력이 공유되는지는 Instagram이 결정한다. Instagram이 링크만 전달하면 웹앱은 게시물 본문을 추가로 확보하지 않는다. 단축어가 여는 위치가 Safari인지 홈 화면 앱인지, 로그인 상태 공유 여부는 실제 iPhone에서 확인해야 한다. 현재 웹앱에는 iOS 시스템 공유 확장을 설치하지 않는다. [Apple 단축어 공유 안내](https://support.apple.com/guide/shortcuts/apd163eb9f95/ios) · [단축어 입력 형식](https://support.apple.com/guide/shortcuts/apd7644168e1/ios)

## 검증 범위

- **데이트 → 일정 선택**에서 제목과 날짜를 바꾸고 방문 장소를 위·아래로 옮길 수 있다. 공동 일정 삭제를 확인하면 두 사람의 캘린더에 반영된다. 편집 중 상대방이 먼저 저장했다면 현재 입력은 남아 있고 최신 일정을 열어 확인할 수 있다.
- Android APK는 기존 분석과 장소 검색, 인스타 공유 인텐트, 기존 커플 서버를 사용한다.
- 웹앱은 설치 manifest와 아이콘, 홈 화면 실행, 공동 로그인 보안 쿠키, 캡션과 이미지 분석, 행사 조회, 단축어의 링크 수신 경로를 제공한다. 서비스 워커는 정적 화면 파일만 캐시하고 세션이나 분석 요청은 저장하지 않는다.
- 이번 빌드의 실제 기기 설치, iOS Safari 설치·키보드, 두 계정 로그인·공동 저장·일정 수정의 양방향 동기화는 실기기에서 확인한다.
