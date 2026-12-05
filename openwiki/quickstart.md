---
type: guide
title: Operator Alerts Quickstart
description: Entry point to the Operator Alerts plugin (`total-recall alerts`) with a map of every OpenWiki page and the commands to start with.
tags: [operator-alerts, quickstart, navigation]
sources:
  - id: openwiki-source-2ce721d3119927128e317e53
    resource: repo://INSTRUCTIONS.md
generated: { by: "openwiki/0.7.3", at: "2026-11-09T22:07:13.679Z" }
---

# Operator Alerts Quickstart

`tr-plugin-operator-alerts` (plugin id `operator-alerts`, version 1.1.14 in [package.json](../package.json) and [plugin.json](../plugin.json)) sends operator alerts from agents, scripts and scheduled tasks to desktop, email, SMS, Telegram, Slack, Discord, webhook, GitHub issue and Web Push channels. It records an incident, a delivery ledger and history for every non-dry send. It can also start a Metaharness agent to investigate a delivered failure alert. The CLI is `total-recall alerts` ([cli.mjs](../cli.mjs), [plugin.json](../plugin.json) `cli`).

## First commands

```bash
total-recall alerts --help                    # usage text from cli.mjs
total-recall alerts config                    # merged config (secret names only)
total-recall alerts test                      # dry-run every configured channel
total-recall alerts send --title T --message M [--channels os,email] [--event-id ID] [--dry-run] [--json]
total-recall alerts status --json [--check]   # configured routes and redacted receipts
total-recall alerts log --limit 20 --json     # recent ledger rows
```

The full command list is in [CLI Reference](operations/cli.md).

## Page map

| Area | Page |
| --- | --- |
| Components, state files, configuration layering | [Core Architecture](architecture/core.md) |
| Alert source identity, owner resolution, incidents | [Source Context and Incidents](architecture/source-context.md) |
| Step-by-step send flow | [Dispatch Workflow](workflows/dispatch.md) |
| Automatic investigation of failure alerts | [Alert Responder](workflows/responder.md) |
| Channel configuration and adapters | [Channel Operations](operations/channels.md) |
| Web Push enrollment and delivery | [Web Push](operations/web-push.md) |
| Every subcommand and flag | [CLI Reference](operations/cli.md) |
| Dispatch Watch Home panel and incident inbox | [Dispatch Watch UI](operations/dispatch-watch.md) |
| Credential access through Auth | [Auth Integration](integrations/auth.md) |

Section indexes: [architecture](architecture/index.md), [workflows](workflows/index.md), [operations](operations/index.md), [integrations](integrations/index.md).

## Working rules

- Treat source and tests ([alerts.spec.mjs](../alerts.spec.mjs), [responder.spec.mjs](../responder.spec.mjs), [webpush.spec.mjs](../webpush.spec.mjs), [auth-client.spec.mjs](../auth-client.spec.mjs)) as authoritative over these pages. Run them with `npm test` (`vitest run *.spec.mjs`, [package.json](../package.json)).
- The `openwiki/` dot files are maintained by the OpenWiki plugin; do not edit them.
- Project documents live under [docs/projects/in-progress](../docs/projects/in-progress) (`ALERT_RESPONDER`, `OPERATOR_ALERTS_CARD`); the repository [README](../README.md) and [docs/QUICKSTART.md](../docs/QUICKSTART.md) carry setup text.
