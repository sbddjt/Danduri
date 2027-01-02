# 단둘이 로드맵

- 세부 업종이 일반 분류로 바뀌는 대화 오류의 수정 후보를 합성 입력으로 검사했다. 코스에 필수 활동이 빠지는 현상과 형용사를 상호로 처리하는 현상은 따로 추적한다.

- 대화의 서울시 행사 결과 가독성을 개선하는 후보를 준비했다. 정확한 날짜와 출처, 기존 지도·초안 동작을 유지하며 320/390 브라우저 검증은 배포 전 확인한다.

- 서울 행사 검색의 공식 일치 및 독립 후보를 구분해 지도와 초안으로 연결했다. 실서비스 데이터 품질과 실제 휴대폰에서의 지도 전환은 별도 점검한다.
- [대화와 공개 행사 검색](CHAT_TOOLS_QA.md)의 모바일 합성 검증을 마쳤다. 실제 공급자 호환성, 검색 품질, 기기 검증은 별개로 남아 있다.

- 공공 상가 검색에서 고른 식당이나 카페를 출발점으로 주변 후보를 비교한다. 카카오 결과는 링크 확인용으로 분리한다.

- 대화에서 장소 검색과 개별 초안 연결을 검증 중이다. 필수 활동이 있는 다중 코스 최적화와 반복 경로 제외는 별도 과제다.

- 고용량 모드의 분당 상한 조정 후보를 추가했다. 운영 설정은 변경하지 않았다.

- AI 요청 대기 시간과 직접 재전송을 합성 환경에서 확인했다. 실제 기기와 제공자 검증은 남아 있다.

- 대화 제안 v3 로컬 후보. 앱이 허용한 검색·코스·화면 이동만 직접 선택합니다. 실제 모델의 제안 정확도, 무료 한도와 실기기 동작은 검증 전입니다.

- 공개 장소 추천을 위한 기본 비활성 서버 경로와 모의 모델 검증을 추가했다. 브라우저·실기기 확인과 실제 무료 이용 보장은 보류 상태다.

- 데이트 순서 도우미를 기기 내에서 연결했다. 공개 장소 추가·교체와 온라인 AI는 서버의 무료 한도·권한·후보 검증 전까지 비활성 상태다.

- 일정 편집의 방문 정보와 예상 비용은 별도의 목적형 화면으로 정리한다. 같은 편집 폼과 명시적 공유 저장 동작을 유지한다.

- 통합 후보의 프런트엔드 런타임 회귀 검사는 기존 GitHub Actions 런타임 단계에서도 실행한다. 실제 브라우저·실기기 검증 및 배포 승인은 별도다.

- [웹 지도 시험](KAKAO_MAP_TEST.md)은 격리된 렌더러까지 연결했다. 실제 도메인 인증과 iPhone PWA 검증 후 채택을 결정한다.

- 지역 문구를 서울 25개 구와 장소별로 확인되는 동·가로 확대했다. 지역 문자열은 거리의 근거로 사용하지 않는다.

- 다섯 지역 검색 문구를 내장·서버에서 대조했다. 다른 지역 및 특정 상호의 주변 탐색은 위치 증거가 더 필요하다.

- 작은 화면에서 검색 출처에 따라 지도가 줄던 현상을 수정했다. 실기기에서는 글자 확대 시 세로 스크롤과 지도 제스처의 구분을 확인한다.

- 둘러보기 지도와 목록 전환, 온라인·내장 검색 순서 및 페이지 복귀를 합성 환경에서 점검했다. Galaxy WebView와 iPhone 홈 화면에서 실제 확대와 키보드 동작은 확인이 남았다.

- 하단 네 탭의 카드 배경과 테두리를 제거하고 기존 아이콘 강조 표시를 복원했다.

- Galaxy 앱 정보에서 이번 후보를 구별할 수 있도록 Android 버전을 0.7.0-rc.17(52)로 올렸다. 기존 설치본과 패키지 ID 및 서명 인증서가 일치할 때만 업데이트한다.

- 단둘이 웹앱 새 버전이 대기 중이면 홈에 저장 후 모든 단둘이 탭을 닫고 다시 여는 방법을 표시한다.

- 새 검색 중 이전 지도의 크기가 바뀌어도 검색 결과 중심을 유지한다.

