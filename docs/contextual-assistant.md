# Contextual assistant: next reviewed implementation
## Date editor implementation
The heart next to the stop list opens a local reorder helper on signed-in drafts with at least two stops. Discover and map draft review both switch to Plans. A nonce on the originating history entry isolates the modal return from the explorer popstate handler.

The optional HTTPS web transport is disabled by default. It requires a matching first place from the already-loaded OSM index. Opening checks capability without submitting the draft. Only explicit, recognized recommendation requests trigger a model attempt. Examples include 카페 추가해 줘, 2번을 식당으로 바꿔 줘, and 다른 곳. A follow-up excludes the previous selection. Free text stays in the sheet. Unrecognized requests and reorder commands stay local.

POST /v1/date-assistant requires DANDURI_DATE_ASSISTANT, existing Gemini selection and free confirmation, an eligible same-origin couple session and a five-minute session-bound ticket for suggestions. The server rechecks account scope after generation and validates submitted IDs against its OSM/SEMAS catalog. The model receives operation, slots/count, up to four previous category codes, candidate IDs, categories and proximity bands. Only an exact action or clarification is accepted. Responses use server-authored explanations. Chat and previews are never persisted. The quota database stores attempt time and hashed seat scope for counters. Limits are two attempts per minute overall, two per seat per UTC day, four overall per UTC day, within existing shared caps. There is no paid fallback. Configuration alone cannot verify actual provider billing.

Run python -m unittest backend.test_date_assistant for the mock JS-to-ASGI flow, node tools/check_date_history.mjs for navigation and python tools/check_date_assistant.py for the required Chromium and WebKit checks.

## Original design
Owner approved a minimal Notion-style assistant, distinctive B heart chat icon,
conversation inside the relevant screen, and an explicit preview/apply step.
Keep the existing date draft, date/time, other places and final explicit shared save.
Do not make an AI call at page load or add an automatic chat takeover.

## First slice
- Start only on an editable, scoped Date draft; render one small right-bottom
  button with the approved `danduriAI` mark, clear 48px target, not over
  the save button or bottom tabs. Open a dismissible accessible sheet over
  the current editor; messages + sticky composer + waiting/error + one
  change preview and Cancel/Apply. Avoid extra menus and no fake replies.
- Use the existing approved zero-cost provider if available and its
  server-side authenticated access, per-account quota, rate limiting,
  strict response schema and cooldown. Otherwise deterministic local
  navigation/filter assistance or an honest unavailable message: no paid
  fallback, no global subscription change. Current course endpoint
  supports Gemini when configured, otherwise deterministic nearby; actual
  deployment/provider eligibility must be checked without exposing keys.
- Resolve public candidates independently from the trusted local/server
  catalog. `assistant-draft.js` is pure.
  Pass an independent ID-only canonicalizer for strict OSM/SEMAS IDs, not model output. Give the session a monotonically increasing editor/account epoch, increment on any edit/undo, navigation, close or account change; a single accepted application expires it. Curated non-OSM/non-SEMAS IDs require a separately verified allowlist before support. Send only its
  `context` to the trusted backend plus user-typed request when submitted.
  Model input is minimized to categories/verified public candidate IDs
  and necessary verified names from the server. Do not send account/space
  IDs, private title/note, photos, location, home, private saved names,
  browser DOM/screenshot or transient Kakao provider data. Chat history
  should be memory-only and bounded (e.g. last 4 turns, 200 chars/request);
  no server storage of chat unless separately requested.
- Model returns an allowlisted proposal: replace(slot,candidateId),
  insert(slot,candidateId), or move(slot,to), or asks a clarification.
  No deletes, direct DB writes, arbitrary code/URL/DOM commands, automatic
  sharing, invented places/prices/hours. Backend re-verifies IDs; client
  `propose` generates a preview; explicit Apply calls `confirm` with
  the latest account-scoped draft and revalidates current item/revision.
  It returns a new local draft only; call existing local draft writer
  after confirmation, reopen editor without losing unsaved fields.
  Existing final save is always deliberate. If changed/stale, ask again.
- Add actual browser 320/390/WebKit and native bridge guard tests: keyboard,
  scroll, Back/cancel, stale response after account or draft change,
  duplicate apply, private data absent from payloads, provider offline/
  quota, exact one call per submit, no mutation from preview alone, and
  existing local draft resume and manual edit still work.
- Future weather: KMA free short-term forecast, district-level fixed public
  grid (no GPS), cache and verified issue timestamp; request only when
  relevant, missing key/offline = ordinary recommendation without weather.
  API key only in Render/local secure config after service activation.
  Keep separate from first assistant slice.

## Conversation controller
`assistant-chat.js` now provides a bounded, abortable multi-turn controller
and escaped semantic chat renderer; `pocket.css` supplies
minimal mobile layout. The CSS now lives in shared/together/pocket.css. `ask` receives only explicit message + bounded last four
turns + minimized context. It must be the trusted capability-gated backend,
not an arbitrary URL. `applyDraft` is a synchronous, local-only writer
rechecking item/revision; return true only after successful local write.
After one confirmed edit the session expires/closes; opening the assistant
again creates a new epoch for the updated draft. Do not persist the
conversation or preview; close/cancel aborts transport and invalidates it.
