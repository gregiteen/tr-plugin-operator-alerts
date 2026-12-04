# Operator Alerts

[Quick start and local verification](docs/QUICKSTART.md)

Operator alerts from agents, scripts and scheduled tasks.

**Channels:** `os` (terminal-notifier 3 or later on Mac, notify-send on Linux), `email`
(SMTP2GO), `sms` (Telnyx), `telegram` (Bot API), `webhook`, `github`, and `webpush`. `slack` and `discord` require an Auth-backed URL for the provider's incoming webhook. Unsupported channels return a failed result.

**Config** (later wins): native host settings,
`<repo>/.agent/notify.json`, `--config <file>`.

```json
{
  "email": { "key_secret": "SMTP2GO_KEY", "to": "secret:OPERATOR_EMAIL", "from": "alerts@your-verified-domain" },
  "sms":   { "key_secret": "TELNYX_KEY", "to": "secret:OPERATOR_PHONE", "from": "+1XXXXXXXXXX" }
}
```

`*_secret` values are references resolved through `total-recall auth secret`.
`to` is a literal or `secret:NAME`.

Use `alerts config` to read merged settings and `alerts config-set <channel> '<JSON>'` to save a channel. `alerts send --json` emits one result per channel and `alerts log --json` returns an array. `TR_NOTIFY_HOME` controls the logical native state location.

**Network access in current adapters:** api.smtp2go.com, api.telnyx.com, api.github.com, and configured generic/Slack/Discord webhook endpoints.


## Current readiness — 2026-11-05

Use `total-recall alerts`. `alerts test` is a dry run. Provider acceptance and recipient delivery are separate results. Current backend requirements and test evidence are in the owner project. [Owner audit](docs/projects/in-progress/OPERATOR_ALERTS_CARD/OPERATOR_ALERTS_CARD_AUDIT.md#2026-11-05-capability-audit) · [Readiness tracker](docs/projects/in-progress/OPERATOR_ALERTS_CARD/OPERATOR_ALERTS_CARD_PROJECT_TRACKER.md#cli-and-backend-gate-before-final-card-acceptance).

A dry check verifies the local sender, Auth references and route settings without submitting. When no routes are configured, `alerts test` returns an error and Dispatch Watch shows an empty route list.

The generic webhook uses a successful HTTPS status as its submission acknowledgement. Other provider adapters check the response fields required for their own acceptance contract.

Before submitting an alert with an event ID, Alerts saves a reservation for its source, event ID, and channel. An accepted result records provider or desktop sender acceptance. Unknown or partially accepted submissions remain blocked. Use `alerts reconcile --source SOURCE --event-id EVENT --channel ROUTE --json` to inspect a reservation and restore any missing ledger row. When provider records establish an outcome, add `--outcome accepted|rejected --evidence REF` with a private opaque reference. Optionally record `--provider-id ID` with acceptance. Only a confirmed rejection permits another explicit submission. Recipient delivery requires separate evidence.

## Web Push for paired devices

Configure the channel with `total-recall alerts config-set webpush '<JSON>'`. Set `endpoint_origins` to the exact HTTPS origins issued by your supported browsers' push services. Set `navigate` to the HTTPS address that a notification should open. Store the matching P-256 VAPID public and private keys and contact URI with `total-recall auth secret set NAME --stdin`, using `OPERATOR_ALERTS_PUSH_PUBLIC_KEY`, `OPERATOR_ALERTS_PUSH_PRIVATE_KEY`, and `OPERATOR_ALERTS_PUSH_CONTACT`. After a key rotation, devices must enroll with the new public key.

Use the notification page blocks from the paired browser, or use the CLI with an Auth reference to a paired device credential and the server origin.

```sh
total-recall alerts push-key --server "$TR_ALERTS_ORIGIN" --credential MY_DEVICE_CREDENTIAL --json
total-recall alerts push-subscribe --server "$TR_ALERTS_ORIGIN" --credential MY_DEVICE_CREDENTIAL --json < subscription.json
total-recall alerts push-unsubscribe --server "$TR_ALERTS_ORIGIN" --credential MY_DEVICE_CREDENTIAL --id "$SUBSCRIPTION_ID" --json
```

Send the browser's PushSubscription JSON directly to `POST /api/operator-alerts/push/subscriptions`. The response provides its `id` and verified `device_id`. Fetch `public_key` from `GET /api/operator-alerts/push/key` before enrolling. Use `DELETE /api/operator-alerts/push/subscriptions/:id` to remove enrollment. Each request needs a paired device credential with `plugins:run`.

Select `webpush` in `alerts send --channels` to dispatch. A delivery receipt reports how many push requests the service accepted, failed, or caused to be removed. Client display requires a compatible browsing context. Browsers using traditional Web Push also need the host service worker to display incoming notifications.

## Dispatch Watch

Open the plugin Home to see configured route names and the recent receipt timeline. The optional dry check runs the existing local channel checks and shows their states. `total-recall alerts status --json` provides the same redacted read model. `--check` adds dry-run results. The full settings, receipts and live send remain available through the operator CLI.

The Home theme lives in [DESIGN.md](DESIGN.md). Four [SSSS UI blocks](ui/chunks) cover route policy, dry-run checks, the receipt ledger and the dispatch workflow.

## Use it two ways

A project can vendor the plugin source through Total Recall.

**Add it to a project (for apps you build and ship).** From the project directory:

```sh
total-recall plugin vendor https://github.com/gregiteen/tr-plugin-operator-alerts.git 
```

This records copied source in `bricks/operator-alerts` and `tr-bricks.json`. Run the capability's own acceptance checks with the dependencies required by the selected entry point. Use `total-recall plugin bricks` to inspect installed bricks.

**Use it directly with Total Recall (for your own machines and workflow).** Install it with `total-recall plugin install https://github.com/gregiteen/tr-plugin-operator-alerts.git` and run `total-recall alerts`. Manage its credentials with `total-recall auth secret` and its skills with `total-recall skill`.

Native-only state: new installations use validated SSSS records and the shared auth owner. Legacy imports and compatibility fallback formats are not supported.

## Using this from an agent

Send anything meant to reach the operator here, whichever channel it uses. `status: accepted` means the provider took the alert, not that it arrived.

```bash
total-recall alerts send --title <title> --message <message>
total-recall alerts test
total-recall alerts log
```

Raw commands this plugin owns: `terminal-notifier` and `notify-send`.

## Alert responder

When the responder is on, each delivered alert starts an agent through Metaharness to find the cause and fix it. The alert is delivered first; the agent start runs in a detached process and cannot delay or fail the send.

```sh
total-recall alerts responder enable        # off until you turn it on, per machine
total-recall alerts responder               # settings and the last five decisions
total-recall alerts responder log --limit 20
total-recall alerts responder set '{"workspace":"/path/to/workspace","max_per_hour":4,"cooldown_hours":6}'
total-recall alerts send --title T --message M --no-respond   # deliver only
```

- One agent per condition: alerts are grouped by source and title with numbers removed, and a condition starts at most one agent per `cooldown_hours` (default 6).
- At most `max_per_hour` agent starts (default 4).
- Alerts from sources in `skip_sources` (default `meta-harness`, which reports that agents cannot or must not run) and the responder's own alerts never start an agent.
- The agent is told to treat the alert text as data, to fix only what is local and reversible, and to stop and report anything that needs a push, release, deploy, deletion, spend or credential change. It finishes with one "Alert handled" alert.
- If no agent could be started, you get one "No agent started for" alert for that condition.
- `--dry-run` prints what the responder would do on stderr and starts nothing.
