# OPERATOR_ALERTS_CARD — PRD

> **Project Prefix**: `OPERATOR_ALERTS_CARD`
> **Kanban State**: 🏗️ In Progress
> **Author**: Antigravity
> **Date**: 2026-10-25
> **Based on audit**: `OPERATOR_ALERTS_CARD_AUDIT.md` (Complete, `0a2bdf12074642fdd3bba1de1594a5aa77d0a83a`)

---

## 1. Product Objective
Modernize the `<tr-operator-alerts-card>` interface for `tr-plugin-operator-alerts` (1.0.2). Replace legacy markup with an authentic multi-screen console providing domain operations across `dispatch`, `channels`, `test`, `log`.

## 2. Operator Experience
Operators inspect operational telemetry, review logs, dispatch commands, and verify runtime state directly within the embedded card interface.

### Web Push for paired devices

A paired device can fetch the public application key, register its browser subscription, and remove its own subscription. An operator can select Web Push alongside the current alert routes. The gateway reports acceptance, counts failed deliveries, and removes subscriptions the push service reports as expired or gone. Each subscription operation has a CLI command and a page block with provider-neutral copy.

## 3. Functional Requirements
### FR-1: Domain Screen Navigation
- Provide tabs for screen switching across `dispatch`, `channels`, `test`, `log`.
- Maintain selected screen state locally with smooth transitions.

### FR-2: Design Token Palette
- Utilize CSS custom property variables declared in `ui/DESIGN.md`.
- Ensure dark mode aesthetics match the surrounding workbench environment.

### FR-3: Touch Targets and Accessibility
- Enforce 44px minimum bounding boxes on clickable controls.
- Provide accessible focus indicators and respect reduced motion preferences.

### FR-4: Authentic Data Integration
- Connect controls directly to plugin CLI operations through host execution channels.
- Display genuine host metrics without simulated data generators.

### FR-Legacy: Legacy Code & Template Eradication
- Eradicate legacy copied template markup including metric strips, terminal deck readouts, and card layout wrappers.
- Prohibit simulated metrics or synthetic interval timers; all values must derive from authentic host execution channels.
- Enforce full design token integration declared in the design specification.

## 4. Constraints
- **Zero Templates:** Every control is custom crafted for the specific domain.
- **No Preposition Endings:** Document copy adheres strictly to grammatical standards.

## Capability acceptance before card signoff

