---
type: workflow
title: Dispatch Workflow
description: Step-by-step workflow for dispatching alerts across configured channels.
tags: [workflow, alerts, notifications]
sources:
  - id: openwiki-source-6e6e0516c7e2cc93dd718b69
    resource: repo://cli.mjs
  - id: openwiki-source-d96a646af58ee94a8d28d637
    resource: repo://notify-core.mjs
generated: { by: "openwiki/0.7.3", at: "2026-11-09T22:07:13.679Z" }
verified:
  - by: openwiki/0.7.3
    at: 2026-11-17T10:21:55.004Z
---

# Dispatch Workflow

This document outlines the step-by-step process for dispatching alerts through the operator alerts system, including configuration, execution, and auditing.

## Overview

The dispatch workflow ensures alerts are sent to one or more configured channels (e.g., email, SMS, Slack) with support for idempotency, quiet hours, and audit logging. The process involves:

1. **Request Initiation**: Triggering a notification with required metadata.
2. **Configuration Loading**: Merging settings from global, project, and explicit sources.
3. **Channel Execution**: Validating and dispatching alerts through each channel adapter.
4. **Audit Logging**: Recording outcomes in the notification ledger and history.

## Step-by-Step Workflow

### 1. Request Initiation

A notification request is initiated with the following parameters:

- **Title**: Short summary of the alert.
- **Message**: Detailed description of the alert.
- **Channels**: Comma-separated list of target channels (e.g., `email,sms,slack`).
- **Event ID** (optional): Unique identifier for deduplication.
- **Severity**: `info`, `high`, or `critical` (affects quiet hours suppression).
- **Source**: Origin of the alert (e.g., `monitoring`, `ci`).

Example CLI command:
```bash
total-recall alerts send --title "Service Down" --message "The API service is unresponsive." --channels email,slack --severity high
```

### 2. Configuration Loading

The system loads and merges configuration from these sources (later values override earlier ones):

1. **Global Config**: `~/.total-recall/notifications/config.json`
2. **Project Config**: `<repo>/.agent/notify.json`
3. **Explicit Config**: File specified via `--config` flag

Each channel's configuration must include required fields (e.g., `key_secret`, `to`, `from`). Credentials are resolved via the Total Recall secret store.

### 3. Channel Execution

For each channel, the system performs these steps:

1. **Validation**: Checks for required fields and resolves secrets.
2. **Idempotency Check**: Skips if the `eventId` was already processed for this channel.
3. **Quiet Hours**: Suppresses non-critical alerts during configured hours (unless overridden).
4. **Reservation**: Reserves the `eventId` to prevent concurrent submissions.
5. **Dispatch**: Sends the alert via the channel adapter (e.g., SMTP2GO for email).
6. **Verification**: Confirms the provider accepted the alert.

### 4. Audit Logging

Outcomes are recorded in:

- **Ledger**: `~/.total-recall/notifications/sent.jsonl` (machine-readable)
- **History**: `~/.total-recall/notifications/notification-history.jsonl` (human-readable)

Each entry includes:

- `status`: `accepted`, `failed`, `suppressed`, etc.
- `provider_id`: Provider-assigned identifier (if applicable).
- `persistence`: `unverified` if ledger write failed.

## Key Features

- **Idempotency**: Duplicate alerts are skipped based on `eventId`.
- **Quiet Hours**: Non-critical alerts are suppressed during configured hours.
- **Dry Runs**: Test channel configurations with `--dry-run`.
- **Multi-Channel**: Simultaneous dispatch to multiple channels.
- **Auditability**: Full history of alerts and transmission results.

## Diagrams

### Dispatch Sequence
```mermaid
sequenceDiagram
    participant CLI as CLI Command
    participant Core as notify-core.mjs
    participant Channel as Channel Adapter
    participant Auth as Secret Store
    participant Ledger as sent.jsonl

    CLI->>Core: Send Alert (title, message, channels)
    Core->>Auth: Fetch Secrets (key_secret, url_secret)
    Core->>Channel: Dispatch Alert
    Channel-->>Core: Response (accepted/failed)
    Core->>Ledger: Record Outcome
    Core-->>CLI: Return Results
```

### Configuration Layering
```mermaid
graph TD
    A[Global Config] --> C[Merged Config]
    B[Project Config] --> C
    D[Explicit Config] --> C
    C --> E[Channel Adapters]
```

## Related Pages

- [Channel Operations](../operations/channels.md)
- [Core Architecture](../architecture/core.md)
