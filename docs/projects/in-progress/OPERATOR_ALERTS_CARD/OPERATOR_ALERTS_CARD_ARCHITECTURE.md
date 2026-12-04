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

The allowed producer link is an absolute `https:` URL with no credential component. For Mac fallback, project the exact persisted record to a private, safely escaped HTML detail file under `incident-details/<incident-id>.html` inside the notification home. This derived file is equivalent to the local CLI detail, is created atomically with private permissions before submission, and is converted with `pathToFileURL`. Native clicks only navigate to this internally generated `file:` link or the validated producer HTTPS URL. The plugin never accepts caller-supplied file paths, schemes other than HTTPS, or a click command.

Resolve `terminal-notifier` in the configured process PATH and support the standard Homebrew binary locations for launch agents with a short PATH. Check `-version` and require the UserNotifications-based 3.x sender or later. Provision the official 3.1.0 Homebrew package on this Mac. Run `-open` with a separate URL argument and the opaque incident group. Report a missing or failed sender as a desktop route failure. Existing Linux delivery and other channels retain their existing entry points.

Existing async delivery and responder operations await the native `executePluginState` mutation in process. Retain the kernel’s version checks, mutation guard, ledger and recovery behavior. Existing synchronous callers keep the host store interface.