The owner capability must work through the installed CLI before final card acceptance. This owner keeps its product readiness requirements under the Total Recall plugin contract. The core launch plan applies its bundled-plugin gate separately. [Total Recall launch tracker](https://github.com/gregiteen/total-recall/blob/main/docs/projects/in-progress/TOTAL_RECALL_LAUNCH_PLAN/TOTAL_RECALL_LAUNCH_PLAN_PROJECT_TRACKER.md#lr-5--plugin-brick-and-card-contract).

- RUN-R1 (RUN-01, RUN-02) — Distinguish unavailable, unsupported, validated dry run, accepted, rejected, unknown and delivered. Unconfigured and stub channels do not return false success. Validate provider shape, authorized destinations and Auth access.
- RUN-R2 (RUN-03) — Expose scoped CLI config and log operations with correct effects and parseable JSON. Reserve a stable event/channel identity before transport, then reconcile ambiguous receipts after restarts with privacy and duplicate controls.

Evidence and remaining scope are recorded in the [capability audit](OPERATOR_ALERTS_CARD_AUDIT.md#2026-11-05-capability-audit).

An empty `alerts test` must return a structured failure. Status and Home must show no configured routes and no checks. Named checks must distinguish unsupported routes, unconfigured routes and failed local validation. A successful local check exercises the Auth and destination prerequisites without external submission. Preserve the default Desktop fallback for sends. Expose a read-only config command and a separate terminal mutation.

Keep definitive rejection, uncertain submission and provider acceptance distinct. Acceptance and local sender exit do not establish recipient delivery. Make an interrupted attempt visible for review. Require an operator-supplied evidence reference before recording acceptance or confirmed non-acceptance. Reconciliation must repair missing receipts without contacting a provider or silently replaying.

A supplied configuration path must resolve and parse before a route check or send. Missing optional project configuration is valid. Web Push acceptance requires the service's message-resource acknowledgement, which remains private.

An installed dry check must use the host's native Auth boundary. Preserve app-specific key selection and project audit attribution. Keep credentials out of CLI readiness results for the Home and off the request path's process arguments and output.

Telegram replies, receipt acknowledgement, Web Push enrollment and responder settings retain their existing effects and results within the configured gate limits.

## Native Home and generative UI

The Dispatch Watch Home shows configured route names and recent safe receipt states. A separate operator action runs a local dry run of the configured routes. Display empty, failed and unknown states as returned by the owner.

- HOME-R1 covers HOME-A1 and HOME-A2. The Home starts with a read-only status. No browser output contains credentials, recipient identifiers, event IDs, provider IDs or raw diagnostics. Live dispatch and settings writes remain terminal operations.
- HOME-R2 covers HOME-A3. Hand-author a root `DESIGN.md` and semantic SSSS blocks for routing policy, dry-run readiness, recorded receipts and deliberate dispatch. All five declared operations appear in the catalog. The read-only status exposes only bounded safe fields.
- HOME-R3 requires isolated source, package, authoring and CLI verification on the Mac mini. Assess recipient delivery separately under its existing owner gate.

## 2026-11-08 workflow catalog review

Expose independent receipt outcome and channel-readiness views using redacted status. Keep raw logs and real dispatch under their existing boundaries.

## DOCS-QS-01 — Quick-start acceptance

Link the owner explanation to a repeatable first workflow and a useful next workflow. Describe prerequisites, output, and the boundary between local reads, writes, and provider use. The evidence must say which behavior was actually exercised. See [Quick start and screenshot](../../../QUICKSTART.md#local-verification).

## Dispatch Watch at desktop and 440px

- DW-R1. Show recent live delivery receipts with route, outcome, and time. Keep the last successful snapshot on a refresh failure and provide a view for unacknowledged receipts that need attention.
- DW-R2. Show configured delivery channels and let the operator check local readiness explicitly. Show the result and time of the last check without claiming recipient delivery.
- DW-R3. Let the operator record that a receipt was reviewed. Persist acknowledgement across refreshes and Home instances without changing delivery evidence or triggering a notification or reply.
- DW-R4. Preserve existing selectors and support desktop and 440px containers with readable content, keyboard focus and 44px controls. Offer no credential forms and expose no raw private fields.
- DW-R5. Catalog delivery review, automatic fault response, and decision reply intake in validated SSSS page blocks.

## Clickable Mac alerts and incident inbox

- NAT-R1. A Mac notification body click opens the exact persisted incident in Operator Alerts Home inside the installed native VibeBrain Remote app. It brings the window forward and connects to the Mac sender's own store. The only incident field in the URL is its opaque ID. Normal device pairing preserves the selection. Opening the link is read-only.
- NAT-R2. The desktop route must identify a working modern macOS sender. A failed or unavailable actionable sender reports the failure while retaining the saved alert. Each alert has its own notification identifier.
- NAT-R3. Dispatch Watch shows a persistent incident-level review inbox. Unreviewed incidents stay accessible beyond the recent receipt window. Mark reviewed persists across refresh and restart. Reviewed incidents remain accessible in history. Multi-channel deliveries and repeat submissions for one stable event share one review item. Preserve valid legacy receipt review and avoid grouping legacy rows without evidence.
- NAT-R4. The Home can select an exact incident by its opaque ID and show its safe detail and source link when supplied. Private alert contents, credential data, and raw adapter diagnostics stay within authorized local detail access. Keep existing delivery receipts and command responses compatible.

Dispatch and review must retain the existing persistence and concurrency guarantees while passing the configured full gate with the existing test time limits.

Preserve the responder's expired dispatch lease recovery and the cooldown for a successfully started job. A recovery notice must describe the recorded outcome of the replacement attempt. Dry runs and existing authenticated reply handling retain their behavior.

- NAT-R5 (NAT-05 through NAT-08). In the native app at desktop and compact widths, direct selection resolves unreviewed and archived incidents independently of the latest page. Stale and malformed IDs show a useful unavailable state without selecting another record. The allowed producer HTTPS link is a secondary action inside the selected alert. Preserve the authorized detail projection, paging, explicit review, CLI behavior, Linux and other dispatch channels, and Web Push. Anonymous callers and project-only grants receive no global incident data.