- 서울 OSM 지점명·동네·별칭을 장소 ID별 내부 검색에만 사용한다.

- 데이트 편집기와 둘러보기·상세 검색에서 카카오맵 상호 일치 결과를 먼저 노출하고 링크만 저장한다.

- 5km 안의 장소를 먼저 선별하고 공급자 업종을 검증한다. 필터만 초기화하면 검색어와 담은 장소를 유지한다.

- 둘러보기 지도 핀 터치 영역을 44px로 늘리고 인접 핀의 터치 영역 겹침을 줄였다.

- 방문 순서의 길찾기와 영업시간 확인을 별도 버튼으로 표시했다.

## 2027-01-01 · 대화 속 공개 후보 카드

- [x] 지역·종류를 직접 물으면 공개 자료 후보와 출처, 지도, 일정 초안 연결 (합성 검증)
- [ ] iPhone 실기기와 운영 행사·영화 응답 확인
- [ ] 건대·연신내·가로수길처럼 내장 자료로 좁힐 수 없는 동네의 기준점 보강

## 2026-12-31 · 응답별 코스 기록

도우미의 최근 20개 메시지 안에서 응답별 공개 장소 ID와 조건을 유지합니다. 명시적 변경은 직전 조건을 이어가고, 지역을 지정한 독립 추천은 조건을 새로 구성합니다. 외부 대화 실패 진단은 HTTP 상태와 정해진 오류 분류만 기록합니다.

## 추억 저장

- 저장 직후 결과를 둘의 일기에서 확인하며 재진입할 때는 이전 성공 안내를 표시하지 않는다.

## 모바일 조작 영역

- 앱 내부 보조 동작과 외부 링크를 구분하고 지도 검색·날짜·계정 화면에서 최소 44px 버튼을 점검한다.

## 공동 일정 알림

- 알림에서 일정 확인 후 편집으로 이동한다. 저장 즉시 공유하는 기존 방식은 유지한다.

## 화면 디자인 원칙

- 단둘이의 장미색·SUIT·둘만의 사진과 토끼 감성을 유지한다. 한 화면은 한 가지 핵심 행동을 뚜렷하게 보여준다.
- 화면 이동은 상단 뒤로/닫기/기능 아이콘, 저장과 공유는 하단의 명확한 주요 버튼으로 구분한다. 반복되는 텍스트 버튼 대신 설명이 있는 목록 행, 터치 가능한 아이콘과 접히는 보조 조작을 쓴다.
- 화면별 공통 색상·서체·카드 여백을 재사용하고 아이콘 조작은 최소 44px, 기본 입력은 48px, 주요 하단 버튼은 52px 이상으로 한다. 작은 화면에서도 긴 이름을 자르거나 가로 스크롤을 강제하지 않는다.
- 개인 저장·함께 저장·공유 일정의 범위를 명확히 표현한다. 기존 동작은 유지하고 Android/iPhone 공용 화면을 320·360·390px에서 함께 검증한다. 각 화면의 실제 사용 흐름을 확인한 뒤 범위가 제한된 CSS를 적용한다.

## 현재 기준

- 무과금 지도 주변 검색의 정확도와 범위 전환을 기능 브랜치에서 검증 중이다. 제공자 또는 운영 설정을 변경하지 않는다.

- 날짜 선택 → 일정 검토 → 함께 저장 흐름을 기능 브랜치에서 개선한다. 운영 반영 및 화면·실기기 검증 전에는 병합하지 않는다.

- 첫 실행에서는 토끼 화면을 유지하고, 앱 안에서는 이미 받은 장소와 공동 공간 내용을 먼저 표시한다. 검색·지도·일정 유지와 오류 안내를 로컬에서 검증했다. 실기기 느린 통신과 백그라운드 복귀 확인은 남아 있다.

- 토끼 시작 화면과 12월 25일 검색 속도 개선을 통합했다. 기존 프로필 백업의 푸시, 개인화 설정, 장소 제안, 공원 전용 검색과 공동 관심 기반 추천은 별도 이전 대상으로 유지한다.

- 토끼 환영 화면을 시작 화면으로 통합했다. 로컬 검증 완료, Android와 iPhone 실기기 확인 대기.

