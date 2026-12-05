---
type: reference
title: Channel Operations
description: Configuration, required fields and delivery behaviour of every alert channel adapter.
tags: [alerts, notifications, operations, channels]
sources:
  - id: openwiki-source-d96a646af58ee94a8d28d637
    resource: repo://notify-core.mjs
generated: { by: "openwiki/0.7.3", at: "2026-11-09T22:07:13.679Z" }
---

# Channel Operations

Adapters are the `ADAPTERS` table in [notify-core.mjs:367](../../notify-core.mjs). Layering of configuration is described in [Core Architecture](../architecture/core.md#configuration-layering).

## Channels

| Channel | Config fields | Behaviour |
| --- | --- | --- |
| `os` | none | macOS: `terminal-notifier` 3 or later (found on `PATH`, `/opt/homebrew/bin`, `/usr/local/bin`), run with `-open vibebrain-remote://operator-alerts/incident/<id>` and `-group operator-alert-<id>`. Other platforms: `notify-send`. Never suppressed by quiet hours. A missing or too-old `terminal-notifier` fails before an attempt is counted. |
| `email` | `to`, `from`, `key_secret` | SMTP2GO `POST https://api.smtp2go.com/v3/email/send`; accepted only if `data.succeeded >= 1` and `data.email_id` exist; `provider_id` is the email ID. |
| `sms` | `to`, `from`, `key_secret` | Telnyx `POST https://api.telnyx.com/v2/messages`; needs `data.id`. |
| `slack` | `url_secret` | Incoming webhook; accepted only when the body is `ok`; colour from severity. |
| `discord` | `url_secret` | Webhook with `wait=true`; needs a returned `id`; `allowed_mentions` are disabled. |
| `telegram` | `to`, `key_secret`, optional `parse_mode`, `silent` | Bot API `sendMessage`; needs `result.message_id`. Decision alerts require a private chat ID (`^[1-9][0-9]{0,15}$`) and register the message for replies. |
| `webpush` | `endpoint_origins`, `navigate` | See [Web Push](web-push.md). |
| `webhook` | `url_secret` | JSON `{title, message, event_id, severity, source}` to the referenced URL. |
| `github` | `repo` (`owner/name`), `key_secret`, optional `labels` | Creates an issue at `api.github.com`; needs an integer `number`. |

`to` is a literal or `secret:NAME`. Every `*_secret` field names an Auth secret read with `total-recall auth secret get NAME --json` ([Auth Integration](../integrations/auth.md)). `slack`, `discord` and `webhook` fail with "requires an Auth URL reference" when `url_secret` is absent. `validateSettings` also accepts a config block named `expo`, which has no adapter.

All HTTP posts require an `https:` URL without credentials, time out after 10 s, and refuse redirects. Provider errors are reduced to `Notification endpoint rejected the request (HTTP <n>)`.

Example:

```json
{
  "email": { "key_secret": "SMTP2GO_KEY", "to": "secret:OPERATOR_EMAIL", "from": "alerts@your-verified-domain" },
  "sms":   { "key_secret": "TELNYX_KEY", "to": "secret:OPERATOR_PHONE", "from": "+1XXXXXXXXXX" }
}
```

Save a channel with `total-recall alerts config set <channel> '<JSON>'`; view the merged result with `total-recall alerts config`.

## Receipts and states

Ledger rows (`sent.jsonl`) carry `channel`, `event_id`, `incident_id`, `source`, `at`, `status`, optional `provider_id`, `error`, `outcome: "unknown"`, `persistence: "unverified"` and `owner`. Statuses: `accepted`, `failed`, `pending`, `duplicate`, `suppressed`, `dry-run`.

`alerts status [--plugin ID] [--watch] [--check] [--json]` returns `configuredChannels`, up to 12 `recentReceipts` (newest first), and with `--plugin` a `coverage` of `observed` or `unobserved`. `--watch` limits to delivery receipts and adds a receipt reference and `acknowledgedAt`. `--check` adds `channelChecks` from a local dry run. Receipts are attributed to the row's `owner` or `source`.

`alerts acknowledge --receipt <64 hex>` records review of a delivery receipt; `alerts log [--limit N] [--json]` prints ledger rows (limit 1–1000, default 20).

## Network destinations

`api.smtp2go.com`, `api.telnyx.com`, `api.telegram.org`, `api.github.com`, the approved Web Push service origins, and the HTTPS webhook URLs held in Auth.
