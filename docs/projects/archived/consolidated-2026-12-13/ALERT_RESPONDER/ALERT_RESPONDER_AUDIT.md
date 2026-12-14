# ALERT_RESPONDER — Audit

## Telegram replies runner timeout and recovery

Mac mini `telegram-replies --json` (`plugin-tasks:11e453adf62b445ae7c1`) was recorded as timeout exit 124 on the December 4 17:20 Mountain slot. The same receipt captured child exit 0 and `status: idle`. The December 5 18:38 slot completed idle with exit 0. The timeout and later recovery apply to the reply runner, independently of alert delivery.

The responder is enabled on the Mini and cloud, with a cap of four starts per hour and six-hour cooldown. The ledger records scheduled backup, Hermes, OpenWiki and cloud capacity repair responses blocked because alert origin could not be verified. The calendar alert was deduplicated against an already blocked response. The installed Mini `source-context.mjs` matches the owner checkout and only resolves static manifest tasks before reading the scheduler plugin record. The producer currently saves that record after delivery.

## Missed and unverified responses (2026-12-04)

- AR-05. Both active responders exclude all Metaharness incidents. The Mini ledger skipped direct pipeline failures and scheduled Metaharness commands. Capacity, quota and circuit breaker signals already have separate protection and must retain it.
- AR-06. The Mini recorded job `mx98lj3g-711b5ec9` as dispatched for calendar briefings. Its terminal receipt says it reached the turn limit. The responder recorded no terminal state and there was no linked retry. Earlier OpenWiki and AI Models attempts failed admission.
- AR-07. The cloud accepted the publishing alert `portfolio-site-publisher-failure-2026-12-04-5f9f3f82f4c8` on Telegram. Its response stayed dispatching after the recorded runner exited. Its ledger has older examples of the same condition. An expired lease requires another alert to trigger recovery today.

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

AR-08. A rate-limited retry did not move its observation cursor, so deferred rows could starve later observations. A live Metaharness job with an enduring stall also had no recovery transition.

AR-09. Responses to System Monitor alerts had no model policy: the runner routed and dispatched them like any alert, so Metaharness could pick any model. Greg (2026-12-04): every job from the System Monitor must run on Claude Opus or Codex gpt-6.2-sol.

## AI Models integration AIM-13

The plugin CLI calls `sendNotification` from `notify-core.mjs`. The manifest has no runtime binding for in-process callers. Provider credit failures must reach the same Operator Alerts receipt ledger without launching the alert responder.

## Droplet pressure response

The production pressure alert entered the generic fallback and selected an unrelated invalid Git checkout. An exhausted response then suppressed a different monitored pressure episode.

## AR-10 — Source context and verified repair ownership

**Audit Status: Complete for implementation.** The Mac mini runs Total Recall 3.52.20 with linked Operator Alerts 1.1.11, Automations 1.4.9, System Monitor 1.8.1 and Metaharness 0.5.44. The cloud uses Total Recall 3.52.20, unlinked Operator Alerts 1.1.11 at `f2ee7e8`, Automations 1.4.9, System Monitor 1.8.1 and Metaharness 0.5.43. Project Manager verified registered Portfolio and Operator Alerts projects on the mini. The cloud replay used fallback `/opt` with `verified_owner=false`. Metaharness inspected Git protection paths under that grant and failed on unrelated invalid JSN scratch metadata before launch. Preserve that check. The mini's native Codex gate is active. Existing bootstrap, dependency and gate-adapter coverage passed 36/36.

`sendNotification` is the shared CLI and native plugin entry. The incident ledger saves text and a link, while the responder rebuilds incident data separately. The scheduler's legacy ID and title nominate a task, and health/direct producers may only name a source. The linked source path, an enabled project registry entry and exact declared task are stronger evidence than a producer label. Installed package provenance identifies a plugin and its revision. Alone it does not prove a writable checkout. Legacy timestamps and incident identity are ledger evidence. A declared source and a safely recognized legacy task tuple are claims until independently matched. No producer receipt, originating process, release or error details can be recovered just from generic alert prose. A recorder hostname proves where it was ingested, and identifies the origin only for a local producer.

Coordinator review confirmed that the original dispatch message reaches every adapter without the retained context. Telegram stores decision routing metadata separately from the incident. A source label can identify a candidate owner but cannot prove the producer originated there. Cloud systemd 257 exposes the inverse OnFailure association on the handler.

## December 13 UTC — bounded alert reservation identity

The persisted decision-reply token limit is present in the legacy dispatch request but absent from the native reservation descriptor and its fingerprint. The owner does not currently validate that decision_reply matches the incident or that the decision-specific turn/token limits survive reservation inspection. This is a source contract defect, not an observed live execution.

## December 13 UTC — native local alert submission migration

The responder still invokes retired direct dispatch after saving its deterministic attempt. The existing generic launch-reuse result alone cannot establish that a preexisting job belongs to the alert. A missing receipt after an uncertain launch must not trigger a new attempt.
