---
type: guide
title: Web Push
description: Setting up, enrolling devices for and delivering the `webpush` channel, including its HTTP routes and CLI commands.
tags: [web-push, vapid, devices, channels]
sources:
  - id: webpush
    resource: repo://webpush.mjs
  - id: push-subscriptions
    resource: repo://push-subscriptions.mjs
  - id: push-http
    resource: repo://push-http.mjs
  - id: push-cli
    resource: repo://push-cli.mjs
---

# Web Push

The `webpush` channel sends encrypted push messages to browser subscriptions enrolled by paired devices. Code: [webpush.mjs](../../webpush.mjs), [push-subscriptions.mjs](../../push-subscriptions.mjs), [push-http.mjs](../../push-http.mjs), [push-router.mjs](../../push-router.mjs), [push-auth.mjs](../../push-auth.mjs), [push-cli.mjs](../../push-cli.mjs); tests in [webpush.spec.mjs](../../webpush.spec.mjs).

## Configuration

```bash
total-recall alerts config set webpush '{"endpoint_origins":["https://push.example.com"],"navigate":"https://alerts.example.com/"}'
```

`pushSettings` ([push-subscriptions.mjs:33](../../push-subscriptions.mjs)) requires a non-empty `endpoint_origins` list of exact HTTPS origins (no port, no IP literal, a dotted host name, not `.localhost`) and an HTTPS `navigate` URL without credentials or fragment. `validateSettings` rejects any other key in the block.

VAPID material is read through Auth ([push-auth.mjs](../../push-auth.mjs), actor `operator-alerts:webpush`) from the secrets `OPERATOR_ALERTS_PUSH_PUBLIC_KEY` (65-byte P-256 key, base64url), `OPERATOR_ALERTS_PUSH_PRIVATE_KEY` (32 bytes) and `OPERATOR_ALERTS_PUSH_CONTACT` (a `mailto:` or `https:` URI). All three are optional in [plugin.json](../../plugin.json) `secrets`. The pair must match or loading fails with `Web Push credentials are missing or invalid.` (HTTP 503 on the routes). The router loads the public key once at host start ([push-router.mjs:22](../../push-router.mjs)); after rotating keys, devices must enroll again because each subscription stores the `applicationKey` it was registered with.

## HTTP routes

Mounted from `runtime.routers: ["push-router.mjs"]`, base path `/api/operator-alerts/push` (`PUSH_PATH`). Each requires Auth middleware, the `plugins:run` scope and a credential bound to a paired device (`req.auth.device_id`); responses are `Cache-Control: no-store`; query strings are rejected.

| Route | Result |
| --- | --- |
| `GET /key` | `{ok, device_id, public_key}` |
| `POST /subscriptions` (JSON) | 201 `{ok, id, device_id}`; `id` is `sha256(endpoint)` |
| `DELETE /subscriptions/:id` | `{ok, id, device_id, removed: true}`; 404 unless owned by that device |

A subscription must contain only `endpoint`, optional `expirationTime` (future) and `keys` `{p256dh, auth}`, with an endpoint on an approved origin. Re-registering an endpoint from a different device returns 409. Subscriptions are stored in `web-push-subscriptions.json`.

## CLI

```bash
total-recall alerts push-key         --server ORIGIN --credential AUTH_NAME --json
total-recall alerts push-subscribe   --server ORIGIN --credential AUTH_NAME --json < subscription.json
total-recall alerts push-unsubscribe --server ORIGIN --credential AUTH_NAME --id ID --json
```

`--credential` names an Auth secret holding the paired device credential; it is sent as a bearer token. `--server` must be an HTTPS origin, or a loopback `http` origin, with path `/`. Subscription JSON is read from stdin (at most 8192 characters). Requests time out after 15 s and refuse redirects. In [plugin.json](../../plugin.json) these commands are `terminal_only`.

## Delivery

`sendWebPush` ([webpush.mjs:27](../../webpush.mjs)) fails when no subscription exists, or when device authorization cannot be read. It encrypts the payload `{web_push: 8030, notification: {title, body, navigate}}` with `aes128gcm` (limit 3993 bytes), signs VAPID headers and posts with `TTL: 300`, 10 s timeout, in batches of 8. A subscription is skipped as failed when its device no longer has an active key with `plugins:run`, or when its `applicationKey` differs from the current public key. HTTP 404 or 410, or an elapsed `expirationTime`, removes the subscription. The receipt carries `delivered`, `failed` and `removed` counts; it is `accepted` only when at least one push was accepted and none failed. Push service response bodies are never recorded. A dry run only validates settings.

The Home page blocks for these operations are described in [Dispatch Watch UI](dispatch-watch.md).
