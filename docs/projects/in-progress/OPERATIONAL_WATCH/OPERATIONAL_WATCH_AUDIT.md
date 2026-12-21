# OPERATIONAL_WATCH — Audit

## Cross-owner AI control integration — 2026-12-17 (IC-v2)

**Proposed interfaces:** IC-02/09. Shared research design: `tr-plugin-ai-safety:research/ai-control-integration-20261217.md` (SHA-256 `f4eb1188083a6fad1fa4992cba21f0324352a68176a0368a95728a4e4e49bf98`).

Partial observations and delivered alert do not establish agent receipt, stop, revocation or correction.


Audit Status: Complete

> **Project Prefix**: `OPERATIONAL_WATCH`
> **Repository**: `tr-plugin-operator-alerts`
> **Date**: 2026-12-07
> **Baseline Commit**: `e653b7f722b9f1bc8a9c5863a00c377d9914b4e8`
> **Node / Environment**: Gregorys-Mac-mini.local (macOS arm64)

---

## 1. Baseline Evidence

### 1.1 Automated Tests & Plugin Compliance
- Baseline `npm test` (`vitest run *.spec.mjs`) in the isolated checkout:
  - `auth-client.spec.mjs`: 3/3 passed
  - `alerts.spec.mjs`: 29/29 passed
  - `responder.spec.mjs`: 24/24 passed
  - `webpush.spec.mjs`: 6/10 passed in sandbox (4 loopback HTTP tests failed with `connect EPERM 127.0.0.1` inside the network-restricted sandbox; full Mac mini gate verification runs outside the sandbox).
- `total-recall code-quality plugin-check --json`: `{"ok":true,"errors":[],"warnings":[]}` (exit 0).
- Configured Mac mini quality gates (`total-recall code-quality config get --json`):
  - `plugin-compliance` (tier `fast`): `total-recall code-quality plugin-check`
  - `test` (tier `full`): `npm run test`

### 1.2 Installed Channel & Responder Configuration
- `total-recall alerts config` shows two configured delivery channels:
  - `os`: `{ "enabled": true }`
  - `telegram`: `{ "key_secret": "TELEGRAM_BOT_TOKEN", "to": "secret:TELEGRAM_ALLOWED_USERS" }`
- `total-recall alerts responder status --json` shows responder `enabled: true`, `allow_verified_deploys: true`, `max_per_hour: 4`, `cooldown_hours: 6`.
- `responder-run.mjs` already sets `priority: 'critical'` in `dispatchRequest` and delegates harness/model choice to `total-recall meta-harness route` without pinning harnesses or models.

### 1.3 Live Plugin Library & Six Target Domains
Verified via `total-recall plugin library --json` and live read-only CLI probes on `Gregorys-Mac-mini.local`:

| Domain | Verified Total Recall CLI | Live Baseline Observation |
| --- | --- | --- |
| Lesson Review | `total-recall lessons status --global` | Returns JSON (`paused`, `heldUntil`, `fixHoldPaths`, `queue: { pending, inProgress, failedCount, failedTasks }`, `operatorQuestions`). Observed `pending: 36`, `inProgress: 2`, `failedCount: 3`. |
| Metaharness stalls & dead-ends | `total-recall meta-harness active-sessions --json`, `meta-harness reviews --json`, `meta-harness usage-queue --json` | Live `active-sessions` contains stalled job `mxd17lbl-34501cf7`; `reviews` contains recent quota-failed review; `usage-queue` contains both archived legacy `canRetry: false` entries and recent active entries. |
| Auth & quota walls | `total-recall meta-harness quota --json`, `meta-harness status --json`, `auth status --json` | Live `quota` shows `codex: exhausted until 2026-12-12T00:26:59.000Z`, `claude: outside_routing_profile`, `agy: ready`. |
| Sustained capacity & Cloudroom | `total-recall meta-harness capacity-status --json`, `system-monitor capacity --json`, `cloudroom status --json` | Live `capacity-status` shows `saturated: true, loadPerCore: 1.317, verdict: "admit"`; live `cloudroom status --json` exited 1 with `ok: false, localCli.state: "error", error: "room-cli did not return usable status."`. |
| Project Manager campaigns | `total-recall project-manager status --json` | Live output reports `totals`, `statusCounts`, `jobCounts`, `campaign: { scope, startedAt }`, and per-repo `projects[]` including `waiting`, `canceled`, `on-hold`, `duplicate`, `invalid-folder`, and `operator-blocked`. |
| Git / checkout / closeout drift | `total-recall git fleet --json` | Live output reports per-node `repositories[]` (`dirty`, `unpushed`, `behind`, `diverged`, `staleStashes`, `abandonedWorktrees`, `worktrees`, `unmerged`, `errors`) and missing registered paths (`/private/tmp/vbr-brain-a`, `/private/tmp/vbr-brain-b`). |

