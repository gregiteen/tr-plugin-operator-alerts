# ALERT_RESPONDER — Project Tracker

## Telegram replies runner timeout and recovery

- [ ] **Telegram reply runner.** Preserve the verified recovery and check timeout-after-output handling without replaying operator replies.
- [ ] **Verified scheduled repair dispatch.** Coordinate durable provenance with Automations, retry only still-open and verifiable blocked incidents, and prove a real repair job reaches a terminal result once.

## Actionable usage alerts and replies

2026-11-30 confirmed the operator wants intervention-only usage notifications and replies routed to the incident owner. Source and installed verification are in progress.

The 1.1.4 owner suite passed 31 tests and the manifest gate passed five checks. The installed Mac mini classified a critical usage dry run as internal. A decision dry run resolved Telegram without sending or starting a responder. Its selected-node reply task completed an idle slot at 20:55:45 UTC. Fixtures verify that replies from the configured private operator are matched to the exact bot message, preserved and routed once. No live test alert was sent.

Installed 1.1.4 on the MacBook Pro and cloud node. Both copies matched the Mac mini hash `90cee3d920e13f91dd356519d071f3430be7e6565ae2ba129d06f4216cf3be63` and both suppressed a routine ecosystem usage dry run. The active Telegram reply receiver remains on the Mac mini.

> **Project Prefix**: `ALERT_RESPONDER`
> **Kanban State**: 🏗️ In Progress
> **Author**: Claude Code
> **Date**: 2026-11-24
> **Based on Plan**: `ALERT_RESPONDER_DEVELOPMENT_PLAN.md`

---

## Phase 0: Audit & Baseline Verification
- [x] Audit findings A-001 through A-005 in [ALERT_RESPONDER_AUDIT.md](ALERT_RESPONDER_AUDIT.md)
- [x] Baseline suite: 18/18, exit 0

## Phase 1: Responder (A-001 to A-004)
- [x] `responder.mjs` decisions, task text, state
- [x] `responder-run.mjs` Metaharness dispatch and failure alert
- [x] `notify-core.mjs` hook and `respond` option
- [x] `cli.mjs` / `plugin.json` `responder` subcommand
- [x] `responder.spec.mjs`
- [x] README and skill

## Phase 2: Verification
- [x] Full suite with real exit code
- [x] Installed on the Mac mini, enabled, one real alert started a Metaharness job
- [x] Repeat alert recorded as duplicate

## Related fixes owned elsewhere (audit A-005)
- [ ] total-recall core: daemon PATH order (git update alert). Source fixed and tested in the checkout, uncommitted; the daemon runs the installed package, so the alert continues until a release is installed
- [x] system-monitor: ENOTEMPTY on a busy cache reported as failure. Fixed in the linked checkout, 29/29 cleanup tests; uncommitted. Disk is still below the 25 GiB floor
- [ ] automations: `dream --all-brains` timeout. Diagnosed: 71 brains need about 23 minutes against the 600 s runner limit; has failed every night since 2026-11-21. Needs a time budget and rotating cursor in core `src/cli/dream.mjs`
- [ ] skill-manager: missing `plugins/collab` root. Diagnosed: stale root in `optimizer_config.roots`; `validateConfig` aborts on a missing root (`cli.mjs:23`). Handed to the responder as its first real alert (job mwv86jef-40f66512)

## Failure ownership and release authority (2026-12-01)

- [x] Trace the installed CLI, scheduler, active settings and Metaharness dispatch contract.
- [ ] Restore the failure handoff, verify project ownership and preserve bounded dispatch.
- [ ] Verify gated release instructions and document the installed release status.
- [ ] Run the full owner gates and hand the isolated diff to Metaharness.

## Response completion and recovery (2026-12-04)

- [x] Audit the Mini and cloud responder ledgers and the terminal calendar-briefing job.
- [x] Implement durable follow-up, stuck and failed dispatch recovery, safe Metaharness alert admission and exact-event replay.
- [x] Pass Mac mini owner gates and verify pickup of missed alerts. Full gate `99c41b3a-9a3f-4903-8ad8-2787313c093a` passed clean at runtime revision `0b9faff`. Operator Alerts 1.1.8 is active on the Mini and cloud; both settings now admit Metaharness failures.
- [ ] Verify terminal remediation. The exact OpenWiki, AI Models, Hermes and portfolio publisher incidents now have durable Metaharness jobs. As of 19:20 UTC the four jobs still report a capacity hold. The calendar response is pending retry under the hourly admission limit.