- 2026-12-24 · 서울 검색·데이트 흐름 개선을 기능 브랜치에서 검증 중이다. 공공 상가정보 547,616건, 오프라인 OSM 26,973건을 서로 분리했다. [검증 및 운영 절차](SEOUL_SEARCH.md)에 따라 유료 기능을 켜지 않고 별도 배포 승인 전까지 병합을 보류한다.

- 첫 안정판은 0.7.0을 목표로 한다. `0.7.0-rc.1`은 위치·원본 지도 링크·공동 일정·시작 연결을 안정화하는 후보이며, 운영 배포와 두 기기의 실제 흐름 검증을 통과하면 안정판으로 확정한다.

- `0.6.28-beta`를 `main` 기준점으로 삼았다. `0.6.29-beta`에서 홈의 당일 데이트, 위치 요청 기반 수도권 주변 탐색, 네이버·카카오 지도 공유 가져오기를 구현했다. [갱신·롤백 절차](STABILITY.md)와 [실기기 검증 범위](DEVICE_TEST.md)를 참고한다.

- 공동 일정에서 장소별 방문 정보와 이동 구간을 확인한다. 직선거리는 등록된 장소 좌표로 계산하고, 경로·소요시간은 카카오맵에서 확인한다. 예상 비용은 기존 일정 장소 비용 항목에 두 사람의 추정값을 저장한다.

- 저장 탭에서는 내 장소를 검색하고 고른 장소를 추천한다. 둘만의 공간에서는 추천 장소와 공동 지도, 캘린더, 둘의 일기와 인스타 게시물을 확인한다. 이전 기기 기록은 프로필에서 찾을 수 있다.

