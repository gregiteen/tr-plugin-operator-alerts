# OPERATIONAL_WATCH — Product Requirements Document (PRD)

## Cross-owner AI control integration — 2026-12-17 (IC-v2)

**Proposed interfaces:** IC-02/09. Shared research design: `tr-plugin-ai-safety:research/ai-control-integration-20261217.md` (SHA-256 `f4eb1188083a6fad1fa4992cba21f0324352a68176a0368a95728a4e4e49bf98`).

Scope/source revision/freshness/unknown; distinguish alert, independently authorized stop, observed enforcement/residual effects. Dedup cannot suppress changed/cleared evidence.


> **Project Prefix**: `OPERATIONAL_WATCH`
> **Derived From**: [OPERATIONAL_WATCH_AUDIT.md](OPERATIONAL_WATCH_AUDIT.md)
> **Date**: 2026-12-07

---

## 1. Objective
Provide deduplicated, auto-clearing OS and Telegram operational alerting inside `tr-plugin-operator-alerts` by reusing verified Total Recall plugins (`lessons`, `meta-harness`, `auth`, `system-monitor`, `cloudroom`, `project-manager`, `git`), while ensuring Alert Responder submits autonomous repair jobs at `priority: 'critical'` without pinning harnesses or models.

---

## 2. Requirements

| Req ID | Audit Ref | Requirement | Acceptance Criteria |
| --- | --- | --- | --- |
| R-001 | OW-001 | **Lesson Review monitoring**: Detect Lesson Review pauses (`paused: true`), active holds (`heldUntil` in the future), workspace fix holds (`fixHoldPaths.length > 0`), and sustained queue stalls or elevated failures (`pending > 0 && inProgress === 0` or `failedCount >= threshold`). | Pure evaluator and `alerts watch --domains lesson-review` emit deterministic conditions for each state and clear when resolved. |
| R-002 | OW-001 | **Metaharness stalls & dead-ends**: Detect stalled active sessions (`status: 'stalled'` or stale `observedAt`), stalled/quota-blocked reviews, and non-archived recent `canRetry: false` failed usage-queue dead-ends. | Evaluators filter out archived legacy rows, flag active dead-ends and stalls, and never dispatch Metaharness to repair itself (`respond: false`). |
| R-003 | OW-001 | **Auth & quota walls**: Detect exhausted active/routed harnesses, total routing pool exhaustion (`critical`), unauthenticated installed harnesses, and degraded Auth plugin configuration. | Evaluators emit `critical` when zero routed harnesses are ready and `high` for individual exhausted/unauthenticated harnesses, without pinning harness names or models. |
| R-004 | OW-001, OW-003 | **Sustained capacity & Cloudroom issues**: Detect sustained host capacity holds/saturation/low disk (`meta-harness capacity-status` + `system-monitor capacity`) and sustained Cloudroom degradation (`cloudroom status` `ok: false`, unreachable/not-ready core, `localCli.state: 'error'`, or abnormal storage level). | Single transient checks stay `pending` without alerting; consecutive checks reaching `sustainedRequired` (default 2) fire one deduplicated alert; recovery auto-clears. |
| R-005 | OW-001 | **Project Manager stuck or narrowed campaigns**: Detect sustained stuck active campaigns (`running === 0` with `waiting > 0` or `ready > 0`), blocked/duplicate/invalid active projects, and narrowed campaign scopes (scope restricted while out-of-scope ready/in-progress work exists or narrower than prior recorded campaign scope). | Evaluator detects stuck and narrowed campaigns, tracks previous campaign scope in SSSS state, and auto-clears when unblocked or scope restores. |
| R-006 | OW-001, OW-003 | **Git / checkout / closeout drift**: Detect abandoned worktrees, diverged branches, missing registered paths, and sustained unpushed/behind closeout drift from `total-recall git fleet --json`. | Parses structured JSON even when `git fleet` exits non-zero; deduplicates per drift category; auto-clears when fleet returns clean. |
| R-007 | OW-002 | **Deduplicated, auto-clearing OS & Telegram alerts**: Deliver watch alerts to configured OS and Telegram channels (defaulting to `['os']` if neither is configured). Deduplicate active episodes so repeated runs never re-send. Auto-clear when a condition resolves by sending one clear notification (`respond: false`), archiving the incident via `reviewIncident()`, and advancing the episode counter for any future recurrence. | State persisted in SSSS (`watch-state.json`); repeated active runs return `deduplicated`; resolved conditions send one `Cleared:` notice and archive the incident; recurrence alerts under `ep<N+1>`. |
| R-008 | OW-004 | **Alert Responder critical priority & no model/harness pinning**: Preserve `priority: 'critical'` on all Alert Responder dispatches, never hardcode or pin harnesses or models in code, and only set `respond: true` on actionable verified-owner failures (never Metaharness self-work, quota walls, or capacity holds). | Unit tests assert `priority: 'critical'`, absence of pinned harness/model, and safe `respond` routing per condition. |
| R-009 | OW-005 | **Plugin manifest, CLI, schedule, chunk, and docs parity**: Expose `total-recall alerts watch [--dry-run] [--domains LIST] [--json]`, schedule `watch --json` in `plugin.json`, declare reused commands in `reuse.commands`, include `watch.mjs` in `package.json`, add `ui/chunks/watch.md`, and update `SKILL.md` and `README.md`. | `total-recall code-quality plugin-check --json` passes with 0 errors and 0 warnings; full `npm test` and Mac mini full gates pass. |

## Optional Wi-Fi coverage
Wi-Fi coverage monitoring is opt-in, informational only and must distinguish missing observation from network outage. Unknown/invalid evidence never clears an active incident.