---

## 2. Audit Findings

| ID | Severity | Finding | Evidence | Disposition |
| --- | --- | --- | --- | --- |
| OW-001 | P0 | No unified operational watch exists in `tr-plugin-operator-alerts` to monitor Lesson Review, Metaharness stalls/dead-ends, auth/quota walls, sustained capacity/Cloudroom issues, Project Manager stuck/narrowed campaigns, and git/checkout/closeout drift. | `plugin.json` declares only `telegram-replies` and `responder-reconcile` tasks; no `watch` command or module exists. | Implement `watch.mjs`, CLI `alerts watch`, and scheduled task. |
| OW-002 | P0 | No episode-based deduplication and auto-clearing lifecycle exists for recurring operational conditions. Static `eventId` values deduplicate forever and cannot re-alert after recovery, nor do they emit clear notices or archive resolved incidents. | `notify-core.mjs` `reserve()` permanently marks `(source, eventId, channel)` as `accepted`. | Persist episode state in SSSS (`watch-state.json`) with per-episode event IDs, sustained-check gating, auto-clear OS/Telegram notifications, and automatic `reviewIncident()` archival. |
| OW-003 | P1 | Probe failures in one domain must never falsely auto-clear active conditions in another domain, and transient single-check spikes in capacity/Cloudroom/queue-stall/unpushed-git must not page the operator. | Live `cloudroom status --json` exits 1 when degraded; `git fleet --json` exits 1 when errors are present even while returning valid JSON. | Parse valid JSON even on non-zero exit codes when structured status is returned, isolate per-domain errors, and require configurable consecutive hits (`sustainedRequired`) for noisy signals. |
| OW-004 | P1 | Alert Responder must submit responses at `priority: 'critical'` without pinning harnesses or models, and must never dispatch Metaharness to repair Metaharness itself, quota walls, or overloaded hosts. | `responder-run.mjs` sets `priority: 'critical'` and routes via `meta-harness route`; `responder.mjs` skips `meta-harness` quota/capacity titles; `source-context.mjs` blocks `meta-harness` owner resolution. | Verify and lock with explicit regression tests; set `respond: false` on meta-harness, auth/quota, capacity-hold, and intentional pause/hold watch alerts while enabling `respond: true` for verified-owner actionable failures. |
| OW-005 | P2 | `plugin.json` `reuse.commands`, `ui/chunks/`, `package.json` `files`, `skills/operator-alerts/SKILL.md`, and `README.md` must reflect the new `watch` operation and reused Total Recall plugin CLIs to keep plugin compliance and Home chunk coverage clean. | `plugin.json` `reuse.commands` currently lists only `ssss`, `auth`, and `meta-harness` dispatch commands; `ui/chunks/` has 12 chunks. | Update `plugin.json`, `package.json`, `ui/chunks/watch.md`, `skills/operator-alerts/SKILL.md`, and `README.md`. |

---

## 3. External Operator Gates
- **Commit, landing, and release/deploy**: Per checkout execution boundaries, commits and landing/release publication are performed outside this isolated worktree by the harness/operator after full Mac mini gate verification passes.

## Optional Wi-Fi coverage
Added optional Wi-Fi observation-coverage domain to canonical watch. 14/14 watch tests passed, including sustained/dedup/unknown/clear transitions, no identifier leakage, no responder. Existing default six domains unchanged.
