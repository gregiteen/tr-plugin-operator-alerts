---
type: guide
title: Dispatch Watch UI
description: The Operator Alerts Home panel, its incident inbox and the Web Push device panels, and the CLI operations each one calls.
tags: [ui, dispatch-watch, incidents, panels]
sources:
  - id: home
    resource: repo://ui/home.js
  - id: push-ui
    resource: repo://ui/push.js
  - id: plugin
    resource: repo://plugin.json
---

# Dispatch Watch UI

[plugin.json](../../plugin.json) `ui.elements` declares four panels. Theme tokens come from [DESIGN.md](../../DESIGN.md).

| Element | Tag | Module |
| --- | --- | --- |
| `home` (Dispatch Watch) | `tr-operator-alerts-home` | [ui/home.js](../../ui/home.js) |
| `push-key` | `tr-operator-alerts-push-key` | [ui/push.js](../../ui/push.js) |
| `push-subscribe` | `tr-operator-alerts-push-subscribe` | [ui/push.js](../../ui/push.js) |
| `push-unsubscribe` | `tr-operator-alerts-push-unsubscribe` | [ui/push.js](../../ui/push.js) |

## Home

The panel calls plugin operations through `this.host.run`:

- `status ['--watch','--json']` (with `--check` for the dry check) renders configured route names (Desktop, Email, SMS, Webhook, Direct message, Team chat, Community chat, Issue tracker, Browser notifications) and recent receipts. Receipts filter by All or Needs attention (outcome unknown, failed or pending, and not yet acknowledged).
- `acknowledge ['--receipt', ref, '--json']` from the Acknowledge button. A token-scope error shows "This device needs write access to acknowledge receipts."
- `incidents ['--state', state, '--limit', '20', '--json']` with cursor paging for the Unreviewed and Archived lists; `incident ['--id', id, '--json']` for details; `review-incident` from Mark reviewed. The detail view shows title, source, severity, time and an "Open incident source" link when `sourceUrl` exists; it never receives the message body.
- A deep link supplies an `incidentId` (64 hex); opening it selects the matching list. The `status` read is polled on a timer that is cleared on disconnect.

## Push panels

Each [ui/push.js](../../ui/push.js) panel asks for a paired device credential and calls `GET /api/operator-alerts/push/key`, `POST …/subscriptions` or `DELETE …/subscriptions/:id` with the credential as a bearer token and `redirect: 'error'`. Subscribing uses the page's push manager or an active service-worker registration. See [Web Push](web-push.md).

## SSSS blocks

Descriptive blocks live in [ui/chunks](../../ui/chunks): `channel-check-scope`, `channel-readiness`, `delivery-ledger`, `dispatch-checklist`, `receipt-outcome-triage`, `route-policy`, `incident-inbox` (operations `incidents`, `incident`, `review-incident`), `responder` (operation `responder`), `telegram-replies`, `push-key`, `push-subscribe` and `push-unsubscribe`.
