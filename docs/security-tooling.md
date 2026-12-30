# Security Tooling — Sonar / Black Duck-Class Coverage

Jagadeesh's rule: this codebase must be clean under industry-standard
security tooling — Sonar and Black Duck class. Black Duck itself is paid
enterprise software (per-seat, sales-led), so this repo wires the free
industry-standard equivalents that cover the same ground, and this file
maps them honestly.

## Tool mapping

| Enterprise tool | What it does | What this repo uses instead | Where |
| --- | --- | --- | --- |
| SonarQube / SonarCloud | Code quality + security hotspots (SAST-lite) | **SonarCloud** itself (free for public repos) | `sonar` job in `.github/workflows/ci.yml` + `.github/sonar-project.properties` — needs the one activation step below |
| Black Duck SCA | Software composition analysis: vulnerable / outdated dependencies | **Dependabot** (alerts + update PRs) + **`npm audit --audit-level=high`** CI gate | `.github/dependabot.yml`, `audit` job in `.github/workflows/ci.yml` |
| Black Duck / Fortify SAST | Static analysis for security flaws in first-party code | **CodeQL** (GitHub's SAST engine, `security-extended` queries) | `.github/workflows/codeql.yml` — results in the repo's **Security → Code scanning** tab |

## What is live right now (no action needed)

- **CodeQL** — runs on every push and PR to `main`, plus a weekly full
  re-scan (Mondays 06:17 UTC). Findings appear under the repo's Security
  tab. Zero findings is the bar; new findings should be fixed or triaged
  there, never ignored.
- **Dependabot** — weekly (Mondays) update PRs for both npm dependencies
  and GitHub Actions. Dependency *alerts* also need to be switched on once
  in the repo settings (Settings → Code security → Dependabot alerts) —
  GitHub usually enables this automatically for public repos.
- **npm audit gate** — CI fails if `npm audit` reports any **high** or
  **critical** vulnerability.
- **Pinned actions** — every third-party action in every workflow is
  pinned to a full commit SHA (with a version comment), so a compromised
  or re-pointed tag cannot silently change what CI runs. Dependabot's
  github-actions updates keep the SHAs current.

## The one step only Jagadeesh can do: activate SonarCloud

SonarCloud needs the repo linked under your own GitHub account — no one
else can do this for you. It takes about five minutes:

1. Go to **sonarcloud.io** and choose **Log in with GitHub**; sign in as
   `jthiruveedula` and authorize SonarCloud.
2. Click **+ → Analyze new project**, pick the **GenAI-quest** repository,
   and confirm. (For a public repo this is free.)
3. SonarCloud shows a token — copy it. Then in GitHub, open
   **GenAI-quest → Settings → Secrets and variables → Actions → New
   repository secret**, name it exactly **`SONAR_TOKEN`**, and paste the
   token.
4. Push any commit (or re-run the CI workflow from the Actions tab). The
   `SonarCloud scan` job detects the secret and starts scanning; until
   then it skips itself with a notice and never fails CI.
5. Check the first report on your SonarCloud project page and set the
   Quality Gate to the default "Sonar way" — new findings then show up on
   every PR.

`.github/sonar-project.properties` is already configured
(project key `jthiruveedula_GenAI-quest`, sources `src`, tests `tests`,
`dist/` and `docs/` excluded).

## Honest status notes (2026-12-06)

- **Local `npm audit`: pending verification.** Running `npm audit` from
  the build VM is blocked — the npm registry's audit endpoint returns
  `403 policy_denied` to this environment, so no local audit result
  exists yet and none is claimed. The CI `audit` job runs the same
  command on GitHub's runners, where the endpoint is reachable; the
  first CI run after this lands is the first real audit result.
- **CodeQL CLI is not installed on the build VM**, so there is no local
  CodeQL run either; the CodeQL workflow is the deliverable and its first
  run happens on the next push.
- SonarCloud organisation key in `.github/sonar-project.properties` is
  `jthiruveedula` (the default for a personal GitHub account). If
  SonarCloud shows a different organisation key during step 2 above,
  update that one line to match.
