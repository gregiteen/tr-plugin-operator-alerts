---
type: guide
title: Alert Responder
description: How a delivered failure alert starts a Metaharness agent at its registered owner, and how the reconciler verifies and recovers the job.
tags: [responder, metaharness, reconcile, workflow]
sources:
  - id: responder
    resource: repo://responder.mjs
  - id: responder-run
    resource: repo://responder-run.mjs
  - id: responder-reconcile
    resource: repo://responder-reconcile.mjs
  - id: pressure
    resource: repo://pressure-response.mjs
---

# Alert Responder

The responder turns a delivered alert into an investigation. It is off by default (`enabled: false`). Decisions and records live in [responder.mjs](../../responder.mjs); the detached runner is [responder-run.mjs](../../responder-run.mjs); recovery is [responder-reconcile.mjs](../../responder-reconcile.mjs).

## Settings

`alerts responder [status|enable|disable|log [--limit N]]` and `alerts responder set <JSON>`. Defaults and validation ([responder.mjs:21](../../responder.mjs)):

| Setting | Default | Rule |
| --- | --- | --- |
| `enabled` | `false` | boolean |
| `workspace` | `null` | absolute path or null |
| `system_monitor_workspace` | `null` | absolute path or null; registered Git checkout of the linked System Monitor plugin |
| `repair_node` | `null` | Mesh node name matching `^[a-zA-Z0-9][a-zA-Z0-9.-]{0,252}$` |
| `max_per_hour` | `4` | integer 1–60 |
| `cooldown_hours` | `6` | number above 0, at most 168 |
| `skip_sources` | `[]` | list of source names (also matches a scheduled task's plugin id) |
| `max_turns` | `60` | positive integer |
| `max_budget_usd` | `null` | positive number or null |
| `allow_verified_deploys` | `false` | boolean |

`responder log` accepts a limit from 1 to 1000 (default 20). Unknown keys are rejected.

## Admission (`decide`)

An alert is skipped when its source is `alert-responder` (`RESPONDER_SOURCE`), when the responder is disabled, when it is a failure of the plugin's own `telegram-replies` or `responder-reconcile` task, when it comes from `meta-harness` and looks like a circuit-breaker, runaway, velocity, quota or usage-guard message or relates to a known response job, or when its source (or scheduled plugin) is in `skip_sources`. A condition already tracked as `dispatching`, `dispatched`, `retrying`, a failed record with attempts, or a `resolved`/`blocked` record inside the cooldown (or with the same event ID) is a `duplicate`. More than `max_per_hour` starts in the last hour gives `rate-limited`, which records a `retrying` response to be started later.

The condition key ([responder.mjs:118](../../responder.mjs)) hashes the source and event ID for System Monitor pressure events and operator replies; source, node, component and operation for alerts with source context; otherwise source, a digit-normalised title and the Git root of `cwd`. Recurring monitors therefore share one response.

## Starting the job

`respondToAlert` writes a `responses/<key>.json` record with status `dispatching` and spawns a detached `node responder-run.mjs <record>` ([responder.mjs:187](../../responder.mjs)). The runner:

1. For System Monitor pressure episodes, requires `system_monitor_workspace` to verify as the registered System Monitor checkout; otherwise the record becomes `blocked`. The task is read-only diagnosis and `allow_verified_deploys` is forced false.
2. Otherwise requires `origin.verified` on the incident's source context and a unique registered owner checkout (on this node, or on the `repair_node`, or found by asking enrolled peers through Mesh `alerts responder-owner`). With no owner the record is `blocked`.
3. Runs `total-recall meta-harness route … --json` (adding `--role repair` for `system-monitor` alerts), then tries up to three distinct harnesses, preferring ones not used by earlier attempts. Each is started with `meta-harness dispatch --stdin --background`.
4. The dispatch request ([responder-run.mjs:33](../../responder-run.mjs)) always carries `priority: "critical"`, so Metaharness drains alert responses right after mission work. It also carries `role: "repair"` for System Monitor alerts, `permissions.read: true`, `permissions.write` only for a verified owner with `allow_verified_deploys`, `maxTurns`, the chosen `model`, a `backgroundKey`, `maxBudgetUsd` when set, and a `resultSchema` requiring `resolution` (`resolved`, `blocked` or `retry`), `summary` and `evidence`.
5. Watches the new job for up to 45 s (`SETTLE_MS`) in 5 s steps; a job that fails inside the window counts as a failed start and the next harness is tried. A held-for-capacity job is recorded as `queued`.

The task text ([responder.mjs:163](../../responder.mjs)) quotes the alert as untrusted JSON data and forbids push, publication, deletion, spending or credential changes unless `allow_verified_deploys` is set and the owner is verified. It tells the agent to acknowledge Total Recall preflight in the real checkout, and to escalate with `alerts send --source alert-responder --no-respond` using event ID `alert-responder-needs-<key>`.

## Operator replies

`alerts telegram-replies` accepts only replies from the configured private chat to a stored decision message. The reply starts a response with the responder forced enabled, `max_turns` at most 8, `max_tokens` 96000, no result schema, and at most two reply attempts, retried after 15 minutes.

## Reconciliation

The scheduled `responder-reconcile --json` task (every minute, per node) calls `reconcileResponses` ([responder-reconcile.mjs:64](../../responder-reconcile.mjs)), handling up to 8 records per run:

- A record in `dispatching` younger than the 15-minute lease (`DISPATCH_LEASE_MS`) is left alone.
- `dispatching`/`dispatched`: observe the job with `meta-harness watch --result`. A terminal job with `resolution: resolved`, a summary and evidence becomes `resolved`; `blocked` becomes `blocked`; anything else becomes `retrying` (retry after 5 minutes × attempt) and after 3 attempts (`MAX_RESPONSE_ATTEMPTS`) `blocked`. A job stalled with no waiting approvals for a full lease is stopped with `meta-harness cancel` while the responder is enabled; a missing job after the lease is retried.
- `blocked`: with the responder enabled, one `high` alert `Alert follow-up needs attention: …` from source `alert-responder` is sent (`respond: false`), then `notification_at` is recorded.
- `failed`/`retrying`: held-capacity job IDs found in earlier errors are adopted; otherwise admission is rechecked and a new attempt starts.
- Older skipped `meta-harness` alerts from the last 24 hours are replayed.

Flags: `--event-id ID` (limits to one condition and retries immediately), `--dry-run`, `--json`, `--replay-pressure`. `--replay-pressure --event-id mesh-pressure-<24 hex>` re-verifies a retained, unreviewed System Monitor incident against local load history and starts the regular response without another notification. The command exits 1 when `ok` is false.

Receipts omit the incident text, task and attempt data (`responseReceipt`).
