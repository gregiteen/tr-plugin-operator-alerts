---
type: architecture
title: Core Architecture
description: Overview of the core system components and their interactions in the operator alerts system.
tags: [architecture, notifications, alerts]
verified:
  - by: openwiki/0.7.3
    at: 2026-11-12T21:01:26.550Z
sources:
  - id: openwiki-source-42e1bef72df8539842a14a49
    resource: repo://docs/projects/in-progress/OPERATOR_ALERTS_CARD/OPERATOR_ALERTS_CARD_ARCHITECTURE.md
  - id: openwiki-source-d96a646af58ee94a8d28d637
    resource: repo://notify-core.mjs
generated: { by: "openwiki/0.7.3", at: "2026-11-09T22:07:13.679Z" }
---

# Core Architecture

The operator alerts system is designed to send notifications across multiple channels (e.g., email, SMS, Slack) with a focus on configurability, reliability, and auditability. Below is an overview of the core components and their interactions.

## System Components

### 1. **Notification Core (`notify-core.mjs`)**
The central module responsible for dispatching alerts to configured channels. Key features:

- **Channel Adapters**: Supports multiple notification channels (e.g., `os`, `email`, `sms`, `slack`, `discord`, `telegram`, `webhook`, `github`).
- **Configuration Management**: Loads settings from multiple sources (e.g., `.agent/notify.json`, `config.json`).
- **Secret Management**: Integrates with the Total Recall secret store for secure credential handling.
- **Ledger and History**: Maintains records of sent notifications in `sent.jsonl` and `notification-history.jsonl`.

### 2. **Operator Alerts Card (`OPERATOR_ALERTS_CARD`)**
A UI component embedded in the Total Recall workbench for managing and monitoring alerts. Features:

- **Screen State Machine**: Tracks active screens (`dispatch`, `channels`, `test`, `log`).
- **Token Hierarchy**: Uses CSS custom properties for styling (e.g., `--surface-card`, `--text-primary`).
- **Verification Contracts**: Includes unit tests and programmatic validators.

## Key Interactions

### Notification Flow
1. **Request Initiation**: A notification request is triggered with details like `title`, `message`, and `channels`.
2. **Configuration Loading**: The system loads and merges settings from:
   - Global config (`config.json`).
   - Project-specific config (`.agent/notify.json`).
   - Explicit overrides (if provided).
3. **Channel Execution**: For each channel:
   - Validates required fields (e.g., `to`, `from`, `key_secret`).
   - Checks for duplicates or quiet hours suppression.
   - Dispatches the alert via the appropriate adapter.
4. **Audit Logging**: Records the outcome in `sent.jsonl` and `notification-history.jsonl`.

### State Management
- **Reservations**: Ensures idempotency by reserving event IDs before dispatch.
- **Persistence**: Uses `PluginStateStore` for atomic writes to ledger and history files.

## Diagrams

### Notification Dispatch Flow
```mermaid
sequenceDiagram
    participant UI as Operator Alerts Card
    participant Core as notify-core.mjs
    participant Channel as Notification Channel (e.g., Slack)
    participant Auth as Secret Store
    participant Ledger as sent.jsonl

    UI->>Core: Send Notification (title, message, channels)
    Core->>Auth: Fetch Secrets (key_secret, url_secret)
    Core->>Channel: Dispatch Alert
    Channel-->>Core: Response (accepted/failed)
    Core->>Ledger: Record Outcome
    Core-->>UI: Return Results
```

### Configuration Layering
```mermaid
graph TD
    A[Global Config (config.json)] --> C[Merged Config]
    B[Project Config (.agent/notify.json)] --> C
    D[Explicit Overrides] --> C
    C --> E[Channel Adapters]
```

## Key Features
- **Idempotency**: Duplicate notifications are detected and skipped.
- **Quiet Hours**: Non-critical alerts can be suppressed during specified hours.
- **Dry Runs**: Supports testing without actual dispatch.
- **Multi-Channel**: Simultaneously sends alerts to multiple channels.
- **Auditability**: Full history of notifications is maintained for compliance and debugging.
