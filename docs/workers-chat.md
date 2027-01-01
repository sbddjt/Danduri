# Optional Workers AI chat (not enabled)

This prototype is disabled by default. Do not configure or enable it until the
operator confirms their Cloudflare account is on **Workers Free**, not a paid
plan, has no prepaid/unified AI Gateway billing, and the pinned model remains
available on Free. Check the provider policy and the app's consent disclosure.
No additional service or credentials are created by this change.

- `DANDURI_WORKERS_CHAT=1` and `DANDURI_WORKERS_AI_FREE_CONFIRMED=1` are separate
  gates. Do not set either before verifying billing. Server-only settings
  `DANDURI_WORKERS_AI_ACCOUNT_ID`, `DANDURI_WORKERS_AI_TOKEN` use a scoped
  Workers AI token. Never include it in the app bundle.
- Fixed direct stateless REST endpoint, pinned Gemma 4 26B A4B model.
  No Gateway, tools, retries, fallback provider, model identity choice, storing,
  or hidden personal context. The server accepts only the current deliberately
  sent message plus up to two complete previous provider pairs, signed as an ordered envelope by the session token and conversation nonce;
  app state, dates, private drafts, photos and local chat are not sent.
- Per-seat 10/day, global 20/day, global 2/minute, UTC reset. Reserves an
  attempt before inference with the shared transactional store. Daily quota
  exhaustion (3036) or unclassified HTTP 429 conservatively blocks until UTC reset;
  numeric error 3040 in a strict error envelope (HTTP 429/503) applies only a
  60-second capacity cooldown. Local minute/day limits include a bounded
  Retry-After and fixed status category. Daily responses may also indicate only
  a fixed coarse cause (local seat/global attempts, exact provider daily code,
  or unknown); previously persisted cooldowns have no cause and remain unknown.
  No counts or provider diagnostics reach the client. No automatic retry. Optional operator
  limits require `DANDURI_WORKERS_CHAT_LIMITS_FREE_CONFIRMED=1` in addition
  to the existing free attestation; `DANDURI_WORKERS_CHAT_LIMIT_SEAT_DAY`,
  `DANDURI_WORKERS_CHAT_LIMIT_GLOBAL_DAY`, `DANDURI_WORKERS_CHAT_LIMIT_GLOBAL_MINUTE`
  remain bounded to 50, 100, 4 respectively (invalid config uses defaults).
  Only after separately confirming Workers Free and its available capacity,
  an operator may additionally use
  `DANDURI_WORKERS_CHAT_HIGH_CAPACITY_FREE_CONFIRMED=1` to permit explicitly
  configured limits up to 150 attempts per seat and 300 globally per UTC day.
  The shared rolling 60-second ceiling can then be set explicitly up to 20.
  Existing values of 4 or 8 stay unchanged. Setting the additional flag alone
  does not increase any default. Existing counters and provider cooldowns
  remain active across configuration changes. These are attempt ceilings,
  not a promised number of successful replies within the provider's free
  Neuron budget; actual consumption depends on model input and output size.
  Do not activate this trial on a paid plan or configure a paid fallback.
  Do not set them before verifying free capacity. The cost gate relies on the
  operator actually remaining on Workers Free; the request cap is not a guaranteed token/Neuron cap; the environment flag is an
  attestation, not a billing API check. No paid upgrade.
- Consent UI must explain external disclosure, limits, and that regex cannot
  detect every private detail. Native Android is not activated; only the
  existing paired same-origin web flow. Model replies are untrusted plain
  text, not instructions or verified app state; never run actions from them.
- The central AI screen offers one consent control and uses the existing single
  composer. AI replies are labeled as ideas requiring fact checking. Local app
  actions run first and do not call the general-chat provider. A general indoor
  recommendation without an area may ask the opted-in model for ideas before
  the local area question.
