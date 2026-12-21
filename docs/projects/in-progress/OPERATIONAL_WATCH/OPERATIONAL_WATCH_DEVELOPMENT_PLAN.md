# OPERATIONAL_WATCH — Development Plan

## Cross-owner AI control integration — 2026-12-17 (IC-v2)

**Proposed interfaces:** IC-02/09. Shared research design: `tr-plugin-ai-safety:research/ai-control-integration-20261217.md` (SHA-256 `f4eb1188083a6fad1fa4992cba21f0324352a68176a0368a95728a4e4e49bf98`).

Extend pure evaluator fixtures stale/unavailable/duplicate/clearance/failure; G2 stop observation, G3 scoped delivery. No real notification or activation.


> **Project Prefix**: `OPERATIONAL_WATCH`
> **Derived From**: [OPERATIONAL_WATCH_ARCHITECTURE.md](OPERATIONAL_WATCH_ARCHITECTURE.md)
> **Date**: 2026-12-07

---

## Phase 0: Audit & Specification
1. Record live baseline test, plugin-check, and six-domain CLI probe evidence in [OPERATIONAL_WATCH_AUDIT.md](OPERATIONAL_WATCH_AUDIT.md) (`Audit Status: Complete`).
2. Author [OPERATIONAL_WATCH_PRD.md](OPERATIONAL_WATCH_PRD.md), [OPERATIONAL_WATCH_ARCHITECTURE.md](OPERATIONAL_WATCH_ARCHITECTURE.md), this plan, and [OPERATIONAL_WATCH_PROJECT_TRACKER.md](OPERATIONAL_WATCH_PROJECT_TRACKER.md).
3. Register `OPERATIONAL_WATCH` in `docs/projects/README.md`.

## Phase 1: Operational Watch Engine (`watch.mjs`)
1. Implement structured JSON extraction (`parseCliJson`) supporting multi-line JSON and log-suffixed outputs even on non-zero CLI exits.
2. Implement pure evaluators for all six domains:
   - `evaluateLessonReview` (paused, heldUntil, fixHoldPaths, sustained stall / elevated failures)
   - `evaluateMetaHarness` (stalled active sessions, stalled/quota-blocked reviews, non-archived recent `canRetry: false` dead-ends)
   - `evaluateAuthQuota` (all-routed exhaustion, per-harness exhaustion/wallMessage, unauthenticated installed harnesses, degraded Auth plugin)
   - `evaluateCapacityCloudroom` (sustained host capacity hold/saturation/low disk, sustained Cloudroom unhealthy/CLI error/storage degradation)
   - `evaluateProjectManager` (sustained stuck campaigns, operator-blocked/duplicate/invalid projects, narrowed campaign scope detection)
   - `evaluateGitDrift` (abandoned worktrees, diverged branches, missing registered paths, sustained unpushed/behind drift)
3. Implement SSSS-backed watch state machine (`watch-state.json` via `PluginStateStore`) with:
   - Sustained consecutive-hit gating
   - Stable episode event IDs and deduplication
   - Domain-isolated auto-clearing (sends one `Cleared:` OS+Telegram alert with `respond: false` and calls `reviewIncident()`)
   - Campaign scope persistence for narrowed-campaign detection
4. Implement `runOperationalWatch()` orchestrating probes, evaluators, delivery (`sendNotification`), and state persistence, with injectable `exec`, `send`, `review`, and `now` hooks for deterministic testing.

## Phase 2: CLI, Manifest, Responder, UI Chunk, and Documentation
1. Wire `watch` subcommand in `cli.mjs` (`total-recall alerts watch [--dry-run] [--domains ...] [--json]`).
2. Update `plugin.json`:
   - Add `watch` CLI subcommand declaration
   - Add scheduled `watch --json` task (`*/5 * * * *`, `placement: "selected-node"`, `timeout_ms: 90000`)
   - Update `reuse.commands` to declare all verified Total Recall plugin CLIs reused by `watch.mjs`
3. Update `package.json` `files` to include `watch.mjs`.
4. Add `ui/chunks/watch.md` covering the `watch` operation.
5. Update `skills/operator-alerts/SKILL.md` and `README.md` with `alerts watch` documentation.
6. Verify `responder-run.mjs` sends `priority: 'critical'` and does not pin harnesses or models; ensure `responder.spec.mjs` explicitly tests this.

## Phase 3: Testing & Verification
1. Add `watch.spec.mjs` testing:
   - All six domain evaluators (positive, negative, edge cases, archived legacy filtering, non-zero exit JSON parsing)
   - Deduplication across repeated runs, sustained-check gating, auto-clearing + `reviewIncident` archival, and fresh re-alerting on recurrence (`ep2`)
   - Domain-isolated error handling (failed probe never clears active alerts in that domain)
   - OS + Telegram channel resolution and safe `respond` boundaries (never spawning Metaharness on itself, quota walls, or capacity holds)
   - CLI `alerts watch --dry-run --json` end-to-end execution
2. Add/verify explicit regression test in `responder.spec.mjs` confirming `priority: 'critical'` and zero pinned harness/model defaults.
3. Run full Mac mini gates:
   - `total-recall code-quality run --tier full --json` (runs `plugin-compliance` + `npm run test`)
   - `total-recall alerts watch --dry-run --json` live dry-run verification (no live alerts sent)
4. Record all verified results and evidence in [OPERATIONAL_WATCH_PROJECT_TRACKER.md](OPERATIONAL_WATCH_PROJECT_TRACKER.md).

## Optional Wi-Fi coverage
Optional Wi-Fi domain tested with mocked transport and notification delivery; native runtime deployment, live delivery and any explicitly approved cloud scheduling remain pending.
