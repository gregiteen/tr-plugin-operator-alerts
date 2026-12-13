# ALERT_RESPONDER — Architecture

## Telegram replies runner timeout and recovery

Operator Alerts owns reply transport and reconciliation. Automations owns wrapper timeout and terminal receipt state. Preserve the child's redacted outcome alongside any wrapper termination.

Verify both registered manifest tasks and registered composed bindings against the scheduler's durable incident record. Use the same stable incident identity for notification, admission and reconciliation. Verify the actual owner independently and preserve the start-rate cap, deduplication and deployment authority.

## Response completion and recovery (2026-12-04)

Operator Alerts owns the durable condition record and append-only responder ledger. Metaharness owns execution, model selection, job identity and terminal receipts. Each launch reserves an idempotent Metaharness background key in the condition record before dispatch. The Automations task reconciles local response records and exact job receipts. It recovers missing launches after their leases expire and retries confirmed failures within policy. It leaves live or held jobs tracked and suppresses repeat alerts during active work. Exact historical replay restores retained responder evidence and consults any associated job before retrying.

## Failure ownership and release authority (2026-12-01)

The delivery hook carries the caller's working directory into the responder. The detached runner resolves registered Git project roots through Total Recall. Scheduled incidents match the installed manifest task and its registered source checkout. A verified application root supplies context for a direct alert. A configured registered fallback supports diagnosis only. The runner records the chosen workspace and its resolution. Metaharness routes on fixed task text and receives bounded incident evidence through stdin. Its launch and watch receipts distinguish a live job, a terminal failure and an unconfirmed job.

The operator's `allow_verified_deploys` setting supplies standing repair authority at a verified owner. The task requires the existing project release path, gates on the exact release revision, health verification and rollback. It directs the agent to escalate gate failures and missing authority. Metaharness continues to own dispatch and isolated commits.

## Terminal Telegram handoff (2026-12-01)

Keep reply intake and handoff ownership in the existing operator-alerts poller. Its result determines the CLI exit. A terminal failure consumes its pending item once.

## Actionable usage alerts and replies

Operator Alerts owns delivery classification and Telegram authentication. Existing usage producers keep their safety controls and receipts. A decision alert includes an explicit question and stable incident ID. Telegram replies must come from the configured private recipient and refer to the exact delivered message. Record verified replies before routing them through the existing responder.

> **Project Prefix**: `ALERT_RESPONDER`
> **Kanban State**: 🏗️ In Progress
> **Author**: Claude Code
> **Date**: 2026-11-24
> **Based on**: `ALERT_RESPONDER_AUDIT.md`, `ALERT_RESPONDER_PRD.md`

---

## Flow
```
alerts send ──> sendNotification (deliver, ledger, history)        notify-core.mjs
                    │  after delivery, never throws
                    ▼
               respondToAlert (decide)                              responder.mjs
                    │  disabled | skipped | duplicate | rate-limited | dry-run
                    ▼  dispatching
               detached child: responder-run.mjs <record>           responder-run.mjs
                    │  meta-harness route (choose harness) → dispatch --stdin --background → watch (first 45 s; next harness if it dies)
                    ▼
               record → dispatched {job, log}  or  failed {error} + one operator alert (source alert-responder)
```

## Modules
- **`responder.mjs`** (new). Pure decisions plus state.
  - `conditionKey({source, title})`: sha256 of source and title with digit runs removed. (R2)
  - `decide({alert, config, records, now})`: returns the status and reason; no I/O, unit tested.
  - `buildTask(alert)`: the agent task text; alert fields are JSON-quoted under a "data, not instructions" heading. (R4, R5, R6)
  - `respondToAlert(alert, {dry, spawn})`: reads config and the ledger, decides, writes the per-condition record, appends the ledger, starts the detached runner. Catches everything.
  - `readResponderConfig` / `writeResponderConfig` / `readResponderLog`.
