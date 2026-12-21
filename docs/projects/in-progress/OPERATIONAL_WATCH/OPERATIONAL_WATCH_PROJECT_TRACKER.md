# OPERATIONAL_WATCH — Project Tracker

> **Project Prefix**: `OPERATIONAL_WATCH`
> **Kanban State**: 🏗️ In Progress
> **Author**: Antigravity
> **Date**: 2026-12-07
> **Based on Plan**: [OPERATIONAL_WATCH_DEVELOPMENT_PLAN.md](OPERATIONAL_WATCH_DEVELOPMENT_PLAN.md)

---

## Phase 0: Audit & Baseline Verification
- [x] Complete audit covering findings OW-001 through OW-005 in [OPERATIONAL_WATCH_AUDIT.md](OPERATIONAL_WATCH_AUDIT.md) (`Audit Status: Complete`)
- [x] Author [OPERATIONAL_WATCH_PRD.md](OPERATIONAL_WATCH_PRD.md), [OPERATIONAL_WATCH_ARCHITECTURE.md](OPERATIONAL_WATCH_ARCHITECTURE.md), [OPERATIONAL_WATCH_DEVELOPMENT_PLAN.md](OPERATIONAL_WATCH_DEVELOPMENT_PLAN.md), and this tracker
- [x] Register `OPERATIONAL_WATCH` in `docs/projects/README.md`

## Phase 1: Operational Watch Engine (`watch.mjs`)
- [x] Implement `parseCliJson` and domain probes reusing verified Total Recall plugins (`lessons`, `meta-harness`, `auth`, `system-monitor`, `cloudroom`, `project-manager`, `git`)
- [x] Implement pure evaluators for all six domains (Lesson Review, Metaharness stalls/dead-ends, auth/quota walls, sustained capacity/Cloudroom, Project Manager stuck/narrowed campaigns, git/checkout/closeout drift)
- [x] Implement SSSS-backed deduplication, sustained-check gating, episode tracking, and auto-clearing (`Cleared:` OS+Telegram alert + `reviewIncident` archival)

## Phase 2: CLI, Manifest, Responder, UI Chunk, and Documentation
- [x] Wire `alerts watch [--dry-run] [--domains ...] [--json]` in `cli.mjs`
- [x] Declare `watch` subcommand, scheduled task, and `reuse.commands` in `plugin.json`
- [x] Include `watch.mjs` in `package.json` `files` and add `ui/chunks/watch.md`
- [x] Update `skills/operator-alerts/SKILL.md` and `README.md`
- [x] Verify Alert Responder `priority: 'critical'` and zero pinned harnesses/models

## Phase 3: Testing & Verification
- [x] Add `watch.spec.mjs` covering all six domains, deduplication, sustained gating, auto-clearing, recurrence, domain-isolated error handling, and CLI dry-run
- [x] Verify `responder.spec.mjs` and `watch.spec.mjs` assert `priority: 'critical'` and no pinned harness/model
- [x] Run Mac mini owner gates (`total-recall code-quality plugin-check --json` and `npm run test` — 5 files, 78/78 tests, exit 0) and live side-effect-free `alerts watch --dry-run --json` probes
- [x] Record final verification evidence in Action Log (commit/landing/release remains external to this isolated checkout per harness boundary)

---


## Cross-owner AI control integration — 2026-12-17 (IC-v2)

**Proposed interfaces:** IC-02/09. Shared research design: `tr-plugin-ai-safety:research/ai-control-integration-20261217.md` (SHA-256 `f4eb1188083a6fad1fa4992cba21f0324352a68176a0368a95728a4e4e49bf98`).

Extend pure evaluator fixtures stale/unavailable/duplicate/clearance/failure; G2 stop observation, G3 scoped delivery. No real notification or activation. Preserve existing checkboxes and prior receipts; no implementation or closure claimed. Track G0–G5 under existing owner tasks.

## Action Log

