# 서울 검색과 데이트 흐름

변경 기준은 GitHub main의 f11a791이다. 운영 환경에는 적용하지 않았다.

## 데이터와 설정

- [소상공인시장진흥공단 상가정보](https://www.data.go.kr/data/15083033/fileData.do)의 2026-09-30 스냅샷에서 서울 전체 업종을 추출했다. 업종별 그룹은 검색 편의를 위한 근사 분류다. 영업시간, 실시간 영업 및 폐업 여부를 보장하지 않는다. OSM 출처 표기와 기존 오프라인 인덱스는 유지한다.
- 제공된 gzip을 풀어 서버의 backend/.state/semas.sqlite3에 둔다. 다른 경로는 DANDURI_PUBLIC_PLACES_PATH로 지정한다. 기존 인덱스는 별도로 보관한다. 스키마 3에 맞춰 빌드하고 서버를 다시 시작한다. 구버전으로 되돌릴 때 코드와 인덱스를 같이 복구한다. 사용자 DB와 무관한 읽기 전용 파일이다.
- 새 스냅샷은 공식 다운로드 URL, 기준일, SHA-256, 허용 크기를 backend/semas_snapshot.json에서 검토해 갱신한다. 저장소 루트에서 python -m tools.refresh_places 를 실행한다. 이미 받은 ZIP은 --archive 경로로 지정한다. Python 3.12 이상과 SQLite FTS5 trigram이 필요하다. 분기별 GitHub Actions 작업은 검증 후 7일간 산출물만 보관한다. 새 파일 자동 탐색·운영 교체는 하지 않는다. 오래된 스냅샷, 체크섬 오류, 구별 최소 건수 미달 시 교체를 중단한다. 기존 서버 빌드가 backend/build_public_places.py 상수를 직접 사용할 경우 그 고정값도 같은 배포본으로 갱신한다.
- 베타의 기존 수도권 지원을 유지해야 한다면 서울 전용 전달본으로 기존 인덱스를 덮어쓰지 않는다. 기존 지역을 포함해 별도 후보를 빌드하고 지역별 용량과 메모리를 확인한다. 현재 별도 검색 API는 서울만 반환한다.
- 서버 환경변수 KAKAO_REST_API_KEY에 [카카오 로컬](https://developers.kakao.com/docs/ko/local/dev-guide) 사용이 가능한 REST API 키를 설정한다. 채팅, 웹 자산, APK, Git에는 넣지 않는다. 미설정 상태에서도 자체 검색은 동작한다. [쿼터](https://developers.kakao.com/docs/ko/getting-started/quota)를 확인하고 유료 추가 사용은 켜지 않는다. 기본 전역 상한은 분당 30회, 일 1,000회, 월 20,000회다. DANDURI_KAKAO_DAILY_LIMIT 및 DANDURI_KAKAO_MONTHLY_LIMIT로 낮출 수 있다. 0은 호출 차단이다. 여러 인스턴스는 동일한 영속 카운터 DB를 사용해야 한다.
- 분·일·월 사용량은 기존 트랜잭션 잠금 안에서 모든 상한을 먼저 확인한 뒤 함께 증가한다. 어느 상한에서든 거절되면 나머지 버킷 사용량도 증가하지 않는다. 상한 자체와 운영 키 설정은 변경하지 않는다.
- 지도/상세/일정 장소 검색은 같은 세션에서 아직 완료되지 않은 동일한 venueSearch 요청만 공유한다. 검색어 공백과 기본 옵션만 정규화하며, 지역·종류·정렬·페이지·중심 좌표가 다르면 별개 요청이다. 완료/실패/세션 전환 시 공유 참조를 제거하고 이전 답변은 화면에 반영하지 않는다. 완료된 카카오 응답을 저장하거나 재사용하는 캐시는 두지 않는다.
- [카카오 운영자 안내](https://devtalk.kakao.com/t/api/152312/2)에 따라 카카오 결과는 요청 시 화면에 표시하고 사용자 선택 시 ID와 정규 지도 링크만 기기에 보관한다. 카카오 결과를 공공 인덱스나 코스에 복사하지 않는다. 저장·공유·일정에는 독립 출처 장소를 사용한다. 종합 검색의 64개 메모리 캐시는 자체 검색 조건과 자체 결과만 포함한다.

## 호환성과 검증

- 웹과 APK는 동일한 공통 화면을 사용한다. 기존 베타 서버가 새 동작을 거부하면 로그인 사용자의 키워드 검색은 구 검색 경로로 재시도한다. 전체 업종과 추천 권한 확인은 새 서버가 필요하다. 현재 서버는 배포하지 않았다. Android 기본 주소는 danduri-analysis-beta.onrender.com이다.
- 기존 일정·사용자 저장 형식과 수정 버전을 유지한다. 일정 초안은 현재 브라우저 세션의 커플 공간과 좌석별로 보관한다. 브라우저 종료나 앱 데이터 삭제 후 복구는 보장하지 않는다. 메모·분류·방문 표시는 이 기기의 공간별 기록이다. 관심 영화·행사, 최근 검색과 지도 링크는 기기별 기록이다. 이 추가 저장소는 기존 개인 백업과 서버 동기화에 포함되지 않는다.
- node tools/build-pocket.mjs --check 및 python -m unittest discover -s backend -t . 을 실행한다. python tools/check_mobile.py --output .handoff/ux/final --compare-ref main --browser-executable 경로 --chromium-only 와 python tools/check_search_journey.py --output .handoff/ux/journey --browser-executable 경로 로 합성 계정 검사를 재현한다.
- python -m tools.benchmark_search --output 경로/search-benchmark.json 은 원본 main의 자바스크립트 검색과 확장된 서버 검색 함수를 비교한다. main 참조가 있는 Git 체크아웃에서 실행한다. 호출 방식이 다르므로 실서비스 지연으로 해석하지 않는다. 최초 조회와 동일 조건 반복 조회를 구분한다.
- 비용과 권한 변경, 실서버 교체, 실기기 설치는 별도 절차다. 디스크 공간, 요청량, 계정 권한, API 정책, 기존 설치 서명 및 원복 가능 여부를 배포 전에 확인한다.
