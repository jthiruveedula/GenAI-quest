# Security Review — GenAI Quest

**Reviewer role:** Security reviewer (read-only audit; this report is the only file written).
**Scope reviewed:** `src/**`, `index.html`, `public/404.html`, `vite.config.ts`, content loading and schemas, `package.json` / `package-lock.json`, `.github/workflows/ci.yml`, the sound module, the service-worker configuration, and the BYOK design in `docs/architecture.md` §10.
**Out of scope per brief:** the known P0 render-loop at the player/lab seam.
**Threat model:** a public, static, local-first web app. There is no account, server-side learner record, payment flow, or shared/demo API key in the shipped code. The realistic attackers are therefore: (1) a crafted share link sent to a victim, (2) a crafted progress file a victim is persuaded to import, (3) malicious or compromised future content/dependencies, and (4) supply-chain compromise of CI. A learner editing their own browser storage to cheat is not treated as a privilege-boundary breach, because no server or other user trusts that state.

## Verdict and counts

| Severity | Count |
|---|---:|
| Critical | 0 |
| High | 0 |
| Medium | 2 |
| Low | 7 |

**Bottom line:** I found **no XSS sink and no global prototype-pollution path** in the shipped app. The one issue I would fix before a public release is **M-01**, the incompletely validated share-link snapshot: a crafted link can crash/freeze the card route even though the decoder's own contract says malformed input must never do that. **M-02** is not a defect in shipped code — BYOK is not implemented — but it should be a blocking checklist for the future BYOK task.

`npm audit` could not be completed in this review environment: the npm audit endpoint returned HTTP 403 (`policy_denied`) before returning vulnerability data. That is an evidence limitation, not a clean bill of health for the dependency tree; see L-05.

---

## Medium findings

### M-01 — Share-link snapshot validation is shallow and unbounded; crafted `?s=` payloads can crash or freeze `/card`

**Evidence**

- `src/routes/CardPage.tsx:50-54` takes the attacker-controllable `s` query parameter and passes it directly to `decodeChartSnapshot`.
- `src/features/card/chart-model.ts:373-381` base64-decodes with no maximum encoded length, decoded length, world-row count, or string-length limits.
- `src/features/card/chart-model.ts:393-427` (`saneModel`) validates the top-level scalar fields and each world row, but for the nested artefacts it checks only `isRecord(m.artefacts)` at line 409. It does **not** validate `tokenSplit`, `samplingShape`, `bossRecall`, or the element types of `contourPaths`, and then returns the input with a TypeScript cast at line 427.
- The renderer trusts those unvalidated shapes: `src/features/card/ChartSvg.tsx:188-193` calls `split.tokens.length` / `split.tokens.map(...)`; lines 233-246 call `shape.entries.slice(...)`, `entry.token` string helpers, and `entry.probability` arithmetic/`toFixed`; lines 259-260 call `recall.score01.toFixed(...)`. A payload whose top level passes but whose `artefacts.tokenSplit.tokens` is a string/object, whose `samplingShape.entries` is not an array, or whose `bossRecall.score01` is a string reaches these calls with the wrong type and throws during render. There is no error boundary in `src/` to contain that failure to the card.
- The same missing bounds let a payload carry an arbitrarily large `worlds` array or path/string fields, turning the card into a large-DOM / long-render denial of service for anyone who opens the link.

This contradicts the decoder's documented contract at `src/features/card/chart-model.ts:430-434`: malformed input should fall back to the visitor's own chart, “never a crash.” It is **not** an XSS finding — React escapes the text that does render — it is a remotely deliverable availability/integrity failure on the card route. The victim's saved progress is not modified by this path.

**Concrete fix**

1. Put hard caps in `decodeChartSnapshot` before decoding (for example: encoded payload ≤ 32 KiB, decoded JSON ≤ 32 KiB, `worlds.length ≤ 6`, each string ≤ 256 chars except path data ≤ 8 KiB, `contourPaths.length ≤ 4` with every element a string).
2. Replace the cast in `saneModel` with a complete validator for `ChartModel`, including nullable artefacts:
   - `tokenSplit`: `text`, `sourceLabel`, `levelTitle` strings; `tokens` an array of bounded strings.
   - `samplingShape`: `prompt`, `levelTitle` strings; `entries` a bounded array of `{ token: string, probability: finite number in [0, 1] }`.
   - `bossRecall`: `worldTitle`, `territoryName` strings; `score01` finite in `[0, 1]`; `grade` one of the known grade literals or null.
   - numeric summary fields finite and non-negative; `routeInk` in `[0, 1]`.
