# OPERATOR_ALERTS_CARD — Architecture

> **Project Prefix**: `OPERATOR_ALERTS_CARD`
> **Kanban State**: 🏗️ In Progress
> **Author**: Antigravity
> **Date**: 2026-10-25
> **Based on PRD**: `OPERATOR_ALERTS_CARD_PRD.md`

---

## Web Push contract

The owner mounts C7 routes through the host's plugin router loader. All three require a verified paired-device credential with `plugins:run`. Auth supplies `device_id`. Registration accepts the browser's subscription and rejects caller identity overrides. Removal checks ownership. The CLI uses these routes with a device credential from Auth. The page uses the browser Push API and the same authenticated routes.

The native SSSS state document holds subscriptions and an enrollment revision for each. Compare-and-swap guards replacement and cleanup. Delivery checks the device credential's current Auth grant. It uses RFC 8291 encryption and VAPID from the Auth store, restricts destinations to configured HTTPS push origins, rejects redirects, and uses a configured HTTPS notification destination. A 404 or 410 removes only the revision used for that request.

## 1. System Topology
The card component executes inside the Total Recall web application workbench via standard custom element lifecycles.

```
Host Application Workbench
  └── <tr-operator-alerts-card>
        ├── Screen Bar [`dispatch`, `channels`, `test`, `log`]
        ├── Active Screen Panel
        └── Status Footer & Action Controls
```

## 2. Screen State Machine
- **Active Screen:** `dispatch` (default on mount).
- **Available Screens:** `dispatch`, `channels`, `test`, `log`.
- **Transitions:** Tab click or keyboard arrow selection updates the internal state.

## 3. Token Hierarchy
- Surface backgrounds derive from `--surface-card`.
- Primary text derives from `--text-primary`.
- Accent highlights derive from `--accent-color`.
- Borders derive from `--border-subtle`.

## 4. Verification Contracts
- Unit tests verify screen transitions and component mounting behavior.
- Programmatic validator verifies zero card warnings across all checks.

## CLI and backend acceptance boundary

Channel selection and credential references flow from validated native settings to Auth-backed adapter ports. Test mode uses local checks without external dispatch. A durable event/channel intent precedes provider submission and records provider acceptance or uncertainty. Canonical ledger and history are independent of any export or UI projection. CLI and card share one response and operation contract.