## Action Log
| Timestamp (UTC) | Agent | Action / files or commands | Result | Evidence |
| --- | --- | --- | --- | --- |
| 2026-11-24T21:37Z | Claude Code | Read 2026-11-24 alert history, `automations show` for four failed tasks, reproduced git check under the daemon PATH order | Root causes in audit A-005 | `PATH=/usr/bin:/bin:/usr/sbin:/sbin:/opt/homebrew/bin total-recall git cli --json` → `/usr/bin/git`, 15 behind |
| 2026-11-24T21:37Z | Claude Code | `npx vitest run *.spec.mjs` baseline | 18/18 passed, exit 0 | — |
| 2026-11-24T21:41Z | Claude Code | Added `responder.mjs`, `responder-run.mjs`, `responder.spec.mjs`; hook in `notify-core.mjs`; `responder` subcommand in `cli.mjs` and `plugin.json`; README and skill | `npx vitest run *.spec.mjs` → 3 files, 29 tests, exit 0 | — |
| 2026-11-24T21:42Z | Claude Code | `plugin install <checkout> --replace`, `alerts responder set` (enabled, workspace), live alert 1 | Failure found: `route --execute` refuses a workspace that is not a git repository, and the runner recorded the dead job as dispatched | job mwv7zoor-fc3b23f3 |
| 2026-11-24T21:44Z | Claude Code | Runner now asks `route` for the harness, starts it with `dispatch --stdin --background`, and watches the job through its start | Live alert 2 failed correctly (missing `--stdin`), operator alert sent; live alert 3 started Codex, which died after 15 s: its configured default model is not available to the signed-in account | jobs mwv81wgy-1418d278, mwv82zq2-ece2ef8a |
| 2026-11-24T21:46Z | Claude Code | Runner tries the next ranked harness when a job dies in the first 45 s; hourly cap counts one row per start (it counted two) | Suite 29/29, exit 0. Live alert 4: Codex refused, Claude started and running. Repeat alert → `duplicate`; an alert during the cap → `rate-limited` | job mwv86jef-40f66512, `alerts responder log` |
| 2026-12-01T20:42Z | Codex | Audited ALERT-REPLY-01 after correcting the historical runner timeout in Automations. | Source also returned exit 0 for a terminal Telegram handoff failure. The poller and CLI will report that terminal outcome as failed. | `notify-core.mjs`, `cli.mjs` |
| 2026-12-01T20:43Z | Codex | Verified terminal reply behavior in 1.1.5. | All 33 tests and plugin compliance passed. Baseline had 31 tests. The new coverage verifies terminal handoff, no replay and CLI exit 1. | `alerts.spec.mjs`, `npm test`, `total-recall code-quality plugin-check --json` |
| 2026-12-01T20:48Z | Codex | Released and installed v1.1.5 after integrating upstream main. | The merged suite passed 33 tests. Tag points to `b77852b`. The link install compiled surfaces, then the live poll returned idle with exit 0. Automations 1.4.7 shows the earlier runner timeout as exit 124 with raw child exit 0. | `alerts telegram-replies --json`, `automations show --local --receipt` |
| 2026-12-01T23:43Z | Codex | Read current scheduler, operator alerts, brain registry, Metaharness dispatch and Deploy contracts. Ran full baseline gates. | Found opt-in routing, lost origin, disabled release authority and unconfirmed-watch defects. Baseline gates passed. Installed responder is enabled. This checkout has no Deploy execution binding. | `alerts responder status --json`, `alerts send --dry-run`, `meta-harness watch mwv86jef-40f66512`, `deploy status --json`, `code-quality run --tier full --json` |
# Per-plugin status and failure evidence (2026-12-01)

- 2026-12-02T01:36Z — Codex. Acknowledged owner context. Counted 43 local plugins, 42 callable health operations, 39 manifest status commands, 14 scheduled owners and five alert declarations. Confirmed Automations records and escalates existing scheduled failures and the local responder is enabled with verified deployment. Ordinary channel rows lack source attribution.

- 2026-12-02T02:04Z — Codex. Installed Operator Alerts now retains the owning plugin on new delivery receipts. Verified scoped status returns recorded Metaharness receipts and explicit unobserved coverage for Operator Alerts. All 34 owner tests passed. The fleet audit still owes proof for unscheduled and remote plugin producers.

- 2026-12-03T01:45Z — Claude Code (subagent). Found the owner-attribution and `status --plugin` work uncommitted a day later; no session was editing this checkout. Re-ran the gates and committed it in three commits: code with spec and manifest argument, project documents, development dependency 3.52.19. Outcome: `npm test` 35/35 in 3 files, `total-recall code-quality plugin-check` passed, installed `alerts status --plugin system-monitor --json` returned owner-attributed receipts with coverage observed. Still open from the plan and not done here: the per-plugin status entry for every installed plugin, the fleet audit of unscheduled and remote producers, and release. Nothing pushed. Evidence: `notify-core.mjs`, `cli.mjs`, `alerts.spec.mjs`.