3. Add hostile-fixture tests: wrong-type artefacts, non-string contour entries, oversized payload, thousands of world rows, and out-of-range probabilities must all return `null`, not throw.

### M-02 — BYOK design has the right core, but four implementation guardrails are not yet specified (future-work gate)

**Evidence**

- The core design is sound: `docs/architecture.md:479-482` requires the key to live in React ref/context memory only, never in web storage/IndexedDB/URL/logs; calls go directly from the browser to the chosen provider; output is never graded; no shared key ships; and no key, prompt, or response is written to progress storage.
- Consistent with that, there is **no BYOK implementation in `src/` today** (no BYOK module, key state, or provider call), so this is not an exploitable defect in the current build.
- The design does not yet state four controls that decide whether the implementation is actually safe:
  1. **No fixed endpoint allowlist / no ban on custom base URLs.** Line 480 says “the provider the learner picked,” but does not explicitly say the hostname/path must come from a hard-coded provider table. If a future UI lets a user paste an arbitrary “OpenAI-compatible base URL,” a learner can be socially engineered into sending their key to an attacker's server.
  2. **No untrusted-response rendering rule.** Provider output is attacker-influenceable text (prompt injection, compromised provider, malicious model output). The design does not state that responses must render as plain text only — never HTML/markdown-with-HTML, never auto-followed links, never tool/action execution.
  3. **No XSS precondition.** An in-memory key is still readable by any JavaScript running on the origin. The design does not make “no third-party runtime scripts/analytics, no HTML sink, dependency review” an explicit BYOK launch gate, nor does it address key material lingering in a bfcache/page-lifecycle snapshot or in-flight requests after “Forget key.”
  4. **No transport hygiene detail.** It does not explicitly require HTTPS-only fixed endpoints, the key in an `Authorization`/`x-api-key` header only (never a query string, where it would land in URLs/logs), and no key/prompt/response in error reporting or console logging.

**Concrete fix (add to architecture §10 before M3-T6 is built)**

- Provider table is hard-coded in code: `{ id, label, httpsOrigin, path, authHeaderName }`. No user-editable base URL in v1. Reject redirects to a different origin.
- “Forget key” clears the ref, aborts in-flight BYOK requests, and clears rendered BYOK output; `pagehide` also clears it. State plainly that memory-only reduces persistence risk but is **not** a boundary against same-origin XSS or a malicious browser extension.
- BYOK responses render through React text nodes only. No markdown HTML, no `dangerouslySetInnerHTML`, no automatic linkification/navigation, no downloads generated from raw model output without an explicit user action.
- Add a pre-ship checklist: strict Content-Security-Policy if the hosting setup allows it (or a documented GitHub Pages limitation), zero third-party runtime scripts, key never in URL/query, per-provider CORS verified, and a test that greps storage/URL/console sinks for a canary key after a full BYOK session.

---

## Low findings

### L-01 — Progress import has no size or collection bounds (local denial of service / quota exhaustion)

**Evidence**

- `src/features/profile/ProfileSections.tsx:349-356` reads the whole selected file with `file.text()`; the file input at lines 394-404 checks only the file extension/MIME accept list, not `file.size`.
- `src/storage/progress.ts:844-847` `JSON.parse`s the entire string with no length cap, and `normalizeProgress` then walks every record/array the file contains (for example `src/storage/progress.ts:329-337`, `386-405`, `408-440`) with no maximum entry counts or string lengths.

A multi-hundred-megabyte or many-million-entry “progress” file can freeze/crash the tab during read/parse/normalisation, or produce a normalised object large enough to burn the localStorage quota. Exploitation needs a victim to choose the file, so this is a local/social-engineering DoS, not a remote compromise.

**Concrete fix:** reject `file.size > 1 MiB` in the UI and `json.length > 1 MiB` inside `importProgress` (defence in depth — the store must not trust its caller). In the normaliser, cap collection sizes to the game's real domain (54 level states, 6 bosses/worlds, a bounded badge/hint/Leitner set) and cap individual strings (IDs, dates, tags) to a few hundred characters.

### L-02 — Normaliser record construction mutates prototypes for `__proto__` keys (local, not global pollution)

