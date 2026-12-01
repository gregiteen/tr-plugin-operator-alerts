# Operator Alerts quick start

Route operator notifications through configured channels, then inspect dispatch receipts.

[Plugin overview](../README.md)

## Prerequisites and limits

The installed command is `alerts`. Real delivery requires an approved route, recipient and channel provider configuration. Provider acceptance and recipient delivery are separate outcomes.

## First workflow

```sh
total-recall alerts --help
total-recall alerts status --json
```

Help discovers the commands without dispatching. On a configured host, status reads the redacted route and receipt summary. A status report does not check recipient delivery.

## Next workflow

```sh
total-recall alerts send --title "Fixture review" --message "Preview only" --channels os --event-id fixture-review --dry-run --json
```

Preview an already configured OS route. A usable route reports `dry-run`; the command sends nothing. Removing `--dry-run` attempts delivery and can write a receipt. Confirm the recipient and supply an event ID before an authorized dispatch.

## Local verification

Executed `node node_modules/vitest/vitest.mjs run alerts.spec.mjs` on the Mac. Fifteen dry-run and dispatch tests passed with fake Auth and fetch adapters (exit 0).

The owner dry-run and dispatch test uses fake Auth and delivery adapters. No real recipient or notification channel was contacted.

The image shows captured CLI or test output in a local viewer. Temporary paths may be abbreviated.

![Actual Operator Alerts command output](evidence/quickstart-cli.png)