Keep fixture evidence, installed-host behavior and any provider or device receipt distinguishable in status and acceptance records. See [capability requirements](OPERATOR_ALERTS_CARD_PRD.md#capability-acceptance-before-card-signoff).

Keep the existing source/event/channel reservation key and recognize legacy keys. Store an attempt identifier, process owner and safe metadata before transport. Write the final row into the reservation before projecting it into the append-only ledger. Replay the projection by attempt ID under the native store's idempotency contract before replacing a retryable reservation. Read-only status can show an interrupted or unprojected attempt. Reconciliation uses the same version checks, refuses an active owner, records the operator's terminal-only evidence reference, and leaves ambiguous or partially accepted submissions blocked until an operator verifies the outcome. A confirmed rejection permits a new explicit send.

Local checks and sends share credential and destination validation. On the Mac, the local dry check uses the sender's read-only authorization diagnostic. Provider-specific incoming webhooks restrict destinations to their documented HTTPS endpoint families. A generic webhook uses a URL explicitly selected through Auth. Redacted status exposes check and receipt classifications without private delivery identifiers.

Use the same config reader for optional project configuration and caller-selected configuration. Only the optional layer permits a missing file. For Web Push, resolve the 201 Location as an HTTP URI reference against the destination and verify it names an HTTPS resource. The adapter neither follows nor returns the URL.

Use the verified Total Recall host modules to resolve referencing project identity. The installed plugin command keeps each credential read within its process, using the Auth plugin's host store and app binding resolver. Cache repeated references within one dispatch or dry check. The terminal-only paired-device commands keep their existing Auth CLI path.

Await the native kernel's existing compare-and-swap mutation from the async command and router paths. Preserve the stored documents, revision checks and response shapes for decisions, acknowledgements, enrollment and responder settings.

## Native Home boundary

The sandboxed `tr-operator-alerts-home` element calls the host bridge with `status`. The CLI reads the current authored channel names and an allowlisted receipt projection. The operator may ask for `status --check` to invoke the existing adapters in dry-run mode. Those results contribute channel names and readiness states only. Full results from `send`, `test`, `config` and `log` are sensitive terminal output. A status failure returns a generic error before it reaches the host bridge.

The root `DESIGN.md` defines the Dispatch Watch palette and component roles. Four owner-authored HTML blocks in `ui/chunks` bind safe status fields and reference all operations. The receipt block can open the native Home. Static dispatch guidance provides the CLI route for intentional delivery.

## 2026-11-08 workflow catalog review

Use the existing status receipts and channel checks. Render only safe outcomes, timestamps, and channel labels.

## DOCS-QS-01 — Workflow evidence boundary

The owner README links to authored documentation under `docs/`. The quick start describes local execution separately from configured runtime behavior. The owner dry-run and dispatch test uses fake Auth and delivery adapters. No real recipient or notification channel was contacted. The capture is stored once and linked from the [Quick start and screenshot](../../../QUICKSTART.md#local-verification).

## Dispatch Watch receipt review

The Home reads `status --watch --json` through the authenticated host. The optional watch projection excludes internal signals from the recent receipt window and adds an opaque receipt reference and acknowledgement time. The default status response retains its existing shape. The existing dry check remains opt-in through `--check`.

The declared `acknowledge` write accepts only a receipt reference that matches a persisted delivery row. The reference derives from the ledger position and public receipt fields. A per-receipt native SSSS document stores the first acknowledgement. Repeated calls and version conflicts reuse the persisted result. The delivery ledger stays append-only. A paired Remote needs the host's existing device write grant for acknowledgement. Status and dry checks use the read grant.

Home uses the design tokens and its own inline-size for responsive layout. It refreshes visible status at the manifest's 60-second cadence. Composable page blocks document responder and decision reply workflows without binding the raw logs or running either operation on mount.

## Clickable Mac alerts and incident inbox

Use the existing `PluginStateStore` under the effective notification home. Persist one state document at logical `incidents/<incident-id>.json` before attempting delivery. Use a stable opaque hash of source and supplied event ID, and a generated opaque ID if the producer supplies no event key. Use native atomic compare-and-set for creation and review, reading the winning value on a version conflict. Only user-facing incidents enter the inbox. The dispatch ID aligns the new inbox item, native notification group, and delivery receipts without exposing the producer event key.

Use the native namespace enumeration in the SSSS host to read canonical incidents. Filter unreviewed and reviewed states before applying a cursor and page size. Keep the existing receipt view and acknowledgement identifiers. An incident detail lookup accepts only a validated opaque ID and projects safe named fields through the authenticated Home command. Use existing operator write grants for review. Keep private body text and local paths out of the browser-safe projection.

The native open argument is `vibebrain-remote://operator-alerts/incident/<opaque-id>`. The Remote owner's bundle registers the scheme and forwards only that exact route to AppKit's URL delegate. Byte-validate the lower-case hexadecimal ID and refuse extra components, alternate origins, or actions. Bring the native window forward and keep the validated selection in app memory through device pairing. The native client connects to the same Mac's loopback daemon independent of the status node and any unrelated paired origin. It uses the daemon's existing local session policy or its device-bound Auth grant. The existing paired-device command path selects the serving Global Brain on the Mac daemon. Registered project command scopes use their local incident namespace instead.

The native client resolves Operator Alerts through the plugin registry and mounts its declared Home in the existing WebKit bridge. Pass the opaque ID as a typed mount input to that Home only. Keep exact detail independent of the current page and set the matching review state. Show an unavailable detail when a valid ID is stale. Keep absolute HTTPS producer destinations without URL credentials as explicit secondary links. No review, dispatch, or source navigation occurs on open. The URL contains no server selector, file path, producer destination, or alert text.

Resolve `terminal-notifier` in the configured process PATH and support the standard Homebrew binary locations for launch agents with a short PATH. Check `-version` and require the UserNotifications-based 3.x sender or later. Provision the official 3.1.0 Homebrew package on this Mac. Run `-open` with a separate URL argument and the opaque incident group. Report a missing or failed sender as a desktop route failure. Existing Linux delivery and other channels retain their existing entry points.

The Remote owner surfaces a local unavailable state for a malformed ID on the recognized incident route before attempting lookup. Only successfully parsed opaque IDs enter the registry command or WebKit mount. Unrelated routes continue to be ignored by the incident handler.

Existing async delivery and responder operations await the native `executePluginState` mutation in process. Retain the kernel’s version checks, mutation guard, ledger and recovery behavior. Existing synchronous callers keep the host store interface.

The responder records an expired `dispatching` attempt as failed in the native store and appends a failure receipt before reserving any eligible replacement. It sends a deduplicated recovery notice with responder escalation disabled after recording the disposition. A replacement must still satisfy the configured hourly cap.