**Evidence**

- The normaliser builds plain object literals and assigns attacker-controlled keys into them: levels at `src/storage/progress.ts:331-335`, badges at lines 388-392, hints at lines 398-403, Leitner entries at lines 410-437, and Survey Kit worlds at lines 455-458. The v0 migration does the same at lines 511-526.

I verified the important negative first: **this does not pollute `Object.prototype`** — there is no recursive merge and no `Object.assign` of attacker data anywhere in `src/`, so `{}['__proto__']` attacks do not reach the global prototype through this code. What plain assignment *does* do is invoke the `__proto__` setter on the newly built record: a `levels.__proto__` entry replaces that record object's prototype with the supplied level-state object instead of creating an own property, and a `badges.__proto__` entry is silently dropped (a string is not a valid prototype). The result is a malformed in-memory record whose prototype is attacker-shaped and whose entry disappears on the next `JSON.stringify` — an integrity/robustness bug in the trust boundary, with confusing downstream lookup behaviour as the ceiling.

**Concrete fix:** allowlist record keys at the boundary (level IDs `^w[1-6]-(l[1-8]|boss)$`, the six world IDs, known badge/concept patterns) and explicitly reject `__proto__`, `constructor`, and `prototype` as keys; or build these records with `Object.create(null)` and convert once at the end. Add regression tests importing saves whose `levels`, `badges`, `hintsUsed`, `leitner`, and `surveyKit.equippedByWorld` contain `__proto__` keys, asserting `Object.prototype` is untouched **and** the resulting records have the expected own keys/prototype.

### L-03 — Normaliser accepts out-of-domain numbers and strings; extreme XP can overflow into a corrupt save

**Evidence**

- `src/storage/progress.ts:322` accepts any finite non-negative `xp` / `lifetimeXp` (up to `Number.MAX_VALUE`).
- `src/storage/progress.ts:298` accepts any finite non-negative `bestScore01` — including values far above 1, despite the field's `01` contract. Attempts, streak counters, dates, and free-form strings are similarly uncapped (dates are accepted as any string, e.g. lines 326-327, 376).
- The overflow chain is concrete: an imported save with `lifetimeXp` near `Number.MAX_VALUE` passes validation; the next XP award adds to it and produces `Infinity`; `JSON.stringify` serialises `Infinity` as `null`; the next load then rejects the save and falls back/quarantines. Lesser versions render impossible values (e.g. a boss recall above 100%).

Impact is local game-state integrity and self-inflicted/socially-imported save corruption — no other user or server trusts this state — hence Low.

**Concrete fix:** enforce domain ranges in the normaliser: `bestScore01` clamped/rejected outside `[0, 1]`; XP and counters capped at a generous domain maximum far below `Number.MAX_SAFE_INTEGER` (e.g. 10,000,000) and required to be safe integers where they are counts; dates must match `YYYY-MM-DD` / ISO timestamp shape; string fields length-capped. Add a boundary test at the cap and an “award after max import does not corrupt the save” test.

### L-04 — Share snapshot carries the full internal seed, disclosing more progress detail than the visible chart

**Evidence**

- `src/features/card/chart-model.ts:135-143` builds `seed` as `gq-chart:<exact progress.createdAt>:<lifetimeXp>:<levelId>:<bestScore to 3 decimals>:<attempts>` for **every** level in the save.
- The full model — including that seed — is placed in the model at lines 341-355 and base64url-encoded into the share link by `encodeChartSnapshot` (lines 384-387). The visible chart only prints a truncated seed (`src/features/card/ChartSvg.tsx:282-283`), but anyone with the link can decode the payload and recover the exact save-creation timestamp plus per-level scores and attempt counts, including levels the chart itself only summarises.

This is user-initiated sharing of low-sensitivity learning data, so Low — but it silently shares more than the picture the user reviewed.

**Concrete fix:** do not put the raw seed in the snapshot. Encode a short display fingerprint instead (for example the first 10–12 characters of a SHA-256 of the seed, computed before encoding), or drop `seed` from the share model entirely and keep it only in the locally built model. The coastline/contour paths are already in the snapshot, so rendering a shared chart does not need the seed.

### L-05 — Dependency posture is reputable but not continuously verified; `npm audit` was blocked in this environment

**Evidence**

