---
type: concept
title: Source Context and Incidents
description: How an alert is bound to its source, redacted, retained as an incident and resolved to a registered owner checkout.
tags: [incidents, source-context, owner, redaction]
sources:
  - id: source-context
    resource: repo://source-context.mjs
  - id: notify-core
    resource: repo://notify-core.mjs
---

# Source Context and Incidents

## Redaction

`safeAlertText(value, length)` ([source-context.mjs:24](../../source-context.mjs)) redacts private-key blocks, `bearer`/`basic` credentials, `password|secret|token|api_key|authorization|cookie|credential` assignments, `sk-`/GitHub/Slack token shapes, Telegram bot tokens, `+` phone numbers, email addresses and URLs with credentials, strips control characters, and truncates. `scrubAlertUrl` removes sensitive query keys and hash fragments. Title, message, event ID, source and decision text all pass through it in `sendNotification`.

## Source context

`captureSourceContext(alert, provided)` builds a context object recorded with the incident:

- `provided` comes from `--context-json` (an object of at most 8192 bytes) or from `--systemd-failure`. `parseSourceContext` keeps only an allow-list: `kind` (`application`, `service`, `plugin`, `scheduled`, `health`, `operator`), `component`, `node`, `operation`, `invocationId`, `release`, `result`, `exitCode`, `exitStatus`, `evidenceSummary` (240 chars), `evidence` (1200) and a `receipt` of kind `systemd-journal`, `automation-run`, `plugin-run`, `health-check` or `incident`.
- The context adds `source`, `recordedNode` (host name), `kind` (defaulting to `scheduled`, `plugin`, `application` or `legacy`), the plugin id and version when the source is an installed valid plugin, a `declaredEvent` when the event ID matches an `alerts.events` entry of its manifest, and `owner` (`registered-locally` or `unresolved`).
- `origin.verified` is true only with a binding: `systemd-failure-unit` (Linux, the handler's unit, invocation ID and `TR_ALERT_SOURCE` verified through `systemctl show`), `registered-caller-checkout` (the caller's working directory lies inside the resolved owner checkout), or `scheduled-failure-record` (set by `attachScheduledOrigin` for `--source automations` when the plugin record holds a matching failed task outcome).

`systemdFailureContext` ([source-context.mjs:152](../../source-context.mjs)) reads `MONITOR_UNIT`, `MONITOR_INVOCATION_ID`, `MONITOR_SERVICE_RESULT`, `MONITOR_EXIT_CODE` and `MONITOR_EXIT_STATUS`, rejects a `success` result, and derives the event ID `systemd:<node>:<unit>:<invocation id>`. The CLI rejects `--systemd-failure` together with `--event-id` or `--context-json`.

## Incidents

Every non-dry `sendNotification` persists an incident before delivery ([notify-core.mjs:553](../../notify-core.mjs)). Its ID is `sha256(JSON [source or "operator-alerts", eventId])` for alerts with an event ID, otherwise 32 random bytes in hex. An existing incident with the same ID is kept, so retries deliver the retained title, message, severity and context. Stored fields: `id`, `title`, `message` (with `Decision needed: …` appended for decision alerts), `source`, `severity`, `eventId`, `createdAt`, `reviewedAt`, `sourceUrl`, `sourceContext`.

`--incident-url` must be an absolute HTTPS URL without credentials (at most 4096 characters); sensitive query and hash parts are removed.

Operator-facing reads expose only a safe summary (`id`, `title`, `source`, `severity`, `createdAt`, `reviewedAt`, optional `sourceKind`, `ownerState`, `sourceUrl`):

- `alerts incidents --state unreviewed|archived [--cursor C] [--limit N]` — newest first; limit 1–100 (CLI default 20); the cursor is base64url of `{createdAt, id}`.
- `alerts incident --id <64 hex>`
- `alerts review-incident --id <64 hex>` — sets `reviewedAt`; a reviewed incident moves to `archived`.

The incident directory is `<state root>/incidents`, or `$TR_PLUGIN_STATE_DIR/incidents` when the HTTP runner selects a registered project brain ([notify-core.mjs:85](../../notify-core.mjs)).

On macOS the `os` channel opens `vibebrain-remote://operator-alerts/incident/<id>` when the notification is clicked ([notify-core.mjs:78](../../notify-core.mjs)).

## Owner resolution

`resolveLocalOwner` ([source-context.mjs:120](../../source-context.mjs)) maps an alert to a registered Git checkout on the current node. It refuses `meta-harness`, `alert-responder`, and `automations` alerts without a verified declared task. A source that is a valid, linked plugin resolves to the unique enabled registered project whose path is the plugin directory; otherwise the unique enabled project named like the source. `verifyLocalOwner` additionally requires `git rev-parse --show-toplevel` to equal the workspace. The CLI exposes this as `alerts responder-owner --json` (incident identity on stdin, at most 8192 bytes), which peers call over Mesh.

## Delivery message enrichment

`formatDeliveryMessage` appends whole lines — `From <component>`, `Operation <op>`, an evidence summary (or result and exit status) and `Incident <url or id>` — to the delivered message when the title and message do not already contain them and the channel's length budget allows (`os` 1000, `sms` 1400, `slack` 3000, `discord` 3900, `telegram` 3800, `webpush` 2400, others 4000). Slack and HTML-mode Telegram get entity escaping; `MarkdownV2` and `Markdown` get character escaping ([notify-core.mjs:312](../../notify-core.mjs)).
