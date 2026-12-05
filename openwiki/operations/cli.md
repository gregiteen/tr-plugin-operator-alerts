---
type: reference
title: CLI Reference
description: Every `total-recall alerts` subcommand with its flags, limits and exit behaviour.
tags: [cli, reference, alerts]
sources:
  - id: cli
    resource: repo://cli.mjs
  - id: plugin
    resource: repo://plugin.json
---

# CLI Reference

Handler: [cli.mjs](../../cli.mjs); declarations: [plugin.json](../../plugin.json) `cli.subcommands`. `alerts --help` prints the usage block. Errors print the message (or `{"ok":false,"error":…}` when `--json` is present) and set exit code 1. For `status`, `acknowledge`, `incidents`, `incident` and `review-incident` the message is a fixed generic one.

| Subcommand | Purpose and flags |
| --- | --- |
| `send` | Deliver an alert; see [Dispatch Workflow](../workflows/dispatch.md). `--title`, `--message`, `--channels`, `--event-id`, `--context-json`, `--systemd-failure --component --unit`, `--incident-url`, `--decision-question`, `--severity`, `--source`, `--failure`, `--respond`, `--no-respond`, `--quiet-hours`, `--config`, `--dry-run`, `--json` |
| `test` | Dry run of every configured channel (or `--channels`) |
| `config` / `config set <channel> <JSON>` | Show merged config / persist channel settings through the state store |
| `log [--limit N] [--json]` | Last N ledger rows, N 1–1000, default 20 |
| `status [--plugin ID] [--watch] [--check] [--json]` | Redacted routes and receipts; other arguments are rejected |
| `acknowledge --receipt ID` | Mark a delivery receipt reviewed |
| `incidents --state unreviewed\|archived [--cursor C] [--limit N]` | Page the incident inbox, limit 1–100 |
| `incident --id ID` | Safe details of one incident |
| `review-incident --id ID` | Mark an incident reviewed |
| `telegram-replies [--json]` | Poll Telegram and route one authenticated decision reply; exit 1 on a terminal handoff failure, 0 when idle |
| `responder [status\|enable\|disable\|log [--limit N]]` | Responder control; `status` also shows the 5 newest responder rows |
| `responder set <JSON>` | Change responder settings; see [Alert Responder](../workflows/responder.md#settings) |
| `responder-reconcile [--event-id ID] [--replay-pressure] [--dry-run] [--json]` | Verify or recover responses; `--event-id` must match `^[\w:.-]{1,256}$`; exit 1 when `ok` is false |
| `responder-owner --json` | Verify the local owner of an incident identity on stdin (at most 8192 bytes) |
| `push-key`, `push-subscribe`, `push-unsubscribe` | Web Push device operations; see [Web Push](web-push.md) |

`send` exit code is 1 when any result is `failed` or `pending` or has unverified persistence. The `telegram-replies` and `responder-reconcile` subcommands also run as scheduled tasks every minute.
