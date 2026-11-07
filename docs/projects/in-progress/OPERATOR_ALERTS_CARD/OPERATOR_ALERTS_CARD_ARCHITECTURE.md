# OPERATOR_ALERTS_CARD — Architecture

> **Project Prefix**: `OPERATOR_ALERTS_CARD`
> **Kanban State**: 🏗️ In Progress
> **Author**: Antigravity
> **Date**: 2026-10-25
> **Based on PRD**: `OPERATOR_ALERTS_CARD_PRD.md`

---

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
