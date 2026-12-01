# 단둘이 콘텐츠 분석과 커플 서버

공개 Instagram 응답 실측, 공급자 비교와 Android 연동용 별도 분석 서버의 계약은 [FastAPI 설계](INSTAGRAM_IMPORT.md)에 있다.

## 복구한 소스

- 운영 사이트의 원본을 로컬 `.handoff/site-service/.sites-checkout`에 열었다. 기준 커밋은 `04a7d8c`이다. `app/api/duo/route.ts`가 `lib/duo.ts`와 D1을 사용하고, `drizzle/0004_duo_workspace.sql`, `0005_account_signin.sql`에 데이터 구조가 있다.
- Date Beta 원본은 `.handoff/site-date-beta/.sites-checkout`에 있다. 기준 커밋은 `744cc51`이다. `server/worker.js`에서 OpenAI Responses의 구조화된 출력, Kakao Local, 로컬 장소 인덱스를 사용한다. 기존 Instagram 페이지 HTML 요청은 다음 분석 경로에 채택하기 전에 Meta 허용 범위를 확인한다.
- 기존 운영 원본의 `node tests/duo.mjs`를 격리된 Miniflare/D1에서 실행했다. 기존 데이터에 로그인 마이그레이션 적용, 두 계정 연결, 초대 만료·재사용 거부, 공동 장소 저장, 일정 수정 충돌, 제3자 차단, 재시작 후 데이터·세션 보존을 통과했다. 기존 운영 DB와 배포는 그대로 유지했다.

## Instagram에서 장소 확인까지

Android가 공유한 글을 우선 사용한다. 링크만 들어오면 지금 구현한 캡션 붙여넣기나 장소 직접 검색으로 이어진다. Meta의 Instagram oEmbed는 게시물 표시용 HTML을 제공한다. 프로페셔널 계정용 Instagram Login API와 공개 링크 임베딩은 임의 게시물·릴스 원본이나 전체 캡션을 분석용으로 읽을 수 있는 권한을 보장하지 않는다. 직접 수집을 우회하는 방식을 기본 기능으로 삼지 않는다. 추후 스크린샷은 사용자가 권한 있는 이미지를 직접 고르고, 필요한 부분으로 자른 뒤 요청한 경우만 처리한다. [Instagram oEmbed](https://developers.facebook.com/docs/graph-api/reference/instagram-oembed) · [Meta API 권한](https://developers.facebook.com/docs/instagram/platform/instagram-api/changelog/)

## OpenAI 연동 설계

1. 로그인한 사용자가 분석을 요청했을 때만 공유한 글이나 선택한 캡처를 서버에 보낸다. 링크만 있으면 직접 캡션을 추가하도록 안내한다. 이미지 원본·캡션을 서비스 로그에 기록하지 않는다.
2. Responses API의 JSON 스키마를 사용한다. 모델에는 장소명·동네·근거 문자열을 최대 세 개 추출하도록 요청한다. 본문은 신뢰하지 않는 데이터로 취급하고, 근거를 입력에서 확인할 수 없으면 후보를 버린다. 결과 명칭은 검색어로만 사용한다.
3. 서울 OSM 인덱스와 필요할 때만 Kakao 검색으로 실제 장소 ID·주소·좌표·출처를 확인한다. 지점이 모호하면 후보를 보여준다. 검증된 후보가 없으면 직접 검색으로 돌아간다.
4. 선호는 두 사람이 직접 고른 식사·카페·산책, 예산, 이동 범위로 시작한다. 저장·선호 이력 분석을 추가할 때에는 선택 동의와 초기화를 제공한다. 모델이 후보 순서를 고르더라도 서버는 이미 확인한 ID만 허용한다. 영업시간·거리·예산은 출처와 추정 여부를 표시한다. AI 문구와 장소 데이터는 화면에서 구분한다.
5. 현재 개인 코스 저장과 공유를 유지한다. 공동 저장은 기존 `/api/duo` 세션, 초대, 공동 공간 단위 권한과 수정 리비전을 재사용한다. 추가 변경은 별도 시험 환경과 두 테스트 계정에서 충돌·중복·권한을 확인한 뒤 배포한다.

## 비용과 배포

기존 Sites와 D1을 재사용하는 방식이 첫 선택이다. 별도 호스팅이 필요하다면 Workers Free와 D1 Free를 비교할 수 있다. 공개 D1 무료 한도는 하루 500만 행 읽기와 10만 행 쓰기이며, 한도 초과 시 요청이 실패한다. 새 계정이나 외부 서비스 가입을 진행하지 않았다. [Cloudflare Workers](https://developers.cloudflare.com/workers/platform/pricing/) · [D1 요금](https://developers.cloudflare.com/d1/platform/pricing/)

OpenAI GPT-5.4 nano의 공개 텍스트 요금은 100만 토큰당 입력 0.20달러, 출력 1.25달러다. 입력 2,000·출력 500 토큰의 예시 요청당 약 0.001달러이며 이미지 입력량과 실제 출력에 따라 달라진다. 장소 인덱스만 쓰는 흐름은 API 호출이 없다. OpenAI·Kakao 키는 서버 비밀 환경 변수로 설정하고 인증·요청 한도·짧은 타임아웃을 둔다. 결제 활성화와 신규 인증 발급은 사전 합의가 필요하다. [OpenAI 모델·요금](https://developers.openai.com/api/docs/models/gpt-5.4-nano) · [Kakao 요금](https://developers.kakao.com/docs/ko/getting-started/quota)