- Direct dependencies (`package.json:2-32`) are mainstream, actively used projects (React, Vite, React Router, Tailwind, Motion, AJV, Vitest, Playwright) — I found **no sketchy, typo-squatted, git-URL, `file:`, or link-style dependency**, and every package in `package-lock.json` resolves from `registry.npmjs.org` with an integrity hash.
- The one 0.x direct dependency, `@huggingface/tokenizers@^0.2.0` (`package.json:4`), is Hugging Face's official package (Apache-2.0) and, per `src/labs/tokenizer/tokenizerEngine.ts:57-76`, it only loads the two tokenizer JSON files bundled under `public/tokenizer/` — no remote model download.
- However: there is no Dependabot/Renovate config under `.github/` and no audit/dependency-review job in `.github/workflows/ci.yml`, so nothing automatically surfaces a newly disclosed vulnerability in the 589-package lockfile tree. My attempt to run `npm audit` here failed with the registry endpoint returning HTTP 403 `policy_denied`, so I cannot honestly report the tree as vulnerability-free.

**Concrete fix:** enable Dependabot (npm + GitHub Actions ecosystems, weekly) and add a CI `npm audit --audit-level=high` (or OSV/dependency-review on PRs) job in an environment where the audit endpoint is reachable. Treat the transitive `glob@11.1.0` deprecation notice pulled in by `workbox-build` as a watch item to clear on the next Workbox upgrade, not as a confirmed vulnerability.

### L-06 — Content URL rules allow deceptive HTTPS URLs, and the runtime loader only shallow-checks content

**Evidence**

- Current shipped content is clean: every `goDeeper` URL in `content/worlds/world-01-foundations/*.json` is an `https://arxiv.org/abs/…` link, and the only external anchor renderer, `src/pages/LevelPlayerPage.tsx:435`, uses `target="_blank" rel="noreferrer"`.
- The defence for *future* content is thin: `schemas/level.schema.json` (`definitions.source.url`) requires only the pattern `^https://\S+$`. That accepts credential-embedded and host-confusing forms such as `https://arxiv.org@attacker.example/…`, bare IP hosts, and URLs with embedded credentials. `scripts/check-links.mjs:69-74` checks protocol and a localhost/RFC-1918 prefix list, but not userinfo, IP-literal hosts, or an allowlist of source hosts.
- At runtime, `src/content/loader.ts:82-93` (`parseLevel`) checks only `schemaVersion` and the presence of required keys, then casts to `Level`. Full AJV validation is a build-time step; that is acceptable while content is repo-controlled and CI-gated, but the cast means a malformed content file that bypasses CI fails as confusing runtime behaviour rather than a clean content error.

**Concrete fix:** in the schema/checker, parse each source URL and reject `username`/`password`, IP-literal hosts, and non-allowlisted hosts for `goDeeper` (arXiv and official-doc/spec hosts the curriculum actually uses); keep the runtime loader as-is only if CI validation is a hard release gate — otherwise add a dev-mode deep validation using the same schemas.

### L-07 — Online link checker follows redirects without re-validating the destination (tooling only)

**Evidence**

- `scripts/check-links.mjs:72-74` rejects localhost/RFC-1918 **literal prefixes** on the original hostname only (it does not cover `0.0.0.0/8`, `169.254.0.0/16`, IPv6 loopback/ULA, trailing-dot or decimal/octal IP forms, or DNS names that resolve to private addresses).
- `scripts/check-links.mjs:81-86` then fetches with `redirect: "follow"` and never re-checks where the redirect lands.

This affects only the manual/scheduled `--online` tool, not the shipped app and not the default CI path (which runs the offline checks), so it is a Low SSRF-adjacent hardening item for wherever that tool runs.

**Concrete fix:** use `redirect: "manual"` and re-run the full host validation on each redirect target (max ~3 hops), and validate the final resolved destination before fetching; or run the online checker only in an egress-restricted environment.

### L-08 — CI actions are pinned to mutable major tags (deploy permissions themselves are least-privilege)

**Evidence**

- Workflow defaults are good: `.github/workflows/ci.yml:16-17` sets top-level `permissions: contents: read`, and the deploy job at lines 120-125 runs only on a published `v*` release, requires the build and e2e jobs, and scopes its own token to `pages: write` + `id-token: write` with the `github-pages` environment at lines 126-128. I found no secret usage, no `pull_request_target`, and no write permission outside the deploy job.
- The residual risk is pinning: every action is referenced by a mutable major tag — `actions/checkout@v4`, `actions/setup-node@v4`, `actions/upload-pages-artifact@v3`, `actions/deploy-pages@v4` (for example lines 28-29, 94, 132). A re-pointed or compromised tag would run inside a workflow whose deploy job holds Pages/OIDC permissions.

