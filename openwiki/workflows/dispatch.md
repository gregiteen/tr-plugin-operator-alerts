---
type: guide
title: Dispatch Workflow
description: Step-by-step flow of `total-recall alerts send`, from validation through channel delivery, ledger writes and the responder handoff.
tags: [workflow, alerts, notifications, dispatch]
sources:
  - id: openwiki-source-6e6e0516c7e2cc93dd718b69
    resource: repo://cli.mjs
  - id: openwiki-source-d96a646af58ee94a8d28d637
    resource: repo://notify-core.mjs
generated: { by: "openwiki/0.7.3", at: "2026-11-09T22:07:13.679Z" }
---

# Dispatch Workflow

Entry points: `alerts send` and `alerts test` in [cli.mjs:156](../../cli.mjs), implemented by `sendNotification` in [notify-core.mjs:527](../../notify-core.mjs).

## 1. Request

```bash
total-recall alerts send --title "Service Down" --message "API unresponsive" \
  --channels email,slack --severity high --source my-plugin --event-id my-plugin-down-1 --json
```

Flags ([cli.mjs:8](../../cli.mjs)): `--title`, `--message` (both required for `send`), `--channels` (comma list; default is every configured channel, or `os` when none is configured), `--event-id`, `--context-json`, `--systemd-failure --component ID --unit SERVICE`, `--incident-url`, `--decision-question`, `--severity info|high|critical` (default `info`; `high` when `--systemd-failure`), `--source`, `--failure`, `--respond`, `--no-respond`, `--quiet-hours 22-7`, `--config FILE`, `--dry-run`, `--json`. `alerts test` is a dry run of every configured channel with a fixed title.

A decision alert (`--decision-question`, at most 500 characters) needs both a stable event ID and an owner `--source`; the question is appended to the message as `Decision needed: …` and the Telegram adapter sends it as a force-reply message. Event IDs that do not match `^[\w.:-]{1,256}$` are replaced with `event-<sha256>`. The source must match `^[a-z][a-z0-9-]{0,63}$` or it is recorded empty.

## 2. Incident and suppression

Non-dry sends persist the incident ([Source Context and Incidents](../architecture/source-context.md)). Usage signals from `meta-harness` and `ai-models` without a decision question stop here with an `internal`/`suppressed`/`no-operator-decision` ledger row.

## 3. Per-channel delivery

For each distinct channel, in order:

1. Unknown channel → `failed`, error `Notification channel is unavailable`.
2. Quiet hours: when `--quiet-hours S-E` matches the current local hour and severity is not `high` or `critical`, every channel except `os` is `suppressed` with reason `quiet-hours`. Ranges may wrap midnight.
3. Duplicate: an earlier `accepted` ledger row for the same channel and incident (or event ID and source) gives `duplicate`.
4. Reservation (non-dry, with an event ID): a reservation record per source, event and channel. `accepted` → `duplicate`; an existing non-`retryable` record → `pending` ("Prior submission requires reconciliation"); a version conflict → `pending`.
5. The adapter runs ([Channel Operations](../operations/channels.md)). Success gives `accepted` (or `dry-run`); an error gives `failed` with a redacted error, plus `outcome: "unknown"` if a request was already attempted.
6. The reservation becomes `accepted`, `unknown` (attempted) or `retryable`, and the row is appended to `sent.jsonl`. If these writes fail, the row gets `persistence: "unverified"`.

After the loop, a history row is appended when any channel was accepted; failure there marks accepted rows `persistence: "unverified"`.

The CLI exits 1 when any row is `failed` or `pending`, or has unverified persistence. With `--dry-run --json`, each row also carries `source_context`.

## 4. Responder handoff

The CLI sets `respond` for `--respond`, `--failure`, `--systemd-failure`, or `--source automations`, unless `--no-respond` or `alerts test`. `sendNotification` calls `respondToAlert` when `respond` is true, there is no decision question, and either the event is a System Monitor pressure event or at least one row is not `duplicate`. The responder result is printed to stderr as `responder: <status> (<reason>)`; it is not part of the JSON rows. See [Alert Responder](responder.md).

Decision replies take a different route: `alerts telegram-replies` polls Telegram and hands an authenticated reply to the responder ([notify-core.mjs:264](../../notify-core.mjs)).

## Related pages

- [Core Architecture](../architecture/core.md)
- [Channel Operations](../operations/channels.md)
- [CLI Reference](../operations/cli.md)