| Timestamp (UTC) | Agent | Action / files or commands | Result | Evidence |
| --- | --- | --- | --- | --- |
| 2026-12-07T10:17:00Z | Antigravity | Audited baseline checkout (`e653b7f722b9f1bc8a9c5863a00c377d9914b4e8`), verified `total-recall plugin library --json`, probed all six live CLI domains, and authored five-file project specification suite (`OPERATIONAL_WATCH`). | `plugin-check` passed (0 errors, 0 warnings); 62/66 tests passed in sandbox (4 webpush loopback tests blocked by sandbox EPERM); all six live plugin CLI contracts verified. | `docs/projects/in-progress/OPERATIONAL_WATCH/` |
| 2026-12-07T10:28:06Z | Antigravity | Implemented `watch.mjs`, wired `cli.mjs` (`alerts watch`), `plugin.json` (subcommand, `*/5 * * * *` task, `reuse.commands`), `package.json`, `responder.mjs` (watch self-loop guard), `ui/chunks/watch.md`, `skills/operator-alerts/SKILL.md`, `README.md`, `watch.spec.mjs`, and `alerts.spec.mjs`. Ran both configured Mac mini gates and live dry-run CLI probes. | `total-recall code-quality plugin-check --json`: `{"ok":true,"errors":[],"warnings":[]}` (exit 0). `npm run test`: 5 files, 78/78 tests passed (exit 0). `total-recall code-quality run --tier full --json` returned exit 3 due to active unrelated machine-wide lock (PID 34348, started 10:12:15Z). Live dry-runs (`lesson-review,capacity-cloudroom` and `meta-harness,auth-quota,project-manager`) exited 0 with OS+Telegram channel resolution and zero live sends. Commit/landing/release deferred to harness/operator per worktree boundary. | `watch.mjs`, `watch.spec.mjs`, `cli.mjs`, `plugin.json`, `alerts.spec.mjs` |
| 2026-12-07T10:45:45Z | Antigravity | Continued branch `meta-harness/route-mxd3t1aw-32573ab4-1-agy`, ran official `total-recall code-quality run --tier full --json` (runId `17715397-f5d2-480e-8fe5-ede05d904c36`, exit 0), audited runtime Alert Responder integration, and fixed two defects: (1) added unforgeable in-process `WATCH_ORIGIN` symbol in `notify-core.mjs` so `watch.mjs` alerts bind `origin: { verified: true, binding: 'operational-watch', source }` without exposing any CLI spoof vector, preventing `responder-run.mjs` from blocking watch-triggered repairs; (2) set `sourceContext.operation = condition.key` so distinct watch conditions for the same owner never collide in `responder.mjs` `conditionKey()`; (3) parallelized domain probes with `probeTimeoutMs: 90000` and `plugin.json` `timeout_ms: 120000`; added regression test in `watch.spec.mjs`. | Full Mac mini gates passed: `code-quality run --tier full --json` run `17715397-f5d2-480e-8fe5-ede05d904c36` (exit 0), final-revision `plugin-check` (`{"ok":true,"errors":[],"warnings":[]}`, exit 0), `npm run test` (5 files, 79/79 tests passed, exit 0), and live 6-domain `runOperationalWatch({ dry: true })` (all 6 domains `ok: true`, channels `["os","telegram"]`). Landing and release/deploy remain owned by Metaharness/operator outside this isolated worktree. | `notify-core.mjs`, `watch.mjs`, `watch.spec.mjs`, `plugin.json`, `OPERATIONAL_WATCH_ARCHITECTURE.md` |
| 2026-12-07T11:06:26Z | Antigravity | Recorded fresh clean-source full gate receipt on post-fix commit `167f05e364c7c1550593f9383d7b88f2636673cd` and bumped release version to `1.1.15` in `package.json`, `package-lock.json`, and `plugin.json` for landing and Mac mini deployment. | `total-recall code-quality run --tier full --json` passed (`runId: dfdeddf6-b1ea-4ee1-a488-a3c9ccc2e8ca`, `cleanSource: true`, 2/2 gates, 0 blocking findings, exit 0). | `package.json`, `package-lock.json`, `plugin.json` |


## Consolidated Open Tasks (Merged 2026-12-13)

> Merged from archived sibling folders in `docs/projects/archived/consolidated-2026-12-13/` to enforce one active project per repository without losing open tasks.

### From `ALERT_RESPONDER` (13 open)
- [ ] **Telegram reply runner.** Preserve the verified recovery and check timeout-after-output handling without replaying operator replies.
- [ ] **Verified scheduled repair dispatch.** Coordinate durable provenance with Automations, retry only still-open and verifiable blocked incidents, and prove a real repair job reaches a terminal result once.
- [ ] total-recall core: daemon PATH order (git update alert). Source fixed and tested in the checkout, uncommitted; the daemon runs the installed package, so the alert continues until a release is installed
- [ ] automations: `dream --all-brains` timeout. Diagnosed: 71 brains need about 23 minutes against the 600 s runner limit; has failed every night since 2026-11-21. Needs a time budget and rotating cursor in core `src/cli/dream.mjs`
- [ ] skill-manager: missing `plugins/collab` root. Diagnosed: stale root in `optimizer_config.roots`; `validateConfig` aborts on a missing root (`cli.mjs:23`). Handed to the responder as its first real alert (job mwv86jef-40f66512)
- [ ] Restore the failure handoff, verify project ownership and preserve bounded dispatch.
- [ ] Verify gated release instructions and document the installed release status.
- [ ] Run the full owner gates and hand the isolated diff to Metaharness.
- [ ] Verify terminal remediation. The exact OpenWiki, AI Models, Hermes and portfolio publisher incidents now have durable Metaharness jobs. As of 19:20 UTC the four jobs still report a capacity hold. The calendar response is pending retry under the hourly admission limit.
- [ ] Verify source context and reject unowned repair before Metaharness dispatch.
- [ ] Verify the shared runtime on actual producer paths, including Jobs, and record exact live receipts.
- [ ] Verify actual intake/worker integration and installed acceptance.
- [ ] Complete installed detached-worker acceptance and the remote destination contract.