**Concrete fix:** pin all actions to full commit SHAs (with the version in a trailing comment) and let Dependabot's GitHub Actions ecosystem keep them current. As defence in depth, confirm the `github-pages` environment and the repo's tag rules restrict deployment to protected `v*` tags — that setting lives in GitHub repo settings and cannot be verified from the code.

---

## Classes audited and found clean

- **XSS — clean.** A full search of `src/`, `index.html`, and `public/` found **no** `dangerouslySetInnerHTML`, `innerHTML`/`outerHTML`, `insertAdjacentHTML`, `document.write`, `eval`, `new Function`, or `srcDoc`. Content blocks render as React text (`src/components/player/ConceptBlocks.tsx`), grader feedback and learner JSON submissions are rendered as text, and the shared-chart SVG is built from React elements (text is escaped by React; the PNG path serialises that already-escaped DOM — `src/features/card/chart-actions.ts:24-56`). The inline SPA-fallback scripts (`index.html`, `public/404.html`) only manipulate `location`/`history` on the same origin and never write HTML.
- **Global prototype pollution — clean** (see L-02 for the narrower local-prototype mutation that does exist). No recursive merge, no `Object.assign` on attacker data, and the storage normaliser rebuilds every record field-by-field (`src/storage/progress.ts:320-490`).
- **Save import/export boundary — substantially sound.** `importProgress` (`src/storage/progress.ts:844-866`) checks the envelope `app`/`kind`, rejects future storage versions, runs the migration chain into `normalizeProgress`, and backs up the current save before replacing it. Export is a plain JSON download; nothing is uploaded anywhere. The gaps are the bounds/domain issues in L-01/L-03, not the envelope design.
- **External links (current content) — clean.** One external renderer (`src/pages/LevelPlayerPage.tsx:435`), `target="_blank" rel="noreferrer"` (which also implies `noopener` in modern browsers); all current URLs are HTTPS arXiv links validated at build time. L-06 is about future-content validation, not a current bad link.
- **Sound module — clean.** `src/sound/sound.ts` synthesises three fixed recipes through one `AudioContext`; it is off by default (lines 27-41 summarise the enforced etiquette), creates/resumes the context only from unlock/fire calls, takes no user-controlled URLs, frequencies, or files, requests no microphone permission, and makes no network calls. The master gain is capped at 0.4.
- **Service worker scope — clean.** `vite.config.ts:23-27` sets manifest `start_url` and `scope` to `/GenAI-quest/`; the generated worker precaches only same-origin shell assets and the bundled tokenizer JSON (lines 55-68), the navigation fallback is the same-origin app shell, and runtime caching (lines 77-85) matches only `/GenAI-quest/assets/*.js|css`. No cross-origin URL is cached, and Hugging Face hosts are explicitly excluded from the navigation fallback (line 64).
- **Tokenizer data loading — clean.** `src/labs/tokenizer/tokenizerEngine.ts:57-76` fetches only the two same-origin files under `public/tokenizer/`; there is no remote model fetch anywhere in `src/`.
- **CI deploy permissions — clean** (see L-08 for the separate pinning issue). Top-level token is read-only; only the release-gated deploy job can write, and only to Pages/OIDC.
- **Secrets in the shipped app — clean.** No API keys, tokens, analytics IDs, or third-party runtime script origins exist in `src/`, `index.html`, or `package.json`. BYOK exists only as the design in `docs/architecture.md` §10 (see M-02).

## Release recommendation

1. Fix **M-01** (complete + bounded share-snapshot validation) before public release — it is the only finding with a remote, no-interaction delivery path (a link).
2. Land L-01/L-02/L-03 together as one storage-boundary hardening pass with the listed regression tests; they share the same two files.
3. Apply L-04 with the M-01 fix (same file, same snapshot format — version the snapshot if the shape changes).
4. Record M-02's four guardrails in `docs/architecture.md` §10 now, while BYOK is still unbuilt, and make them acceptance criteria for its task.
5. L-05/L-06/L-07/L-08 are backlog hardening; none blocks the release.
