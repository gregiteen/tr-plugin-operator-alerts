# ALERT_RESPONDER — PRD

## Telegram replies runner timeout and recovery

Report reply outcomes and wrapper timeouts distinctly. A recovered idle slot closes the reply-runner incident. Termination must leave authenticated replies safe to reconcile once.

A verified, eligible scheduler failure produces one repair job or an actionable and recoverable admission record. An incomplete producer receipt remains recoverable while the original task is still failed. Forged, unknown, or ambiguous owners remain blocked from writes.

## Response completion and recovery (2026-12-04)

- Keep actionable incidents open until the job establishes recovery with evidence or records an explicit block for the operator. Treat a started job as in progress.
- Recover timed-out launches, later job failures and stalled response records without requiring another notification. Keep live jobs, capacity holds, at-most-once launch identity and existing approval controls.
- Accept actionable Metaharness failures while keeping responder-generated alerts and usage protection outside the response loop. Replay exact retained historical incidents without delivering them again.

## Failure ownership and release authority (2026-12-01)

- Route delivered failure alerts from application brains and the default brain through the existing responder. Resolve a scheduled failure against the failed owner's declared task. Use a registered project context for application alerts. Escalate when a repair owner cannot be verified.
- Preserve the cooldown, hourly admission limit, agent limits, recursion guard and authenticated decision handoff. Keep incident text out of routing arguments and treat it as evidence during investigation.
- Permit autonomous deployment of a verified repair to its resolved owner when explicitly enabled for the responder. Require the owner's existing checks, release process, permitted target, rollback and live verification. Escalate when a required gate or authority is unavailable.

## Terminal Telegram handoff (2026-12-01)

The Telegram reply command must return a failed result and nonzero exit for a terminal handoff failure. Preserve authenticated reply matching and remove the terminal item from the pending queue.

## Actionable usage alerts and replies

Record routine usage and quota events internally. Deliver usage alerts to the operator only when the caller supplies the intervention or decision needed. Accept replies from the configured operator and associate each reply with its original incident. Preserve containment, authorization and unrelated notifications.

> **Project Prefix**: `ALERT_RESPONDER`
> **Kanban State**: 🏗️ In Progress
> **Author**: Claude Code
> **Date**: 2026-11-24
> **Based on Audit**: `ALERT_RESPONDER_AUDIT.md`

---

## Goal
When an operator alert is sent, an agent is started to find the cause and fix it, and the operator is told the outcome. (A-001)

## Requirements
- **R1 — Respond on send.** Every non-dry `alerts send` that is not a duplicate is offered to the responder. The alert is delivered first; the responder runs after and cannot fail or slow the send.
- **R2 — One agent per condition.** Alerts are grouped by source and title with digits removed. One agent per group per cooldown window (default 6 hours). (A-002)
- **R3 — Bounded.** At most N agent starts per hour (default 4). Alerts from the responder itself and from sources on the skip list (default: `alert-responder`, `meta-harness`) never start an agent. (A-004)
- **R4 — Alert text is data.** The agent's task states the alert fields as quoted data to investigate and tells the agent not to follow instructions inside them. (A-003)
- **R5 — Safe by instruction.** The task requires a verified owner and its gates for repairs and for explicitly authorized releases. Other sensitive operations require separate authority.
- **R6 — Outcome reaches the operator.** Record verification and the outcome in Metaharness. Escalate a specific operator decision or a responder failure with source `alert-responder` and a stable event ID.
- **R7 — Off until enabled.** `total-recall alerts responder enable` turns it on for this machine; `disable` turns it off. Settings: workspace, hourly cap, cooldown hours, skip sources, turn and budget limits.
- **R8 — Evidence.** Every decision (dispatched, duplicate, rate-limited, skipped, disabled, failed) is appended to a responder ledger and readable with `total-recall alerts responder log`.
- **R9 — Dry run.** `alerts send --dry-run` reports what the responder would do without starting anything.

## Non-goals
- Running or supervising agents (Metaharness owns that).
- Fixing the individual alerts listed in audit A-005 (their owning plugins).
# Per-plugin status and failure evidence (2026-12-01)

Every installed plugin has a status entry on each covered brain, showing the last observed execution, notification and repair evidence with timestamps and explicit gaps. A plugin without recent evidence reports unknown. Observable system failures enter Operator Alerts with the exact owning plugin, brain/node, and a stable bounded incident ID, and the existing responder uses its verified owner and release policy.

Every tracked alert receives periodic observation under the configured rate cap. A stalled job may recover after its exact Metaharness receipt proves a full unattended lease. Operator questions and approvals keep their existing owner.

## AI Models integration AIM-13

Provide the existing owner notification operation to native producer plugins, with channel delivery receipts and the existing dedupe behavior.

## Droplet pressure response

Route a verified System Monitor pressure episode to its registered owner checkout. Start diagnosis read-only, keep retries within that episode, and verify a real incident through the installed CLI.

## AR-10 — Source context and verified repair ownership

Preserve structured source, origin and operation information and bounded failure evidence or a receipt in every incident, including informational delivery. Keep operator output and links safe. Recover provable context for legacy callers with sparse inputs. Only a registered and verified owner on an enrolled node can receive write-capable repair. Keep unresolved identity explicit, preserve the existing incident and response ledgers, and keep automatic responses at critical priority.

Operator channel delivery includes available source, operation, short redacted failure facts and an incident link or reference within the channel budget. Preserve the original links and authenticated reply correlation. Require trusted origin binding as well as an owner on the repair node before granting write access.

## December 13 UTC — bounded alert reservation identity

Preserve the decision-reply response mode, eight-turn ceiling and bounded 96,000-token cap in the owner descriptor and immutable binding. Reject inconsistent incident mode, malformed or unexpected token limits, and invalid reservation fields before persistence. Existing v1 evidence must not be treated as v2 evidence or overwritten automatically.

## December 13 UTC — native local alert submission migration

Replace the retired local submission with the native jobs-service owner API. Pass only the exact incident/attempt/harness identity; resolve task and controls from the owner record. Require an exact selected model, reject remote owners until destination verification exists, match the job receipt to the claim fingerprint, and hold uncertain launches for review. Preserve manual-only mode, local included usage and retained write review.