- 2026-12-04T17:49Z — Codex. Verified alerts AR-05 through AR-07 and recorded the lifecycle repair, retry policy and live verification plan. Evidence came from responder receipts on the Mini and cloud, the cloud runner process check and Metaharness job `mx98lj3g-711b5ec9`.

- 2026-12-04T18:25Z — Codex. The full Mini gate passed with zero findings, run `77253302-7c71-43a5-9227-17917bb70bb4`. The installed reconciler attached exact held Metaharness jobs to the original OpenWiki, AI Models and Hermes alert records. The previous calendar job returned a terminal turn-limit failure and entered retry. Terminal incident resolution and cloud adoption remain to be verified.

- 2026-12-04T18:43Z — The cloud reconciler recovered the previously abandoned publishing alert into exact Metaharness job `request-4685510d6f41549f94e3fe7e499ed4ea`. The job is still capacity-held. Added verification for rotation under rate limits and recovery of an unattended stall.

- 2026-12-04T20:45Z — Claude (Opus 5.5, Chat session, at Greg's direction). Alert responses are priority 1: `dispatchRequest` in `responder-run.mjs` sends `priority: 'critical'`, which Metaharness drains ahead of every other queued job. `npx vitest run responder.spec.mjs` on Gregorys-Mac-mini.local: 21/21.

- 2026-12-04T21:20Z — Claude (Opus 5.5, Chat session, at Greg's direction). AR-09: `responder-run.mjs` marks a record whose `source` is `system-monitor` as a repair. It routes with `--role repair` and dispatches with `role: 'repair'` and the routed exact model. Metaharness (AH-06) then offers and admits only Claude Opus or Codex `gpt-6.2-sol`. Spec added to `responder.spec.mjs`; full suite on the Mac mini follows.

## AI Models integration AIM-13 Action Log

- [x] Release the verified notification runtime module.
- 2026-12-04T21:36Z | Codex | Operator Alerts preflight passed and `sendNotification` ownership verified. | Recorded the missing manifest binding before changing source. |
- 2026-12-04T21:42Z | Codex | Corrected the existing skill-version mismatch and verified `notifications` through the AI Models native runtime dry run. | Both configured Mac mini gates passed, with zero findings in `565cbd44-2549-4014-93b1-a46423e7efed`. |
- 2026-12-04T21:59Z | Codex | Released v1.1.11 from `f2ee7e8` and verified the release on the Mac mini and Portfolio Site node. | The Mac mini ledger accepted the scheduled exhausted-credit notice on desktop and Telegram. The cloud resolved the named notification module and recorded a successful dry run through the native AI Models caller. |

## Droplet automatic repair Action Log

- 2026-12-05T04:36Z | Codex | Started the droplet workspace repair. Verified the live suppressed event and the exhausted fallback receipt. Existing owner changes remain in their own worktrees.

## AR-10 source context Action Log

- [x] Audit installed source, responder and native launch evidence across both nodes.
- [ ] Verify source context and reject unowned repair before Metaharness dispatch.
- [ ] Verify the shared runtime on actual producer paths, including Jobs, and record exact live receipts.
- 2026-12-05T00:08Z | Codex | Acknowledged the expanded owner scope with `read,edit,test`, receipt `792c5886c5a9ef9b.json` from the Operator Alerts checkout. Queried Project Manager and checked its previous held job. | `mx9f7mbd-aa27a7d0` is cancelled. Baseline cloud package and fallback failure recorded in AR-10. |

- 2026-12-05T00:17Z | Codex | Added coordinator acceptance findings for delivery, authenticated decision replies and producer-to-owner trust. | The shared formatter and origin verification are tracked in AR-10. |
- 2026-12-05T14:45Z | Codex | Reacknowledged the shared source scope in the owner checkout and in the integration worktree. | Receipts `792c5886c5a9ef9b.json` and `b0e2e5f70a59ce0c.json`. The cloud now serves 1.1.13 at `a440b8b`. Preserve its verified read-only System Monitor response while integrating mail and shared context. |
- 2026-12-05T14:48Z | Codex | Integrated the shared systemd intake, verified source bindings, enriched operator delivery and resumed authenticated Telegram replies against the current upstream. | Both owner checks passed on the Mac mini in gate `a9adc5fa-1e62-424b-a2b1-d613f6fb5e22` against the integrated working tree. Git owner validation was tightened after that run and needs the final clean-source receipt. |
- 2026-12-05T14:55Z | Codex | Published the shared release tag and verified version 1.1.14 at `c48059544a3ae226bbc44ca4ed4446b9010e8e4c` on the cloud and Mac mini. | Clean-source gate `74d9dc10-cd8c-4f02-b163-6afc8a8b9928` ran both configured checks and passed 66 tests. The cloud install wrapper timed out after the plugin adopted the exact commit. Verified installed provenance, manifest, command behavior and responder settings independently, then stopped the orphaned installer. |
- 2026-12-05T14:55Z | Codex | Checked installed source context with the original mail invocation, an actual prior scheduled alert and an existing health episode, without delivering another notification. | The cloud CLI derived `systemd:mail:jsn-mail-poll.service:c422f20bc8df4ea9b5d4da211b68a822` and its journal reference. It refused to treat a shell as an authenticated systemd handler. The scheduled input proved the declared operation and first failure slot, with no verified retained run at the time of the preview. The health input resolved the installed plugin at 1.8.5. Its producer invocation and runtime failure details were absent in the sparse send. The integrated adapter fixture verified enriched Telegram delivery, redaction, deep links and authenticated receipt recovery. The cloud resolved the Portfolio Git root on the mini across Mesh, and an unknown identity returned no workspace. No new repair job was started by these checks. |
- 2026-12-06T02:07:48Z — Codex updated the five project documents. Recorded the timeout with child exit 0 and the later successful idle slot. No live alert or reply was sent during planning.
- 2026-12-06T02:11:39Z — Codex. Linked the Mini and cloud responder logs to the installed source verifier and the producer's record ordering. Recorded why repeated alerts can remain blocked.

## December 13 UTC — bounded alert reservation identity

- [x] Validate bounded decision-reply reservation identity and versioned binding in isolated source tests.
- [ ] Verify actual intake/worker integration and installed acceptance.

Action log (December 13 UTC): preserved the decision-reply token ceiling and eight-turn limit in the native owner descriptor and schema-v2 binding. Mismatched incident modes, malformed token limits, invalid budgets and legacy bindings fail closed; prior evidence is retained. Operator Alerts 2/2 focused and MetaHarness 6/6 focused passed (PID 12977). Both diff checks passed. These are inspection-only contracts; no live job or deployment. Existing concurrent changes preserved.

Full responder regression: 28/28 passed, zero failures, exit 0 (PID 13055); includes the two previously reported owner tests. MetaHarness focused binding suite: 6/6. No full MetaHarness release gate on the new revision yet.


Exact-request source verification (December 13 UTC): MetaHarness checks the complete local payload against current owner evidence, including the bounded task digest, exact model, workspace, permission booleans, fixed response schema and limits. Operator Alerts builds the matching request from one persisted snapshot and current owner configuration. Focused MetaHarness 8/8 passed (PID 14037); owner 2/2 passed (PID 14367); direct synthetic cross-plugin probe accepted 2 exact requests and refused 4 tampered requests (PID 14556). No live task, queue mutation, remote execution or activation. The helper does not enter an execution scope. Actual replacement of legacy dispatch and detached consumption remain open.

## December 13 UTC — native local alert submission migration

- [x] Migrate the local responder to the verified native intake and test receipt reconciliation (synthetic source verification).
- [ ] Complete installed detached-worker acceptance and the remote destination contract.

Action log (December 13 UTC): replaced the local responder retired direct-dispatch call with the native jobs-service owner operation, passing identity only. MetaHarness rebuilds the bounded request, verifies current owner evidence and consumes a one-time claim in the existing detached-worker boundary. Exact receipt fingerprint is required for reuse. Uncertain native submissions retain the original ID; missing or postlaunch-uncertain receipts are held for review rather than replayed. Remote owners explicitly refuse until destination verification is implemented. Local execution is included-plan-only, no generic offload/queue replay; automatic write closeout is disabled for this path. Source tests: 46/46 MetaHarness admission/owner regressions and one cross-plugin fixture passed (PID 20318); 31/31 Operator Alerts responder tests passed (PID 19920). The cross-plugin fixture used the real owner builder and native store with an injected launch; actual detached provider execution and installed acceptance are not established. No production launch, activation or deployment.

Formal gate 9511c3a4-0b8d-4dd3-a0b9-a652d2b9c43e identified a test-only assumption about argv position when TOTAL_RECALL_BIN points to an mjs script (85/86 passed). Corrected assertions to locate the meta-harness command by name. Re-gate required.