- 둘러보기는 서울 행사 카드와 데이터가 있는 경우의 국내 상영작 카드로 구성한다. 영화는 [TMDB API 설정](https://www.themoviedb.org/settings/api)에서 받은 API Read Access Token을 Render의 `DANDURI_TMDB_READ_TOKEN`에 등록해야 표시된다. 한국 지역 목록은 하루 단위로 캐시하며, 영화관별 실시간 상영표와 예매 가능 여부는 제공하지 않는다.
- [KOBIS 발급 키](https://www.kobis.or.kr/kobisopenapi/homepg/main/main.do)를 Render의 `DANDURI_KOBIS_API_KEY`에 추가하면 영화 목록은 전날 국내 극장 관객이 집계된 상위 10편을 우선 표시한다. 개봉일·관객·장르·상영 시간 등은 KOBIS에서, 제목과 개봉 연도가 정확하게 확인된 포스터는 TMDB에서 가져온다. KOBIS 공개 API에서 제공하는 항목에 맞춰 별점과 후기 대신 실제 관객 집계를 표시한다.

- 승인한 화면 개편을 Android·iPhone 공용 코드에 반영했다. D1 → Render 운영 배포와 두 사람 실기기는 [0.6.12 베타 기록](BETA_0612_QA.md)을 따른다.

- 카카오 가입 전용 코드를 제거하고, 가입 후 홈과 커플 초대를 분리한다. 운영 카카오 로그인 뒤 실제 양쪽 계정의 초대·공유와 새 공간의 AI 권한 전환을 검증한다.

- 첫 화면과 카카오·Google·네이버 인증을 구현했다. 신규 계정 두 명의 가입·테스트 공간 격리는 로컬 통합 검증을 진행했다. 운영 D1 반영, OAuth 키 등록, 실제 커플의 최초 가입 및 권한 전환은 [소셜 온보딩](SOCIAL_ONBOARDING.md)을 따른다.

- [공공 상가정보 검색](PUBLIC_PLACES.md)을 서울 음식점·카페부터 제공한다. 수도권 인덱스의 로컬 성능과 6월·9월 분기 QA를 마쳤다. Render에서의 수도권 성능과 최신 인허가 교차 확인은 남아 있다.
- Render 검색 인덱스 재사용의 로컬 검증을 마쳤다. 운영 적용 후 첫 빌드와 재배포의 캐시 적중 여부 및 전체 소요 시간을 비교한다.
- 가입·세션 복원과 공동 일정 개선을 격리 환경에서 검증했다. [0.6.11 베타 점검](BETA_0611_QA.md)의 순서에 따라 D1과 Render를 반영한 뒤 실제 두 기기에서 검증한다.
- [Apify 링크 분석 연동](APIFY_IMPORT.md)은 게시물·릴스 응답과 Gemini→OSM·공공 상가정보 연결을 모의 검증했다. 수집은 기본 꺼짐이다. 권한이 확인된 URL을 대상으로 실제 응답·비용·주소 정확도를 검증한다. [공급사와 공개 링크 조사](INSTAGRAM_LINK_RESEARCH.md)
- 공동 인스타 보관함은 링크와 추가한 장소를 커플 단위로 관리한다. 장소 없는 게시물에서 재분석할 수 있다. 검색 회귀와 두 계정 격리 API 시험을 마쳤으며, 운영 두 기기에서의 재검증은 별도다.
- Instagram 자동 수집은 허가된 제공사가 설정된 경우에만 사용한다. 캡션·이미지의 구조화 단서와 서울 지도 매칭을 우선 검증한다. 전국 검색은 사용자가 지도에서 이어갈 수 있다. 공개 링크와 장소 검색 검증은 [Instagram 가져오기](INSTAGRAM_IMPORT.md)에 기록한다.

- 공동 장소 검색·필터·메모·개인별 저장 취소, 공동 일정 편집·순서 변경·삭제를 통합했다. 운영 두 계정의 동기화와 실제 iPhone 설치 여부는 [검증 기록](DEVICE_TEST.md)에서 확인한다.
- 주변 코스는 번들 OSM 검색과 거리 계산을 재사용하고, Gemini가 후보 순서만 제안한다. 공식 행사 캐시에 있는 행사는 선택 날짜와 장소명·좌표가 일치할 때만 참고한다. 추가 공식 데이터 후보는 [서울시 문화행사 공공서비스예약](https://data.seoul.go.kr/dataList/OA-2269/S/1/datasetView.do), [문화체육관광부 문화행사 정보](https://www.data.go.kr/data/15105235/openapi.do), [한국관광공사 국문 TourAPI](https://www.data.go.kr/data/15101578/openapi.do)다. 접수 종료와 행사 종료가 다른 예약 데이터, 출처·기간 확인이 필요한 팝업은 자동 수집에 아직 추가하지 않았다.
- [벤치마킹 결과](UX_BENCHMARK.md)에 따라 하단 네 탭과 상단 프로필을 사용한다. Android APK와 iPhone 홈 화면 웹앱의 공용 화면을 우선 검증한다. 이후 공동 저장과 일정 연결, 행사와 지도 연동, 두 기기 동기화 순으로 점검한다.
- 홈은 인스타 가져오기·다음 데이트·최근 저장으로 제한한다. 둘러보기는 별도 탭에서 실제 진행 중·예정 행사만 표시한다. 서울 데이터가 충분히 검증되면 국가 관광·문화 API의 범위를 비교한다. 소매 팝업은 공식 데이터에 올라온 경우만 표시한다.
개인 사용 완료 기준은 두 스마트폰의 APK에서 모바일 데이터로 장소를 가져오고, 확인한 장소로 코스를 생성·수정한 뒤 두 계정의 장소와 일정을 동기화하는 것이다. 앱 재실행과 연결 복구 후에도 기록을 확인한다. Render·Neon·Gemini 무료 플랜과 기존 커플 서비스를 활용한다. 우선순위는 실제 인스타 공유 왕복, 후보 정확도와 실패 복구, 두 기기 동기화 순서다.

UI 베타는 기존 원격 베타에서 분기했다. 첫 작업은 홈·저장·데이트·우리의 진입점과 인스타 공유부터 후보 선택·저장·주변 코스까지의 흐름이다. 저장 필터와 일정 편집, 드문 모바일 상태, 두 기기 공동 동기화는 실제 사용을 기준으로 이어서 검증한다.

Android 0.5.0 네이티브 소스와 0.5.3 웹 리소스를 복원했다. 정적 파일 제공, Android 빌드와 개인 기록 내보내기 URL 범위 검사를 확인했다. 브라우저에서의 기능별 조작, Android 실기기, 운영 연동은 별도 검증이 필요하다.

## 1. 실기기와 기존 기능 검증

| 상태 | 시나리오 | 통과 기준 |
| --- | --- | --- |
| 완료 | 디버그 APK·서명 없는 AAB 빌드 | Gradle 빌드 성공 및 번들 리소스 30개 대조. |
| 완료 | 정적 미리보기·기록 내보내기 URL 검사 | 화면·JS·글꼴·검색 JSON 응답 확인, 기존 `ExportOriginTest` 통과. |
| 완료 | 설치와 첫 실행 | 기존 시험판과 별도 패키지로 복원본을 설치했다. 첫 화면과 장소 검색 진입점이 표시되는 것을 확인했다. |
| 일부 확인 | 인스타 공유와 서울 장소 검색 | 가상 링크를 Android 공유 인텐트로 전달해 입력 표시와 원본 저장 완료 안내를 확인했다. 실제 인스타 앱 공유, 장소·주소 연결, 재실행 후 보존과 중복 방지는 남아 있다. |
| 일부 확인 | 개인 보관함·코스·일기·오프라인 | 개인 코스가 재실행 뒤에도 한 건으로 남았고 시험 일기를 저장했다. 비행기 모드, 백업 파일 복구와 기존 자료 병합은 남아 있다. |
| 대기 | Android 기본 조작 | 사진 선택·취소, 키보드와 시스템 뒤로 가기, 지도 이동과 앱 복귀가 동작한다. |
| 로그인 진입 확인 | 커플·공유 회귀 | 운영 공동 일정의 로그인 화면까지 열었다. 두 시험 계정에서 초대, 공유 범위, 공동 코스와 일기, 연결 단절·재시도를 검증해야 한다. |

시험에는 기종, Android·WebView 버전, APK 식별값, 기대 결과와 실제 결과를 기록한다. 기존 배포판과 서명이 다르면 해당 설치본과 데이터를 보존하고 별도 시험 환경에서 진행한다.

2026-12-01에 삼성 SM-F766N(Android 17, WebView 157.0.8103.50)과 무선 ADB 연결을 확인했다. 복원본 `kr.ohucollect.day.beta` 0.5.0을 기존 `kr.ohucollect.day.tester`와 별도로 설치했다. 첫 화면의 장소 검색과 코스 카드 표시를 확인했다.

## 2. 장소 등록과 확인

- [6개 실제 링크 검증과 FastAPI 설계](INSTAGRAM_IMPORT.md)를 정리했다. oEmbed는 6건 모두 응답했으나 분석용 원문 필드는 확보하지 못했다.
- 개발 APK에서 FastAPI의 URL 자동 요청과 캡션·스크린샷 대체 경로를 검증했다. 외부 공급자 수집과 실제 이미지 인식은 권한과 키를 확보한 뒤 시험한다.
- Gemini 분석 설정과 자체 호출 한도를 추가했다. [무료 운영 비교](FREE_OPERATION.md)를 기준으로 두 휴대폰의 HTTPS 원격 시험과 영구 쿼터 저장소를 검토한다.
- [Render·Neon 원격 베타](REMOTE_BETA.md)의 배포 설정, 영구 저장소 코드와 두 접속 코드 인증을 준비했다. 무료 계정 설정 후 실제 HTTPS와 모바일 데이터에서 검증한다.
- 인스타 공유와 붙여넣기 입력을 한 흐름으로 연결한다.
- 오프라인 검색 인덱스를 활용해 후보의 장소·지점·주소를 확인한다. 자동 인식을 도입할 때도 원본 링크만 저장하거나 장소를 직접 고르는 경로를 유지한다.

## 3. 주변 추천과 데이트 일정

- 확인한 장소 기준 직선 1.5km 안에서 기존 서울 인덱스의 식당과 카페를 각각 최대 세 곳 표시한다. 선택한 장소를 기존 코스에 저장하는 기능을 추가했다. [실기기 검증 기록](DEVICE_TEST.md)의 통과 범위를 기준으로 사용한다.
- 실제 도보 경로·도착 시간, 방문일·일정 시간 및 영업 정보는 후속 검토 범위다. 현재 코스의 직선거리와 운영 여부 안내를 유지한다.

## 4. 커플 공유와 서버 기능

- 운영 웹·서버와 Date Beta 원본을 복구했다. 기존 커플 회귀 테스트를 격리 D1에서 통과했다. [서버 구조와 연동 설계](BACKEND.md)를 기준으로 기존 계정과 데이터 구조를 재사용한다.
- 공유 범위, 초대 만료, 오프라인 재시도와 저장 충돌을 두 시험 계정으로 확인한다.

기능 브랜치에서 구현 범위와 통과 기준을 갱신한다. 미완료 항목은 상태와 막힌 이유를 남기며, 병합할 때 [변경 이력](../CHANGELOG.md)을 함께 갱신한다.


- 2026-12-25 장소 재선택 개선 완료. 다음 검증은 앱 종료 후 초안 복구와 두 기기 동시 수정이다.


- 2026-12-25 2~4차 로컬 구현. 다음 검증은 실기기 종료 복원, 동시 수정과 서울 실매장 검색 정확도 평가다.


- 2026-12-25 저속 검색 개선 완료. 후속 실기기 점검은 콜드 스타트, 기기 결과가 없는 질의와 로그인 응답 시간을 분리해 측정한다.

### Exact place-photo display and compact search actions
- Place photos are static, locally bundled and lazily loaded by exact reviewed public catalog ID. Unknown IDs, inconsistent category/name, manually pinned/Kakao places and failed image loads use the same stable-size category icon. Never infer a place image from a neighborhood, name substring or arbitrary `photoFile` field. Editorial neighborhood/course photos remain credited separately.
- Two added files are licensed Commons photos by Seefooddiet (CC BY-SA 4.0): 학림다방 `osm-w357948956` (2025-01-10 exterior, 대학로 119) and 이문설농탕 `osm-n4459966889` (2024-07-16 meal, 우정국로 38-13). Matched existing OSM rows to VisitKorea official place addresses, inspected the official images, used 500px Commons thumbnails and WebP conversion under the same license; restaurant exterior showing an identifiable person was not used. Original links, dates, authors and modifications are in `photos/photo-credits.json` and in-app credits/details. No runtime external photo service, API, scraping, or paid request.
- Search basket: 52px primary plus 48px selected-count disclosure; optional local course save, one-stop recommendation and clearing remain in the scrollable options panel. Clear updates current controls without repeating search. Explore detail: primary date action then distinctly labeled private/shared/detail actions; valid external detail links have 44px touch rows.
- `node tools/check_place_photos.mjs` checks exact identity, local asset/credit manifest, fallback and basket logic. `tools/check_place_visual.py` is the isolated Chromium fixture for photo success/failure, compact 320/360/390 viewports and actual action paths. Physical-device verification remains separate.

### Date address and long-order interaction
- Date drafts carry a public address only from an exact public place identity already in the bundled index, verified SEMAS response, or canonical cached public snapshot; previous stored addresses are not rewritten. Existing D1 plan validation already canonicalizes OSM/civic/SEMAS stops and preserves prior SEMAS snapshots when a catalog entry disappears. No API, schema, migration or changes to the generic private/shared-place payload. Missing addresses are explicitly labeled, manual pins remain "직접 찍은 위치", and Kakao results remain link-only.
- Native date stop drag uses a bounded inner-sheet edge scroll on a stationary touch. Only a valid same-list drop commits order; outside/cancel/lost capture/close/rebinding/hidden page clears the highlight and animation, never rearranges while scrolling or scrolls the page. Keyboard/tap controls still work. Runtime checks simulate the edges and cancellations, and the Chromium fixture exercises ten stops at 320×568 with real touch hold/down/up/cancel and preserved metadata.

### Cold-start feedback without extra traffic
- The existing branded splash and verified-session gate remain unchanged. If the single pending session check is still unresolved after five seconds, the existing login area shows a polite connection-status hint; there is no login action or private cached-home reveal during verification. The hint clears on completion or dismissal, and guest/failure/offline behavior is unchanged.
- Free-host wake-up time and 90-second transport timeout are not shortened. No keepalive, polling, early navigation, extra request or analytics/telemetry. The 650ms minimum branded startup and 1200ms maximum post-auth font/photo readiness remain to preserve the existing first-screen transition.
- `node tools/check_startup_status.mjs` exercises actual startup code and web/native adapters with virtual 0/1/5/30/60-second synthetic responses; `tools/check_startup_status.py` provides real mobile Chromium fixtures using a held localhost response and virtual browser time, including failure/guest and ordinary warm refresh. These fixture phase measurements do not represent production latency or a physical device benchmark.

### Discover → Date, with one scoped draft
- Discover keeps finding, saving and adding places; its existing five category grid is unchanged. The draft review row is available on the Discover hub and alongside the existing list handle (not an extra vertical bar). Adding a stop stays in Discover until the user explicitly chooses review; that action opens Date and the same stored draft without an extra session GET or plan write. Normal Date-tab refresh, existing backend revision validation and conflict recovery remain intact.
- Advanced search's explicit schedule action stores the scoped draft before the same Date handoff. Existing import/saved picker modes do not expose unrelated course baskets. Unpaired users retain the local course flow with honest wording.
- Date has one primary date-first create/review/edit/resume action, a separately spaced place-first row with a clear subtitle, calendar/history rows, and an explicit path back to the previous search. The existing condition recommender remains available behind a low-emphasis optional disclosure; after-first-stop/after-add suggestions stay contextual and opt-in. Closing an editor refreshes the Date overview from the scoped snapshot. Stale overview callbacks compare the current scope, item/revision and draft snapshot before modifying order or adding places; they cannot overwrite later editor changes. Existing d501da4 source contained the stale-closure issue; no live user's unsaved draft or server data has been inspected or altered.
- The redundant visual Date and Memory root labels are hidden semantically (accessible h1 retained); real plan titles and calendar/dialog headings stay visible.
- `node tools/check_discover_date.mjs` checks actual navigation, no-refresh handoff, normal refresh, preserved list state, draft conflict, and empty/unpaired hierarchy. `tools/check_date_flow.mjs` explicitly covers revised title/date/stops and stale overview review/plus/reorder. `tools/check_discover_date.py` prepares isolated 320/390 Chromium multi-add and real Date navigation, close, return, conflict, exact one explicit save and unpaired tests.

### Approved vertical Discover and Date start-card layout
- Discover has five full-width, vertically grouped category buttons, using existing semantic icons and colors, 48px icon surfaces, 74px minimum rows, inset dividers, explanatory subtitles and chevrons. The saved/search actions and all five category routes are unchanged. Imports are grouped under "다른 앱에서 발견한 장소"; a draft review row appears only when a scoped draft exists.
- Only the empty paired Date root gets the large rose date-first card, separate white place-first card (14px gap), and grouped calendar/history rows. Existing/upcoming plans, conflicts, drafts and unpaired local course states continue to use their existing contextual actions. Condition-based recommendations remain in an optional disclosure; no new AI call or feature.
- Latest user clarification removes the redundant visual Discover title and omits the Date greeting/prompt from the concept. Semantic h1s remain, and meaningful plan/calendar/dialog titles and group labels are untouched. Rows can expand with text rather than clipping.
- Source tests check the exact category labels, subtitle copy, all five action routes and contextual Date states. Mobile fixture includes 320/390 screenshots, full-width click/size checks, 200% text reflow, import actions and prior handoff/draft regressions. Rendered screenshot verification remains separate.

- 캘린더는 선택한 날짜의 일정만 기본 표시하고, 이달 전체 일정은 선택적으로 펼친다. 날짜 선택과 목록 열기는 읽기 동작이며, 일정 작성·수정은 기존 공유 저장 단계에서만 반영한다.
- 저장 화면의 내 장소는 개인 목록으로 유지하며, 연결된 커플만 함께 갈 곳에 직접 진입한다. 상대방 장소를 개인 목록에 복사하거나 자동 공유하지 않는다. 기존 공동 장소 조회 경로는 그대로 사용한다.
- 추억 사진 목록은 화면 근처(100px 여유)만 읽고 동시에 최대 2개, 완료된 사진은 메모리에 최대 8개만 보관한다. 계정/공간/좌석/세션/사진 버전이 바뀌면 이전 결과를 사용하지 않는다. 홈 프로필과 사용자가 직접 연 사진은 기존 경로를 유지한다. 20장 지연 합성 시험에서 기존 초기 20개·재렌더 40개(중복 20개) 요청이 초기 4개 가시 항목 기준 총 4개(동시 최대 2개·중복 없음)로 줄었다. 실제 운영 속도 측정은 아니다.
