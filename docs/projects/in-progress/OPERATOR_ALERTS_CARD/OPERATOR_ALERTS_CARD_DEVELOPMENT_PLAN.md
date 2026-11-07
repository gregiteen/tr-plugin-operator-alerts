# OPERATOR_ALERTS_CARD — Development Plan

> **Project Prefix**: `OPERATOR_ALERTS_CARD`
> **Kanban State**: 🏗️ In Progress
> **Author**: Antigravity
> **Date**: 2026-10-25
> **Based on Architecture**: `OPERATOR_ALERTS_CARD_ARCHITECTURE.md`

---

## Phase 0: Audit & Baseline Verification
Establish verified baseline and complete comprehensive repository audit.
- Complete audit document covering findings A-001 through A-004.
- Verify existing test suite status.

## Phase 1: Design Documentation & Token Binding
Formalize design system tokens and document screen structure.
- Review and refine `ui/DESIGN.md` token declarations.
- Verify token alignment with workbench standards.

## Phase 2: Card Interface Implementation
Implement bespoke multi-screen component with authentic data binding.
- Rebuild `ui/card.js` with domain screens: `dispatch`, `channels`, `test`, `log`.
- Implement accessible 44px touch targets and keyboard navigation.

## Phase 3: Unit Testing & Verification
Ensure full automated test coverage and validator compliance.
- Add or update `test/card-logic.test.mjs`.
- Run validation suite ensuring zero warnings.

## Capability sequence before card acceptance

This sequence governs final acceptance for both capability and card work. See the [CLI and backend boundary](OPERATOR_ALERTS_CARD_ARCHITECTURE.md#cli-and-backend-acceptance-boundary).

1. Fix false acceptance and `alerts test`/log behavior, align config effects and supported routes, and make a durable dispatch/reconciliation path. Cover malformed 200s, empty config, unsupported channels, concurrent dispatch and process interruption.
2. Verify clean installed CLI/card parity and separately authorized live channel acceptance and recipient delivery. Keep provider request IDs, event keys and redacted evidence so retries and restore are reviewable.
3. Record exact revision, package/install identity, actual Mac mini test and contract-check output, and any permitted live verification evidence. Render and verify the card after its underlying operations pass.
