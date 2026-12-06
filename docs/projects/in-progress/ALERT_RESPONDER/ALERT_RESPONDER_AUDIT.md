# ALERT_RESPONDER — Audit

## Metaharness failure delivery, December 4, 2026

Audit Status: Complete

Owner baseline b19729e on the Mac mini. Reviewed the existing five-file project, its delivery and handoff history, and the owner preflight receipt without renewing it. Worker mx8ftgh7-0fe4dc8f remains active on the Dispatcher Console in a separate checkout. Its current changes include notify-core.mjs, cli.mjs, plugin.json, alerts.spec.mjs, ssss-store.mjs and ui/home.js.

| Finding | Evidence and effect |
| --- | --- |
| OA-ORC-01 | cli.mjs passes all configured channels by default. notify-core.mjs iterates them and records confirmed Telegram message identifiers. High severity bypasses quiet hours. Some suppression and duplicate branches return early without persisting the delivery decision in the ledger. |
| OA-ORC-02 | notify-core.mjs reserves by event and channel. Guaranteed pre-submission failures are retryable. An attempted provider request with an unverified outcome stays pending without automated reconciliation. The ledger lacks the payload and retry ownership required to resume an undelivered alert after process exit. |
| OA-ORC-03 | The CLI writes structured per-channel rows before reporting a nonzero result on failed, pending or unverified delivery. A caller must retain partial receipts and retry the stable event so already accepted channels do not deliver again. The optional responder applies condition and rate limits separately from channel delivery. |

Credential references resolve through auth-client.mjs. Telegram sendMessage returns the accepted Message with a message_id. The official API does not document a caller-supplied idempotency key. Ambiguous transport results therefore need an explicit retry and duplicate-delivery policy. No new provider adapter is needed.

Baseline Vitest run on the Mac mini against the owner checkout exited 1 with 24 passed and 22 failed across 4 files. The failure output reports the existing five-second test deadlines while the machine was loaded. No source had changed.

## Failure ownership and release authority (2026-12-01)

- AR-01. Automations invokes `alerts send` from the scheduling brain with `source=automations`, a stable `plugin-task-` incident ID and the declared task in the title. The 1.1.5 CLI requires `--respond`, which the scheduler does not pass. The installed send dry run reproduced the missing response decision.
- AR-02. The delivery hook discards the calling project and the runner uses the configured workspace first. The active Mac mini responder is enabled with the shared checkout parent as its workspace. The historical job `mwv86jef-40f66512` ended without a verified repair. The brain registry and plugin inventory can identify a registered owner and match a scheduler incident to its manifest task.
- AR-03. The task prohibits all releases, even with standing operator authority. Metaharness keeps local write-enabled dispatch changes on an isolated branch. This does not establish release eligibility for that branch. The owner must supply a release path, gates and target. The generic Deploy status in this checkout has no execution binding.
- AR-04. The runner includes the raw title in Metaharness route arguments and treats an unknown watch state as a successful dispatch. Metaharness can report `finished`, `failed`, `cancelled` or live progress. An unobserved job may still be running, so the runner must avoid an automatic second launch.
- Mac mini baseline at `e69766c`: the full Code Quality run passed plugin compliance and `npm run test`. The installed alert configuration and jobs were read without sending a notification.

## Terminal Telegram handoff (2026-12-01)

ALERT-REPLY-01. In the terminal reply handoff branch, the poller returns status `failed` with `ok: true`. The CLI writes that object and returns exit 0. This is a separate false-success path from the observed Automations timeout.

## Actionable usage alerts and replies

The live alert adapter sends Telegram and desktop notifications for MetaHarness velocity events and AI Models spend findings. Both already have monitoring or containment owners. Telegram delivery retains a provider message ID, but the installed plugin has no reply intake or owner routing.

> **Project Prefix**: `ALERT_RESPONDER`
> **Kanban State**: 🏗️ In Progress
> **Author**: Claude Code
> **Date**: 2026-11-24
> **Audit Status**: Complete
> **Audited commit**: `0b8d693dea5d529c21fd99f227dceab110ed0343`

---

## Process note
Audit is authored first, before the other project documents and before any source change.

## 1. Scope and method
- **Request (Greg, 2026-11-24):** "I'm getting GitHub CLI update failed and other alerts from operator alerts. Look into this and make sure when alerts are sent there's an agent that addresses them."
- **In scope:** what happens after `total-recall alerts send` accepts an alert (`notify-core.mjs`, `cli.mjs`, `plugin.json`), and the alerts delivered on 2026-11-24 on the Mac mini.
- **Out of scope:** fixes inside the plugins that raised today's alerts. Those are owned by their repositories and are listed in A-005 with their owners.
- **Method:** read the delivery history through the plugin's state store, read each failing task with `total-recall automations show`, reproduced where safe, read the sending code paths.
- **Baseline:** `npx vitest run *.spec.mjs` → 2 files, 18 tests passed, exit 0 (2026-11-24T21:37Z).