- Frontend integration: `createWorkersChat({current})` returns `enable(true)`,
  `send(message)`, `dispose()`, `enabled()`. Only enable after the user explicitly
  accepts `workersChatDisclosure`. Call send for explicitly provider-directed
  turns, never automatic app-action context. Render reply with textContent or
  existing HTML escape. Keep only the signed recent history in same-seat volatile navigation state; clear on new conversation, consent
  revocation, unclassified error or account/seat change. Only a recognized temporary
  capacity/minute rejection may retain already-signed successful history in the
  same authorized scope; a bounded Retry-After suppresses repeat requests, and
  a new explicit message is required after it expires. Revalidate ticket/history
  expiry before each send. Expanded history requires new disclosure consent; old clients retain the one-pair protocol. Neither raw history nor app context is stored durably. Use local app commands independently.
- Official references:
  https://developers.cloudflare.com/workers-ai/platform/pricing/
  https://developers.cloudflare.com/workers-ai/platform/data-usage/
  https://developers.cloudflare.com/workers-ai/configuration/open-ai-compatibility/
  https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/

Provider transport tested with mock responses only; no actual account, model
response, pricing plan or device verification.

- With separately updated explicit AI disclosure (consent version 3), a
  requested course can use this same provider and reservation ledger instead
  of the optional Gemini chooser. The server validates public canonical
  candidate IDs and sends only ordered place categories and coarse distance
  buckets with option indices and allowed reason codes. Neither names nor
  coordinates, account information, local preferences or conversation history
  are sent for this operation. Only the validated option index and reason
  are returned. Failure uses local suggestions; no second provider or retry.

- Consent version 4 additionally permits the general model to propose one of
  the fixed app navigation buttons. The identical menu vocabulary is in the
  system prompt for every request; no current screen, selection, account or
  app record is sent. Only a validated enum and safe reply are returned, with
  history proof for the reply text alone. The user must tap the generated
  local button; the model never commands navigation or edits data.

- Proposal protocol v2 extends the static navigation enum with a no-argument
  `preview_course` suggestion. The local app accepts it only for an explicit,
  valid pending course request and within the active view/turn and two-minute
  lifetime; a user tap runs the existing canonical local ranking only. It
  does not reserve another model call, write a draft, or send app context.
  Older v1 clients retain their old static enum. No disclosure expansion to
  app records or saved preferences is introduced.

## 대화 제안 v3 로컬 후보

서버가 연결 확인에 proposalVersion 3을 알리면 새 클라이언트가 사용한다. 기존 서버는 v2 경로를 유지한다. 모델은 reply와 proposal 두 키만 반환한다. 모델이 장소명, URL, 검색 문자열, 좌표, 저장 명령을 앱에 인자로 전달하지 않는다.

- none은 답변만 표시한다. ask_course는 앱이 사용자 입력에서 해석한 조건만 현재 화면에서 최대 2분간 유지한다. 공개 장소는 이때 찾지 않는다.
- preview_course는 사용자가 요청한 코스 또는 후속 조건을 앱이 확인했을 때만 버튼을 표시한다. 버튼을 누르면 앱이 후보를 만든다. 서로 다른 공개 후보를 비교할 수 있고 동의와 한도가 유효하면 기존 비교 요청 한 번을 허용한다. 입력과 버튼은 별개 요청이므로 두 동작이 일일 한도에서 최대 두 건을 사용할 수 있다.
- open_explore, open_date, open_movies, open_events는 사용자 요청과 일치하는 버튼만 허용한다. 사용자가 누르기 전에는 이동하지 않는다.
- 로컬 취향이 적용된 후보 비교는 기기에서 처리한다. 비공개 기록과 민감한 조건은 기존 로컬 흐름에 남긴다. AI가 실행·공유·저장 권한을 갖지 않는다.

로컬 화면 검사용으로 node tools/dialogue_smoke.mjs 뒤에 새 HTML 파일 경로를 지정한다. 격리 브라우저에서 이 파일을 열어 두 프레임 모두 PASS인지 확인한다. 화면 코드와 CSS에 합성 사용자·서버를 결합한 검사이며 실제 로그인, 외부 모델, WebKit 실기기 검증은 별도다.