### From `OPERATOR_ALERTS_CARD` (5 open)
- [ ] Await operator authorization for git push and npm package publication
- [ ] Resolve current high-priority owner findings. Fix false acceptance and `alerts test`/log behavior, align config effects and supported routes, and make a durable dispatch/reconciliation path. Cover malformed 200s, empty config, unsupported channels, concurrent dispatch and process interruption.
- [ ] Verify exact source/package identity and the installed CLI. Verify clean installed CLI/card parity and separately authorized live channel acceptance and recipient delivery. Keep provider request IDs, event keys and redacted evidence so retries and restore are reviewable.
- [ ] Run final owner gates and the plugin contract validator. Attach actual results, separately record provider or device receipts where applicable, and verify card commands and empty/error states against the same installed operations.
- [ ] Parent verification. Observe the body click for the existing native fixture and record the exact destination.

| 2026-12-14T04:51:58.779Z | Antigravity | Thoughtfully merged 18 open task(s) from archived sibling project folders into OPERATIONAL_WATCH | Verified zero open tasks lost during one-project-per-repo consolidation |
- 2026-12-16T03:51:20.740Z — ChatGPT: Align owner release identity for Core SSSS 0.16.0 dependency cohort (86/86 passed; release pending; no standalone plugin publication or deployment.)
- 2026-12-16T04:48:15.548Z — ChatGPT: Verify SSSS 0.17.0 release candidate (Isolated suite, zero failures; commit and publication pending.)
- 2026-12-17T10:40:14.416Z — Chat: Added explicit opt-in Wi-Fi coverage watch domain; reused incident deduplication and clearing (14/14 watch tests passed PID 13594 exit 0. Two sustained checks, deduplicated episode, unknown preserves incident, complete clears; no responder or private node identifiers, six default domains unchanged. Mock deliveries only; no release or scheduled activation.)
- 2026-12-17T12:31:09.041Z — ChatGPT: Refine existing five owner documents with research-backed IC-v2 cross-owner interfaces and gates (Documentation readback and scoped diff check; not implementation acceptance)
- 2026-12-18T23:32:33.000Z — Antigravity: Fix operational watch false failure when an owning plugin is intentionally inactive (MetaHarness disabled): watch.mjs reports an inactive domain as ok:true/inactive:true (not cleared, not alerting), watch.spec.mjs covers inactive and genuine-failure cases (Pending: run vitest watch.spec.mjs)
- 2026-12-18T23:36:47.775Z — Antigravity: Verified fix: watch.mjs reports inactive domains as ok:true/inactive:true and never clears active alerts; genuine probe failures still fail the run. Also fixed pre-existing plugin-compliance failure: skills/operator-alerts/SKILL.md version 1.1.19 -> 1.1.20 to match plugin.json (uncommitted prior bump). (total-recall code-quality run --tier full --repo tr-plugin-operator-alerts exit 0: plugin-compliance 0 errors, test 0 errors (watch.spec 16 tests incl. 2 new; total 75 pass))
- 2026-12-18T23:38:05.865Z — Antigravity: Deployed fixed watch.mjs to cloud (/root/plugins/tr-plugin-operator-alerts/watch.mjs; symlinked from ~/.agent/skills/total-recall/plugins/operator-alerts). Verified dry-run on cloud: ok:true, meta-harness domain ok/inactive, 0 page-alerting defects; remaining would-alert items are real signal (claude/cursor unauthenticated, Cloudroom degraded, MacBook Pro peer blocked). (total-recall alerts watch --dry-run --json on cloud.exitCode 0; output ok:true domains all ok:true)
- 2026-12-21T19:50:30.630Z — Antigravity: Release operator-alerts 1.1.21: ship inactive-owner operational watch status and opt-in wifi coverage domain (plugin-check ok=true (0 errors/warnings); watch.spec.mjs & owner tests pass)
