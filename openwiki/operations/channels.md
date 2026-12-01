---
type: operations
title: Channel Operations
description: Configuration and operational details for alert channels (email, SMS, Telegram, webhook, etc.).
tags: [alerts, notifications, operations]
sources:
  - id: openwiki-source-d96a646af58ee94a8d28d637
    resource: repo://notify-core.mjs
generated: { by: "openwiki/0.7.3", at: "2026-11-09T22:07:13.679Z" }
verified:
  - by: openwiki/0.7.3
    at: 2026-11-17T10:21:55.004Z
---

# Channel Operations

This document covers the configuration and operationalization of alert notification channels in the system, including setup, testing, and troubleshooting.

## Supported Channels

The system supports the following notification channels:

- **OS Notifications** (`os`): Native desktop notifications (terminal-notifier on macOS, notify-send on Linux)
- **Email** (`email`): Via SMTP2GO service
- **SMS** (`sms`): Via Telnyx Messaging
- **Telegram** (`telegram`): Via Bot API
- **Webhook** (`webhook`): Generic HTTP webhook
- **GitHub** (`github`): Creates GitHub issues
- **Slack** (`slack`): Via incoming webhook (requires Auth integration)
- **Discord** (`discord`): Via webhook (requires Auth integration)

## Configuration

Channel configurations are loaded from multiple sources with later values overriding earlier ones:

1. Global user config: `~/.total-recall/notifications/config.json`
2. Project-local config: `<repo>/.agent/notify.json`
3. Explicit config file: `--config <file>`

Configuration is channel-specific. Example configuration:

```json
{
  "email": {
    "key_secret": "SMTP2GO_KEY", 
    "to": "secret:OPERATOR_EMAIL", 
    "from": "alerts@your-verified-domain"
  },
  "sms": {
    "key_secret": "TELNYX_KEY", 
    "to": "secret:OPERATOR_PHONE", 
    "from": "+1XXXXXXXXXX"
  }
}
```

### Key Fields

- `*_secret` values are credential references resolved through `total-recall auth secret`
- `to` can be a literal value (if it contains `@` for email or starts with `+` for SMS) or `secret:NAME`
- `from` is typically a service-verified identity (verified email domain, registered phone number, etc.)

Provider-specific requirements:
- **Email**: Requires `from` to be a verified SMTP2GO sender
- **SMS**: Requires `from` to be a Telnyx number/messaging profile
- **Slack/Discord**: Require `url_secret` containing webhook URL
- **Telegram**: Requires `key_secret` with bot token and `to` with recipient chat ID

## Operational Usage

### CLI Commands

Basic commands:

```bash
total-recall alerts send --title "Alert Title" --message "Alert message"
total-recall alerts test  # Dry-run test
total-recall alerts log   # View notification history
```

### Important Flags

- `--json`: Machine-readable output format
- `--event-id`: Unique identifier for alert deduplication
- `--dry-run`: Test channel configuration without sending
- `--quiet-hours HH-HH`: Suppress non-critical alerts during specified hours

### Status Tracking

Each notification generates a receipt with:
- `status`: `accepted` (provider accepted), `failed`, `suppressed`, etc.
- `provider_id`: Provider-assigned identifier (where available)
- `persistence`: `unverified` if ledger write failed

Delivery states are tracked in:
- `~/.total-recall/notifications/sent.jsonl` (sent notifications)
- `~/.total-recall/notifications/notification-history.jsonl` (alert content)
- Reservation records for in-flight submissions

## Network Requirements

Channel adapters connect to:
- `api.smtp2go.com` (Email)
- `api.telnyx.com` (SMS)
- `api.telegram.org` (Telegram)
- `api.github.com` (GitHub)
- Configured webhook endpoints (Slack, Discord, generic)

## Implementation Notes

- **Resilience**: Each `eventId` is reserved before submission to prevent duplicates
- **Security**: Credentials and private webhooks must be stored in auth and referenced via `*_secret`
- **Backpressure**: Quiet hours suppress non-critical alerts during configured hours
- **Auditability**: All alerts are logged with full content and transmission results
