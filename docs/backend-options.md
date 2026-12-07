# GenAI Quest — Backend Options (design only, do not build)

**Status:** Design document for an *optional later* upgrade. Nothing in this document is part of M1–M3 scope. The v1 product (`docs/architecture.md`) is a fully static PWA on GitHub Pages with progress in `localStorage`; it must remain fully playable if this backend is never built.
**Why it might exist one day:** three features are impossible or fragile on static hosting alone — (1) a shared-key/proxied live-model mode that doesn't require learners to bring their own key, (2) accounts that make progress survive device loss and iOS storage eviction without manual export/import, (3) an opt-in leaderboard. Each is a convenience, none is a learning requirement.

---

## 1. Decision triggers (build only when one is true)

| Trigger | Evidence required before building |
|---|---|
| Learners report progress loss | Repeated real reports of iOS-eviction or device-loss progress loss *despite* the install/persist/export mitigations in architecture.md §8.3 |
| Leaderboard demand | Learners actually finish worlds and ask to compare — measured by completion-card shares / issue requests, not assumed |
| Live-model mode demand | BYO-key mode (architecture.md §10) is used and learners without keys ask for a hosted equivalent |

If none triggers, the correct decision stays "no backend": zero hosting cost, zero accounts, zero learner data held — which is itself a marketed feature of v1.

## 2. Shape of the upgrade (if triggered)

Keep GitHub Pages as the frontend host. Add exactly two components, in this order, each independently shippable:

### Phase A — Serverless proxy (no accounts, no database)

A single serverless function set that forwards live-model calls for learners who opt in, so a shared, rate-limited demo key can exist server-side instead of in the client bundle (a key in a static bundle is public — never do that).

Candidate hosts (vendor-neutral comparison; pick at build time on free-tier limits, cold-start latency, and data-residency needs — do not pick now):

| Option | Shape | Notes |
|---|---|---|
| Cloudflare Workers | Edge functions + KV/Rate Limiting bindings | Generous free tier historically; no egress surprises; separate deploy pipeline from Pages |
| Vercel / Netlify Functions | Functions beside a mirrored frontend deploy | Convenient DX, but risks drifting the canonical host away from Pages — would need a deliberate migration decision |
| Supabase Edge Functions | Deno functions, pairs with Phase B auth/db | One vendor for both phases; heavier commitment |
| Cloud Run / Lambda (single function) | Container/function per cloud | Most portable, most ops work; fits Jagadeesh's GCP background if GCP is chosen deliberately |

Proxy contract:

- `POST /api/chat` — body: `{ provider, model, messages, maxTokens }` against a **server-side allow-list** of providers/models; response streamed through (SSE passthrough) so TTFT lessons stay honest.
- The proxy's own provider keys live only in the platform's secret store. Learner BYO keys are **never** sent to the proxy (they go browser→provider directly, as in v1).
- Abuse controls are the design, not an afterthought: per-IP + per-anonymous-session token budgets (e.g. a small daily token allowance), request-size caps, allow-listed models only (cheapest tier), automatic kill switch (a config flag that disables the proxy without a redeploy of the frontend), and cost alerting on the provider accounts. Anonymous + free + LLM proxy is an abuse magnet; if budgets cannot be enforced, Phase A does not ship.
- Grading never depends on the proxy (same rule as BYOK): all pass conditions stay on the deterministic simulated path.

### Phase B — Auth + synced progress + leaderboard (only with accounts)

- **Auth:** OAuth 2.0 / OIDC via GitHub (the audience already has GitHub accounts; it is also the portfolio context) as the first and initially only provider, through a managed auth service (e.g. Supabase Auth, Clerk, Firebase Auth — choose at build time; the design constraint is *managed*, because hand-rolling auth for a learning game is disproportionate risk). No passwords are ever collected or stored by GenAI Quest itself.
- **Progress sync:** the existing export envelope (architecture.md §6.5) *is* the sync payload — the client already produces and validates it. Sync = `PUT /api/progress` with the envelope on change (debounced) + `GET` on sign-in, last-write-wins per level record with `updatedAt` comparison, local save remains the offline source of truth. A signed-in learner on a new device imports from the server exactly as they would from a JSON file today.
- **Leaderboard (opt-in, off by default):** per R2's evidence, rank **artefacts, not raw XP**: boss scores and lab best-scores, shown as relative position ("3 points from the next rank above you"), never a single global XP table, and only among learners who explicitly opt in with a display name. World-completion counts may be shown; streaks are never ranked (ranking streaks punishes the forgiving-streak design).

Indicative data model (if a relational store is chosen):

```sql
users          (id uuid pk, github_id text unique, display_name text,
                leaderboard_opt_in boolean default false, created_at timestamptz)
progress       (user_id uuid fk, storage_version int, data jsonb,  -- the §6.5 envelope's data field, verbatim
                updated_at timestamptz, primary key (user_id))
boss_scores    (user_id uuid fk, world_id text, score01 numeric, passed_at timestamptz,
                primary key (user_id, world_id))
proxy_usage    (session_hash text, day date, tokens_in int, tokens_out int,
                primary key (session_hash, day))  -- Phase A budgets; hash, never raw IP
```

Storing progress as the versioned JSONB envelope (rather than normalising every field) is deliberate: the client's migration chain stays the single authority on save shape, and the server never needs a schema change when content evolves. Only leaderboard needs normalised columns, and it gets them via the separate `boss_scores` table written by the client at boss-pass time.

API surface (complete): `POST /api/chat` (A), `GET|PUT /api/progress`, `POST /api/boss-score`, `GET /api/leaderboard?world=<id>` (B). Everything else stays static.

## 3. Security & privacy requirements (non-negotiable if built)

- All learner data minimised: no prompts, lab inputs, or BYO keys are logged server-side; proxy logs keep token counts and timestamps only.
- Progress data is exportable and deletable by the learner from the same Profile screen (export already exists; delete = one authenticated endpoint + local reset).
- Secrets only in the platform secret store; nothing in the repo, nothing in the Pages bundle. Rate limits and the kill switch tested before launch, not after the first abuse bill.
- Privacy copy updated in plain language: what the server holds (progress envelope, optional display name, boss scores), what it never holds (keys, prompts), and that the game remains fully playable signed-out.
- Leaderboard display names are learner-chosen, moderated by a report/remove path, and never default to a real name or GitHub username without explicit consent.

## 4. Cost & operations sketch

Static frontend stays $0 (Pages). Phase A cost is dominated by proxied model tokens — bounded by the daily budgets above; the design target is "runs inside free tiers / a few dollars a month at portfolio scale, with hard caps that fail closed (proxy off) rather than fail expensive." Phase B at this scale fits managed free tiers for auth + a small Postgres. Operational additions if built: a second deploy pipeline, uptime/error monitoring on the two endpoints, and a data-retention note. These recurring costs — money and attention — are the real price, and the reason §1's triggers exist.

## 5. Migration path from v1

No learner migration is needed: v1 saves already export as the sync envelope. On first sign-in the client offers "upload this device's progress"; on first sign-in from a new device it offers "download your saved progress". The static game keeps working unchanged for signed-out learners forever — the backend is an enhancement layer behind feature flags (`backendEnabled` build-time flag + per-feature runtime checks), so it can be switched off without a frontend redeploy beyond a config change.

## 6. Explicitly not in this design

Payments/monetisation, social features beyond the opt-in leaderboard, teacher/classroom dashboards, analytics/telemetry (any future analytics requires Jagadeesh's explicit approval per the original spec), email, and native apps. Each would be its own design document and its own decision.
