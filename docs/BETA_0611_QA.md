# 단둘이 0.6.11 베타 점검

2026-12-02 로컬에서 0.6.11-beta를 빌드했다. 운영 계정, Neon·D1 데이터, Render 설정은 수정하지 않았다.

## 변경과 검증 범위

| 영역 | 구현 및 검증 |
| --- | --- |
| 가입·세션 | 세션을 확인하는 동안 시작 버튼 대신 짧은 로딩 화면을 표시한다. 기존 세션은 홈으로, 확인된 비로그인은 브랜드 시작 화면으로 들어간다. 느린 응답이나 오류에서 둘러보기·재시도를 제공한다. 닉네임·약관·가입·초대 복귀는 UI 모의 응답으로 확인했다. 서버 테스트는 OAuth 취소·오류 구분, state·PKCE·nonce, 서명 확인, 초대 쿠키와 1회 Android 인증 코드도 확인한다. |
| 커플 공간 | 격리 DB와 실제 Worker 코드를 사용해 기존 계정의 마이그레이션 후 세션, 테스트와 실사용 계정의 격리, 초대 만료·재사용, 개인 저장 선택 공유, 상대 메모 확인과 내 저장 취소, 일정 시간·순서 수정·삭제, 제3자 차단, 오래된 편집 거절을 확인했다. |
| 공동 일정 | Render에서 확인한 공공 상가 ID·주소만 서명해 D1에 전달한다. 공공 파일에서 빠진 장소도 기존 일정 안의 저장된 장소 카드로 보존된다. 출발 시간은 선택 입력이며, 구버전 클라이언트가 시간 필드를 보내지 않으면 편집 전 값을 보존한다. 스키마 변경은 없다. |
| AI 코스 | 실제 후보 중에서 정해진 이동 범위 안의 저장 장소를 우선 고려한다. 날짜가 맞는 행사만 후보 단서가 된다. 영업시간과 가격이 확인되지 않으면 미확인으로 표시한다. Gemini는 모의 응답으로 검증했다. Apify 토큰·설정과 실제 Instagram 수집은 변경하지 않았다. |
| 둘러보기 | 진행 중과 예정 필터를 분리했다. 지난 행사 제외, 날짜·지역·종류·무료 필터, 오류와 빈 화면은 격리 화면 또는 백엔드 테스트로 확인했다. 별도로 서울 열린데이터광장의 공개 샘플이 정상 응답 `INFO-000`과 5행을 제공하는 것을 확인했다. 운영 비밀 키로 전체 원본을 호출하는 시험은 하지 않았다. |
| 화면·APK | Chrome의 320×568, 390×844, 844×390과 iPhone 13 설정 WebKit에서 시작부터 홈·초대·저장·일정·프로필·가져오기를 조작했다. Chrome에서 서비스 워커 v10과 오프라인 셸 재진입을 확인했다. Android APK 앱 ID `kr.ohucollect.day`, 버전 코드 17, 0.6.10-beta와 같은 서명 인증서를 확인했다. |

이전 운영 커밋을 같은 세션 지연으로 실행하면 이미 로그인한 사용자에게 시작 화면이 잠깐 보였다. 새 버전은 세션 확인 화면을 거쳐 홈으로 진입한다. 일정 편집은 날짜 옆에 출발 시간을 배치하고, 행사 목록에는 기존 기간 메뉴로 진행 중과 예정 상태를 선택한다.

## 검색과 배포 성능

| 항목 | 서울 | 수도권 |
| --- | ---: | ---: |
| 인덱스 크기 | 50.57 MiB | 141.09 MiB |
| 테스트 프로세스 피크 메모리 | 111.3 MiB | 112.0 MiB |
| 검색 p95 | 2.54 ms | 2.61 ms |
| 로컬 API 첫 요청 p95 | 6.98 ms | 9.53 ms |

같은 162건에서 두 인덱스의 첫 후보 또는 빈 결과가 모두 같았다. 로컬 공공 데이터 검증에는 지점명, 한글·영문 검색, 주소 역검색, 중복 제거 및 분기 간 데이터 차이를 포함한다. 분기에서 빠진 기록만으로 폐업을 판단하지 않는다.

