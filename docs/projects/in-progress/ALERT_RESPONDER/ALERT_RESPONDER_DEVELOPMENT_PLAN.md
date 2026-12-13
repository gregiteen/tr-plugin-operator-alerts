# ALERT_RESPONDER — Development Plan

## Telegram replies runner timeout and recovery

1. Correlate the recovered slot with the prior wrapper timeout. Reproduce JSON completion followed by a child that remains open in an isolated fixture.
2. Verify bounded completion and reply deduplication. Fix teardown or receipt classification if the timeout is reproducible. Confirm a later installed idle slot without sending an external test message.

### Scheduled repair provenance

1. Verify recovery for the observed blocked receipts when Automations can provide the persisted evidence. Cover ordinary and composed schedules, delayed record availability, duplicate sends, known recovery and forged ownership in integration tests.
2. Verify one live eligible incident produces a linked Metaharness job and one terminal responder outcome. Record actionable reasons when admission is held or blocked.

## Response completion and recovery (2026-12-04)

1. Persist incident and attempt identity across dispatch and job termination. Require a structured resolution with verification evidence. Keep the source and job references on recovery receipts.
2. Reconcile through an Operator Alerts task in Automations. Preserve the responder off switch, rate limits, safety guards and authenticated reply handoff. Add exact historical replay and a read-only preview.
3. Run the owner gates on the Mac mini. Use the installed responder and existing incident IDs to verify pickup on the owner nodes. Compare response receipts with exact Metaharness jobs and record any conditions that remain open.

## Failure ownership and release authority (2026-12-01)

1. Restore CLI handoff for ordinary sends while preserving usage and decision handling. Carry the alert origin into the responder and scope deduplication by project.
2. Verify app and scheduled plugin owners from Total Recall. Keep alerts about a guarded owner out of dispatch and log unresolved ownership.
3. Bound dispatch evidence, carry the operator's gated release policy, and handle missing or failed Metaharness observations without duplicate launches.
4. Test the send, ownership, admission, deployment policy and escalation paths on the Mac mini. Run the full owner gates and read the installed status and real route output. Use dry calls and isolated fixtures for incident verification. Leave release and commit to the enclosing harness for this checkout.

## Terminal Telegram handoff (2026-12-01)

Test authenticated success, terminal failure, replay protection and the CLI exit. Run the owner gates before deploying the plugin release.

## Actionable usage alerts and replies

Ship and verify internal-only handling for known routine usage sources first. Verify explicit decision delivery, exact reply correlation, durable and idempotent intake, safe handoff, and a single mesh-selected receiver. Acknowledgement follows durable intake.

> **Project Prefix**: `ALERT_RESPONDER`
> **Kanban State**: 🏗️ In Progress
> **Author**: Claude Code
> **Date**: 2026-11-24
> **Based on Architecture**: `ALERT_RESPONDER_ARCHITECTURE.md`

---

## Phase 0 — Audit and baseline
Audit complete; baseline suite 18/18.

## Phase 1 — Responder
1. `responder.mjs`: key, decide, task text, config and ledger, `respondToAlert`.
2. `responder-run.mjs`: Metaharness route call, record update, failure alert.
3. `notify-core.mjs`: call the responder after delivery; `respond` option.
4. `cli.mjs` and `plugin.json`: `responder` subcommand, `send --no-respond`.
5. `responder.spec.mjs`: decisions (disabled, loop guard, skip list, cooldown, hourly cap, dry run), task text quoting, a send that starts exactly one runner, a responder error that does not fail the send.
6. README and skill: document the responder.

## Phase 2 — Verification
1. Full suite, real exit code.
2. Install the plugin build on the Mac mini, enable the responder, send one real test alert, and read the Metaharness job it started.
3. Confirm a second identical alert is recorded as a duplicate and starts nothing.
# Per-plugin status and failure evidence (2026-12-01)

Deliver the shared status command and owner-attributed receipts in Operator Alerts first. Verify source failures, duplicate delivery, missing evidence and old receipts. Check the scheduled failure handoff through the existing Automations and Metaharness plugin interfaces and identify producer gaps per installed plugin. Roll out gated releases through their owners, then verify across the actual brains.

Test fair inspection under rate limits and recovery of an exact unattended stall. Keep the same incident and require confirmed termination before another attempt.

## AI Models integration AIM-13

Expose the notification module in the manifest, run configured gates and verify host resolution with the AI Models native caller.

## Droplet pressure response

Validate pressure evidence and owner binding, test repeat and fresh episodes, run the exact Mac mini release gates, deploy the pinned sources and verify the production receipt.

## AR-10 — Source context and verified repair ownership

1. Verify producer declarations, runtime versions, project and Mesh identity and the existing dispatch contract.
2. Extend the shared incident ingress and retain bounded structured evidence through deliveries, reconciliation and retries. Resolve the actual owner before acquiring a Metaharness job. Preserve safe operator display and the native gate.
3. Check local and peer ownership, scheduled and health producers, minimal legacy and non-repair callers, and Jobs OnFailure identity. Run focused and configured Mac mini gates. Verify the serving plugin and the real cloud timer and critical repair receipt.

Exercise the real adapter serialization with redacted enriched content and a preserved deep link. Check authenticated Telegram replies recover the original private incident. Check that a known source label from a mismatched origin cannot reach the Metaharness workspace grant.

## December 13 UTC — bounded alert reservation identity

Add source and synthetic tests for decision-reply limits, unexpected mode changes, token-cap fingerprint conflicts, and legacy binding refusal. Keep the actual launch migration and installed acceptance separate.

## December 13 UTC — native local alert submission migration

Migrate the local responder and its reconciliation rules, verify the native owner service and caller fixtures, and document the explicit remote and installed acceptance gaps. Do not activate or deploy the candidate.