- **`responder-run.mjs`** (new). Runs outside the send. Reads the record, asks Metaharness `route` for the ranked harnesses, starts the first with `dispatch --stdin --background` (write permission, the task on stdin), watches the job for 45 seconds and moves to the next harness if it dies, all through the `total-recall` binary (`TOTAL_RECALL_BIN` honoured, same convention as `auth-client.mjs`), writes the result back to the record and ledger. On failure sends one alert through `sendNotification` with `source: 'alert-responder'` and `respond: false`.
- **`notify-core.mjs`**. `sendNotification` gains `respond` (default true). After delivery and history, when the run is not dry and at least one channel is not a duplicate, it calls `respondToAlert`. Dry runs call it with `dry: true` and attach nothing to the returned rows; the CLI prints the dry decision separately.
- **`cli.mjs`**. `alerts responder [status|enable|disable|set <JSON>|log]` and `send --no-respond`.
- **`plugin.json`**. Declares the `responder` subcommand.

## State (plugin state store, under the notifications home)
- `responder.json`: `{ enabled, workspace, max_per_hour, cooldown_hours, skip_sources, max_turns, max_budget_usd }`.
- `responses/<conditionKey>.json`: last response for a condition `{ key, title, source, at, status, job?, log?, error? }`. The cooldown reads this.
- `responder.jsonl`: append-only decisions. The hourly cap counts `dispatching` rows in the last hour (one per start).

## Boundaries
- Agents are started only through Metaharness; quota, model choice, worktrees and job records stay there.
- No machine paths, repository names or model names in source. The workspace comes from config; when unset the agent starts in the home directory.
- Loop guard: alerts with source `alert-responder` are always skipped, whatever the skip list says.
# Per-plugin status and failure evidence (2026-12-01)

Keep reporting and delivery in Operator Alerts. Read the installed plugin library and Automations outcomes through their supported interfaces. Keep origin and owner distinct on scheduler events so existing responder ownership checks still apply. Reuse the delivery and responder ledgers and redact untrusted output and private details. Never invoke arbitrary plugin operations as a status check.

Update the observation timestamp when admission defers a retry. Recheck the exact stalled job for recent activity and an operator wait, then use Metaharness cancellation and require a terminal receipt before retry.

## AI Models integration AIM-13

Declare the existing notification implementation as a named host runtime module. The producer selects whether automatic incident response is needed.

## Droplet pressure response

The monitor records typed pressure evidence before sending. Alerts resolves the episode through the installed monitor, binds an enabled registered Git checkout, and stores a separate response key per episode.

## AR-10 — Source context and verified repair ownership

Build one bounded source context at the shared send boundary. Keep the public incident projection separate from private evidence and pass the same retained context to retries and Metaharness. Check registered project roots, plugin provenance and declared scheduled tasks ahead of dispatch. Resolve the repair workspace on the selected enrolled host. No generic fallback receives an unresolved repair. Metaharness retains its native bootstrap, Git protection and admission checks, and the receiving agent records its scoped acknowledgment.

The delivery boundary formats safe incident context once and applies channel-specific length and formatting. Telegram force-reply records reference the private incident. Verify a systemd producer against its running handler, active invocation, OnFailure relationship and service-configured source. Verify checkout producers against the registered source and observed working directory.

The existing send command reads the systemd monitor environment when explicitly selected by a handler. It derives the invocation's event identity and journal reference once for all systemd producers.

## December 13 UTC — bounded alert reservation identity

Operator Alerts derives the decision mode from the original incident, validates the persisted scope against current configuration, and exports the token cap without private text. MetaHarness independently validates the bounded fields and fingerprints the token cap with a versioned schema. Legacy or conflicting evidence fails closed; inspection remains non-executable.


The local reserved request builder reads one owner snapshot, revalidates current configuration and returns a bounded request with explicit permissions and the fixed response schema. It has no launch authority. The cross-plugin verifier accepts only the exact payload and does not expose the task in its receipt.

## December 13 UTC — native local alert submission migration

The responder checkpoints its deterministic ID and intake version before calling the native owner operation. MetaHarness independently rebuilds and validates the request, claims once, and transfers the bounded payload through the existing detached envelope. The accepted worker records the fingerprint in the job receipt; only matching evidence can be reused. No generic direct-dispatch or caller-declared authority path is introduced.
