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
  The global minute ceiling remains 4; setting the additional flag alone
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