검증된 공식 ZIP이 이미 있는 상황에서 인덱스 생성은 17.1초, SHA-256 및 SQLite 검사를 포함한 캐시 재사용은 0.3초였다. 두 인덱스의 파일 해시는 같다. 캐시가 있는 배포는 약 333 MiB 다운로드도 건너뛴다. 최소 의존성의 설치는 기존 Render pip 캐시를 활용한다. 빌드마다 새 인스턴스에 설치되는 의존성과 장소 인덱스 캐시는 분리된다. 전체 Render 배포 시간, 캐시 전송, 콜드 스타트는 운영 반영 뒤 측정한다. [Render 빌드 캐시](https://render.com/docs/deploy-nextjs-app#caching-nextjs-builds-optional)

공식 ZIP 갱신 시 다음 스냅샷을 별도로 생성하고 `backend.audit_public_places compare`와 `benchmark`를 실행한다. 지역 범위, 신규·누락 ID, 지점·주소·좌표 변화 및 기존 첫 후보를 검토하고 새 URL·날짜·용량·SHA-256을 반영한다. 이 값과 검색 인덱스 생성 규칙이 캐시 키를 결정한다. 기존 ZIP이나 인덱스가 유실되거나 손상되면 체크섬을 확인해 다시 만들고, 새 원본 검증에 실패하면 Render가 기존 성공 배포를 계속 제공한다. [공공 장소 파이프라인](PUBLIC_PLACES.md)

## 격리 테스트 재실행

- Python 서버 테스트 `python -m unittest backend.test_analysis backend.test_apify backend.test_couple backend.test_course backend.test_events backend.test_posts backend.test_public_places backend.test_social backend.test_web`
- 모바일 자동화 `python tools/check_mobile.py --output .handoff/ux/autonomous-0611 --compare-ref 7090317`. Playwright와 Google Chrome, Playwright WebKit이 필요하다. 테스트에서만 호스트 제한을 로컬 루프백으로 바꾼다.
- 커플 DB 통합 테스트는 복구한 Sites 소스에 아래 패치를 먼저 적용한 뒤 `backend/d1/test-social.mjs`에 Drizzle 마이그레이션 0006·0007 경로를 준다. 로컬 Miniflare D1과 `--sqlite` 메모리 모드에서 모두 실제 Worker 코드로 통과했다.

## 운영 적용과 되돌리기

1. 기존 Sites 운영 버전과 Render의 정상 배포 커밋을 기록한다. 승인된 Sites 소스에서 `backend/d1/catalog-places-duo.patch` 적용 상태를 확인한 뒤 `backend/d1/catalog-plans-duo.patch`를 `git apply --unidiff-zero`로 적용한다. `backend/d1/social.ts`를 Sites의 `lib/danduri-social.ts`로 복사한다. 현재 D1 바인딩과 비밀 값을 재사용하며 새 마이그레이션은 없다.
2. 승인 후 D1/Sites Worker를 먼저 배포하고 기존 조회 및 서명 검증을 확인한다. 그다음 Render에서 승인된 최신 커밋을 수동 배포한다. 두 번째 일반 배포에서 `SEMAS build cache hit`와 소요 시간을 기록한다.
3. 오류가 나면 Render부터 직전 성공 배포로 롤백하고 필요 시 Sites도 이전 버전으로 전환한다. 기존 일정 데이터와 테이블은 남겨 둔다. 새 버전에서만 저장하는 출발 시간은 구버전에서 화면에 표시되지 않을 수 있다. [Render 롤백](https://render.com/docs/rollbacks)
4. 두 사람의 실제 기기에서 카카오 로그인 취소·완료, Android 브라우저 복귀, iPhone 홈 화면의 세션 유지, 초대 링크, 양쪽 공동 일정·공동 저장을 확인한다. 이 확인에 맞춰 실제 커플 공간에만 AI 권한을 지정한다. [소셜 온보딩과 AI 권한](SOCIAL_ONBOARDING.md)
