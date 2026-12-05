---
type: architecture
title: Core Architecture
description: Components, persisted state and configuration layering of the Operator Alerts plugin.
tags: [architecture, notifications, alerts, state]
sources:
  - id: openwiki-source-42e1bef72df8539842a14a49
    resource: repo://docs/projects/in-progress/OPERATOR_ALERTS_CARD/OPERATOR_ALERTS_CARD_ARCHITECTURE.md
  - id: openwiki-source-d96a646af58ee94a8d28d637
    resource: repo://notify-core.mjs
generated: { by: "openwiki/0.7.3", at: "2026-11-09T22:07:13.679Z" }
---

# Core Architecture

Operator Alerts is a Total Recall plugin whose runtime module is [notify-core.mjs](../../notify-core.mjs) (`runtime.modules.notifications` in [plugin.json](../../plugin.json)). The CLI handler [cli.mjs](../../cli.mjs) calls it; a router, a detached responder and a browser panel sit around it.

## Modules

| File | Role |
| --- | --- |
| [notify-core.mjs](../../notify-core.mjs) | `sendNotification`, channel adapters, config loading, ledger, history, reservations, incidents, receipts, `notificationStatus`, Telegram reply polling |
| [source-context.mjs](../../source-context.mjs) | Redaction (`safeAlertText`), source context capture, owner resolution — see [Source Context and Incidents](source-context.md) |
| [responder.mjs](../../responder.mjs), [responder-run.mjs](../../responder-run.mjs), [responder-reconcile.mjs](../../responder-reconcile.mjs) | Automatic investigation of delivered alerts — see [Alert Responder](../workflows/responder.md) |
| [pressure-response.mjs](../../pressure-response.mjs) | Recognises System Monitor pressure events (`mesh-pressure-<24 hex>`) and verifies them against the System Monitor plugin |
| [webpush.mjs](../../webpush.mjs), [push-subscriptions.mjs](../../push-subscriptions.mjs), [push-http.mjs](../../push-http.mjs), [push-router.mjs](../../push-router.mjs), [push-auth.mjs](../../push-auth.mjs), [push-cli.mjs](../../push-cli.mjs) | Web Push channel — see [Web Push](../operations/web-push.md) |
| [auth-client.mjs](../../auth-client.mjs) | Secret reads through `total-recall auth secret` — see [Auth Integration](../integrations/auth.md) |
| [ssss-store.mjs](../../ssss-store.mjs) | Binds `PluginStateStore` to the installed `total-recall-brain` package (or `TR_PACKAGE_ROOT`) and adds `writeInProcess` / `appendInProcess` |
| [ui/home.js](../../ui/home.js), [ui/push.js](../../ui/push.js), [ui/chunks](../../ui/chunks) | Browser panels — see [Dispatch Watch UI](../operations/dispatch-watch.md) |

`ssss-store.mjs` throws at import if `TR_PACKAGE_ROOT` does not point to a package named `total-recall-brain`.

## State on disk

State root is `TR_NOTIFY_HOME`, default `~/.total-recall/notifications` ([notify-core.mjs:20](../../notify-core.mjs)). All files are `PluginStateStore` documents owned by plugin `operator-alerts`.

| Path under the root | Content |
| --- | --- |
| `config.json` | Saved channel settings (`alerts config set`) |
| `sent.jsonl` | Delivery ledger: one row per channel result, plus `internal` rows for suppressed usage signals |
| `notification-history.jsonl` | One row per send with at least one accepted channel: title, message, results, severity, source |
| `reservations/<sha256>.json` | Per source/event/channel reservation (`reserved`, `accepted`, `unknown`, `retryable`) |
| `incidents/<incident id>.json` | Retained incident (see [Source Context and Incidents](source-context.md)) |
| `acknowledgements/<receipt>.json` | Operator acknowledgement of a delivery receipt |
| `telegram-decisions-<sha256 of chat>.json` | Telegram decision messages, update offset and pending replies; messages expire after 7 days (`DECISION_TTL_MS`) |
| `web-push-subscriptions.json` | Enrolled Web Push subscriptions |
| `responder.json`, `responder.jsonl`, `responses/<key>.json` | Responder policy, responder ledger, per-condition response records |

## Configuration layering

`loadConfig(cwd, explicit)` merges three layers per channel, later keys overriding earlier ones ([notify-core.mjs:217](../../notify-core.mjs)):

```mermaid
graph TD
    A["Saved settings: config.json (alerts config set)"] --> D[Merged per-channel config]
    B["Project: <cwd>/.agent/notify.json"] --> D
    C["--config file"] --> D
    D --> E[Channel adapters]
```

`validateSettings` rejects any channel without an adapter (except `expo`), non-object channel configs, plain `key`, `token`, `password`, `api_key` or `url` fields, and `*_secret` values not matching `^[A-Z][A-Z0-9_]*$`. A `webpush` config may only contain `endpoint_origins` and `navigate`.

## Dispatch outline

1. `sendNotification` sanitises title (200 chars), message (2000), event ID and source with `safeAlertText`, captures source context and persists the incident (non-dry runs).
2. Usage-signal alerts from `meta-harness` (`meta-harness-(runaway|usage|wall)-` event IDs) and `ai-models` (title `Ecosystem Spend/Velocity Alert…`) without a decision question are recorded as an `internal` row with status `suppressed` and reason `no-operator-decision`.
3. For each channel: quiet-hours check, ledger duplicate check, reservation, adapter call, ledger and reservation write.
4. If any channel was accepted, a history row is appended.
5. The responder is offered the alert unless `respond` is false. See [Dispatch Workflow](../workflows/dispatch.md) for details.

## Scheduled tasks

[plugin.json](../../plugin.json) `tasks` declares two every-minute tasks: `telegram-replies --json` (placement `selected-node`, timeout 30000 ms) and `responder-reconcile --json` (placement `per-node`, timeout 60000 ms).
