---
type: core-component
title: Core Notification System
description: Provides a unified interface for sending operator alerts across multiple channels, including email, SMS, Slack, and more. Handles configuration, persistence, and delivery guarantees.
tags: [notifications, core-functionality]
verified:
  - by: openwiki/0.7.3
    at: 2026-11-07T04:00:43.392Z
---

## Overview

The Core Notification System enables sending alerts to operators through multiple channels, such as email, SMS, Slack, Telegram, and others. It abstracts provider-specific details behind a generic interface, ensuring delivery guarantees and persistent history.

## Key Responsibilities

1. **Channel Abstraction**: Supports multiple notification channels (email, SMS, Slack, etc.) with a consistent interface.
2. **Configuration Management**: Merges settings from environment variables, configuration files, and runtime updates.
3. **Delivery Guarantees**: Ensures messages are delivered and recorded, even in the face of failures.
4. **Quiet Hours**: Suppresses non-critical notifications during specified hours, unless they are critical.
5. **Persistence**: Maintains a ledger of all sent notifications and their outcomes.

## Components

### Configuration Manager

Responsible for loading and merging configuration settings from multiple sources:

- **Environment Variables**: Credentials and keys are obtained via environment-secrets.
- **Configuration Files**: Configuration is read from local files (`notify.json`) and merged.
- **Runtime Updates**: Channels can be configured dynamically via the `setNotificationChannel` function.

Evidence:  
- `notify-core.mjs:loadConfig`  
- `notify-core.mjs:setNotificationChannel`

### Channel Adapters

Each notification channel has its own adapter that handles provider-specific communication:

- **Email**: Uses SMTP2GO's API for email delivery.  
- **SMS**: Integrates with Telnyx Messaging API.  
- **Slack**: Posts messages via Slack's incoming webhooks.  
- **Telegram**: Sends messages through the Telegram Bot API.  

Evidence:  
- `notify-core.mjs:ADAPTERS`

### Persistence Mechanism

Maintains a ledger of notifications using an append-only JSONL file (`sent.jsonl`) for recording outcomes:

- **Ledger**: Stores details of each notification attempt, including status and provider IDs.  
- **Reservations**: Ensures concurrent submissions for the same event are handled correctly.  

Evidence:  
- `notify-core.mjs:reserve`  
- `notify-core.mjs:readNotificationLedger`

### CLI Interface

Provides a command-line interface for sending notifications, testing channels, and managing configuration:

- **Subcommands**: `send`, `test`, `config`, `log`
- **Usage**: Fully documented with examples and error handling.

Evidence:  
- `cli.mjs`

## Integration Points

- **Authentication**: Uses `auth-client.mjs` to resolve credentials from environment-secrets.
- **State Management**: Leverages `PluginStateStore` for persistence and state management.

Evidence:  
- `notify-core.mjs:readAuthSecret`  
- `notify-core.mjs:PluginStateStore`

## Configuration Example

Example configuration for email and SMS notification channels:

```json
{
  "email": {
    "key_secret": "SMTP2GO_API_KEY",
    "to": "operator@example.com",
    "from": "alerts@example.com"
  },
  "sms": {
    "key_secret": "TELNYX_API_KEY",
    "to": "+15550001111",
    "from": "+15550002222"
  }
}
```

Evidence:  
- `alerts.spec.mjs:config`