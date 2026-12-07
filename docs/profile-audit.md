# GitHub Profile Audit — jthiruveedula (2026-12-06)
Orchestrator synthesis of docs/research/repo-audit.md (verified against raw API JSON: 48 repos, 3 stars, 11 licensed).

## Headline
48 public repos, but the profile reads as volume, not depth. 37/48 have no license, 36/48 no topics, 13/48 no description. A single-day burst (Mar 18, 2026) created ~10 GenAI repos whose depth is UNCONFIRMED. Fix is curation + proof, not more repos: pin/feature 5-6, add eval numbers and demos, fill the fine-tuning hole.

## Classification (recommendations only — no visibility changes made or auto-planned)
- **Showcase (10):** agentkit, agent-memory-mcp, openclaw-gemma-pro, multimodal-rag-pipeline, rag-pipeline-gcp-vertexai, llmops-evaluation-framework, jthiruveedula.github.io, genai-data-platform, LLM-SQL-Agent, snowflake-to-bigquery-migration-toolkit
- **Needs polish (20):** mostly Mar-Jul 2026 GenAI/data repos missing license/topics or with thin descriptions. Polish = README (what/why/quickstart/screenshot/architecture) + topics + MIT license, via PR per repo in Phase 2.
- **Archive-candidate (18):** all pre-2021 learning/scratch repos (2018-2020). Jagadeesh decides; nothing will be archived by the agent team.
- **Make-private-candidate (0):** no evidence of secrets/sensitive content in API metadata.

## Gen AI gaps vs a senior Gen AI architect portfolio
| Area | State |
|---|---|
| RAG | Strong count (6+), weak proof — no eval scores, reranking/chunking comparisons, or live demos surfaced |
| Agents | Strongest area (7 repos) |
| MCP | Thin — 2 repos, no client/tutorial/multi-server example |
| Evals | Gap — 2 repos name it, no published results/datasets/regression gates |
| Fine-tuning / LoRA / quantization | **Missing entirely — largest gap** |
| LLMOps | Nominal — 2 repos, single-batch origin, depth UNCONFIRMED |
| Guardrails / prompt-injection | Gap — 1 mention only |

## GenAI Quest decision
**Create new repo `genai-quest`.** No existing repo fits (genai-data-platform: Astro, data-platform syllabus, no game mechanics). Link Quest from genai-data-platform + portfolio. Creation is BLOCKED on GitHub re-auth (token 401).

## 3 follow-up projects (pitched, NOT built)
1. **EvalGate** — LLM eval & regression CI as a GitHub Action: golden-dataset evals on every PR to a RAG/agent repo, score diffs, merge blocked on regression. Dogfoods on his own RAG repos.
2. **LoRA Lab** — reproducible LoRA fine-tune of a small open model on SQL-dialect migration (reuses LLM-SQL-Agent), before/after evals, GGUF/AWQ quantization comparison, GCP cost accounting. Closes the zero-coverage gap.
3. **MCP Toolbelt** — 3-4 hardened production MCP servers for data engineering (BigQuery cost/schema, dbt docs, data-quality) with auth, tracing, and a prompt-injection defense test suite.

## Unconfirmed (needs per-repo reads before featuring claims)
README quality for 47 repos; code depth of the Mar 2026 batch; demo links inside READMEs.