## 2. Findings

### A-001 (P0) — Nothing acts on an alert after it is delivered
`sendNotification` (`notify-core.mjs:231-283`) delivers to the configured channels, appends the ledger and history, and returns. No code path hands the alert to an agent. Every alert depends on the operator reading a notification and starting a session by hand. On 2026-11-24 that was at least 40 alerts between 08:30Z and 21:31Z.

### A-002 (P1) — The same condition alerts under a new event id each cycle
Dedupe is by `event_id` and channel (`notify-core.mjs:249`). Recurring monitors mint a new id per run (`ai-models-monitor-1995010` … `-1995020`, one every 15 minutes, all "Pending queue depth is N"). Anything that reacts per alert must key on the condition (source and title), not on the event id, or it would start an agent every 15 minutes for one problem.

### A-003 (P1) — Alert text is tool output, not operator text
Alert messages carry output tails from failed commands (`tr-plugin-automations/scheduler.mjs:104-119` builds the message from the last lines of a task's output). A responder must pass that text to an agent as data to investigate, never as instructions.

### A-004 (P1) — Some alerts report that agents themselves are the problem
`meta-harness` sent "Circuit Breaker Tripped (reasoning): 1h token burn (26,814,188) exceeded limit (15,000,000)" at 08:40Z and 09:10Z. Starting another agent for that alert adds to the burn it reports. The responder needs a source skip list, a per-hour cap and a per-condition cooldown, and its own alerts must never trigger it.

### A-005 (info) — Root causes of the 2026-11-24 alerts (owners outside this plugin)
| Alert | Root cause | Owner |
| --- | --- | --- |
| "Git update failed" and "Scheduled task failed: git cli update --scheduled" (13:17Z) | The daemon runs under launchd with `PATH=/usr/bin:/bin:/usr/sbin:/sbin`; core appends Homebrew directories after it (`total-recall/src/core/local-config.mjs:33-35`), so `/usr/bin/git` 2.50.1 shadows Homebrew git 2.56.1. Reproduced with that PATH order: `resolved_path /usr/bin/git, versions_behind 15`. Git itself is current. | total-recall core |
| "Scheduled task failed: system-monitor cleanup --auto --json" (21:31Z) | `fs.rmSync` on `~/Library/Caches/Google` raced a running Chrome and threw ENOTEMPTY, which is reported as a failure (`tr-plugin-system-monitor/cleanup.mjs:413-424`). Underlying condition is real: 16 GiB free, below the 25 GiB floor. | system-monitor |
| "Scheduled task failed: automations dream --all-brains" (10:51Z) | Killed at the 600 s limit. Under diagnosis. | automations |
| "Scheduled task failed: skill-manager optimize" (10:00Z) | ENOENT on `plugins/collab`, a plugin directory that no longer exists. Under diagnosis. | skill-manager |
| "Ecosystem Spend/Velocity Alert: Pending queue depth is 142" (every 15 min, 08:30Z–11:01Z) | Queue backlog overnight; `automations status` shows `pendingCount: 0` now. | ai-models / daemon queue |
| "Metaharness Circuit Breaker Tripped (reasoning)" (08:40Z, 09:10Z) | Background reasoning burned 26.8M tokens in an hour while the queue drained. | meta-harness |

## 3. Constraints carried into design
- Dispatch belongs to Metaharness. `route --execute` requires a git repository as workspace (verified live, job mwv7zoor-fc3b23f3), and alerts span repositories, so the responder uses `route` to choose the harness and `dispatch --stdin --background` to run it. This plugin calls those commands; it does not run agents itself.
- A responder failure must never fail or delay the alert send.
- Off by default; the operator turns it on per machine. No machine paths or names in source.
# Per-plugin status and failure evidence (2026-12-01)

The installed local library lists 43 plugins. Forty-two expose a callable status, health or doctor operation, 39 declare a default manifest status, 14 declare scheduled tasks, and five have an alert manifest. Automations already reports source-owned task outcomes and escalates persistent failures through Operator Alerts. Its scheduler calls alerts with `source=automations` and an owner-specific incident identity. Successful channel receipts currently omit the source. An alert declaration and the presence of an installed plugin do not establish runtime health or failure delivery.
