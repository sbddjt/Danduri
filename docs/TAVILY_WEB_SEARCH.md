# Optional public web source search
Backend commit 3a8319a and the reviewed child were verified with Python 3.12.16/httpx 0.28.1:
9 transport + 10 actual FastAPI/SQLite fixtures, and 75 related tests in total (after review fixes).
The existing CI dependency pins and browser/Android are separate gates.
No live Tavily query or real account was used.

## Configuration
Save server-only DANDURI_TAVILY_API_KEY; no key in frontend or chat.
Keep DANDURI_TAVILY_SEARCH, DANDURI_TAVILY_FREE_CONFIRMED and
DANDURI_TAVILY_PAYG_OFF_CONFIRMED unset/0 until reviewed integrated UI and CI.
All three must equal 1 and the key must be valid. The existing worker readiness capability advertises only a nonsecret webSearch:true field when configured and storage is available; otherwise the optional chat CTA stays hidden. These flags are operator
attestations that Researcher Free (1000 credits/month) and pay-as-you-go OFF
have been verified in the account. No paid fallback, no automatic retries.
Hosted Render requires existing DANDURI_DATABASE_URL (durable PostgreSQL);
never fall back to ephemeral files. No new hosting expenses.

## API and privacy
POST /v1/tavily-search (same-origin HTTPS signed session only).
Exact preview payload:
`{"mode":"preview","district":"마포구","category":"cafe","consent":true,"consentVersion":1}`
returns local canonical query and an expiring preview ticket, without service request.
Only explicit confirmation can send same payload with mode=search and ticket.
Tickets bind intent/session/account, expire in 180 seconds and are one-use.
Strict Seoul 25 district + category allowlist (restaurant, cafe, activity,
exhibition, performance, event), no free text, coordinates, exact time/budget,
private records, account identifiers or history transmitted. Tavily may retain
queries for service improvement and use third-party indexes. Separate optional
consent required every search; exact outgoing query displayed before sending.
A response includes only query, status and short untrusted Source cards
(title, URL, snippet). No source site is automatically visited. No map/plan
writes, no provider-generated facts or coordinates. Results are not confirmed
currently open; check linked publisher. Use an independent app map search,
not extraction or reuse of Kakao/Naver map data. Future automatic matching
must use verified canonical public catalog with disambiguation, not web IDs.

Limits: SQLite BEGIN IMMEDIATE or PostgreSQL advisory transaction lock reserves
before transmission, global 2/min, 20/day UTC, 10/seat/day UTC, 800/rolling 31d,
one global 45s lease. Attempts retain only timestamp, hashed seat and hashed
one-use ticket, pruned beyond 31d. No refunds or retries. Unexpected accounting
or credit rejection persists a halt; operator reviews provider/dashboard and
durable quota record before a separately approved reset. No reset endpoint.
Bounded HTTP timeout/response, no redirects, explicit search depth basic,
one credit expected, strict types, no images/raw answer. Static error labels.
404 disabled; 403 origin/scope/expired; 422 invalid fields/consent; 429
quota/busy/duplicate/rate-limited; 503 credit/transport/storage/malformed etc.
Backend never automatically enables a key.

Official references:
https://docs.tavily.com/documentation/api-reference/endpoint/search
https://help.tavily.com/articles/8298987937-billing-credits-usage-limits
https://help.tavily.com/articles/5880393096-permitted-use-customer-applications
https://help.tavily.com/articles/4025347510-displaying-publishing-output
https://www.tavily.com/privacy
https://www.tavily.com/terms
https://www.tavily.com/acceptable-use-policy

The mocked conversation fixture also checks one explicit preview/send and late response rejection after new chat, logout, seat change, consent revoke and tab navigation. Standalone offline mobile smoke includes 320/390 px web cards and tap bounds; generation only was checked in cloud because Chromium/WebKit executable binaries were absent. Do not treat this as measured browser layout.

Combined merge: first parent 896150d (plain-reply recovery), second parent 59c4845 (reviewed search). Only generated bundle/manifest conflicted; both regenerated from merged source. Plain-response recovery retains proposal none, even for search-shaped input. Later v3 app-owned fallback may show a separate public-search CTA only under the bounded intent rules below; it cannot call a provider without explicit user confirmation.

Versioned v3 offer: when available, readiness includes webSearchVersion:1, and only a client explicitly negotiating this bit on v3 requests receives the offer_web_search model action. Older clients keep their exact action vocabulary. Plain model fallback is always none; independently validated app-owned fallback is limited to displaying a CTA, never executing an action or searching. The model can offer search for current public exhibitions/events without claiming to have searched. Explicit selection, disclosure, preview, confirmation, quota, scope and typed public intent are unchanged.

Public app-owned fallback (v3): a compact explicit public region/category expression or clear lookup request can expose a separate web search CTA after a real model reply (or a recoverable failed reply), without claiming results were found. Only allowlisted district/category enums survive a short scoped affirmative follow-up. Unrelated/evaluative chat clears it. No raw conversation is used as a Tavily query, no consent carries over, and the same preview/confirmation/quota gates apply.

Optional review-related preference: none/default preserves the old request and v1 MAC. Reviews selects one public query of the form 서울 {district} {category} 방문자 후기 추천, with a distinct MAC binding. The user chooses the option, sees the full query and confirms separately; never append chat. A basic query still costs one credit and shares existing quotas. Result order, snippets or mentions are not review counts, ratings, or verified popularity ranking. No Naver/Kakao map data repurposing or new paid API; publisher sources linked for manual confirmation. Independent app map search remains user-initiated; exact official event candidate checks are unchanged. Tavily parameters and terms: https://docs.tavily.com/documentation/api-reference/endpoint/search and https://help.tavily.com/articles/8298987937-billing-credits-usage-limits.

Combined release: the typed model and restricted app fallback both start with the general-web default, and neither infers a review preference or carries consent. The person explicitly chooses reviews and confirms the v2-bound public query.
