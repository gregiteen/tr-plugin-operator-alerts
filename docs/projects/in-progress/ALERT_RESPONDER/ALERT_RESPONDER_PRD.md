# ALERT_RESPONDER — PRD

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
- **R5 — Safe by instruction.** The task tells the agent to fix at the source when the fix is local and reversible, and to report instead of acting when a fix would push, publish, deploy, delete data, spend money or change credentials.
- **R6 — Outcome reaches the operator.** The agent ends by sending one alert with source `alert-responder` saying what it found and did. If the agent could not be started, the responder sends that alert itself, once per condition.
- **R7 — Off until enabled.** `total-recall alerts responder enable` turns it on for this machine; `disable` turns it off. Settings: workspace, hourly cap, cooldown hours, skip sources, turn and budget limits.
- **R8 — Evidence.** Every decision (dispatched, duplicate, rate-limited, skipped, disabled, failed) is appended to a responder ledger and readable with `total-recall alerts responder log`.
- **R9 — Dry run.** `alerts send --dry-run` reports what the responder would do without starting anything.

## Non-goals
- Running or supervising agents (Metaharness owns that).
- Fixing the individual alerts listed in audit A-005 (their owning plugins).
