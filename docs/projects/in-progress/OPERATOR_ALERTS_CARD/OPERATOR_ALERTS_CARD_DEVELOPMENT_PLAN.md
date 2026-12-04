# OPERATOR_ALERTS_CARD — Development Plan

> **Project Prefix**: `OPERATOR_ALERTS_CARD`
> **Kanban State**: 🏗️ In Progress
> **Author**: Antigravity
> **Date**: 2026-10-25
> **Based on Architecture**: `OPERATOR_ALERTS_CARD_ARCHITECTURE.md`

---

## VIBEBRAIN_REMOTE W5

1. Add the Auth-backed Web Push gateway and the native SSSS subscription store.
2. Mount the device-bound key, registration, and removal routes. Declare matching CLI commands and page blocks.
3. Verify protocol headers and payload, state changes, stale response races, refusals, and redaction. Run the Mac mini suite and plugin checks. Record the device integration dependency and evidence in the tracker.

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

Align CLI effects and private arguments, separate log reads from settings, and run each route's offline validation before reporting readiness. Harden provider response validation and add private reconciliation and Home outcome labels. Exercise cross-process reservation, process death during submission, missing ledger projection, definitive rejection and malformed provider success. Run the configured full tier in the assigned Mac mini checkout, validate creator Home, and inspect and install the offline package in an isolated owner registry for CLI and Home checks. Verify the existing native fixture without regenerating it. Record the physical-click result only if the parent observes selection in the installed app.

Recover the source-matched RUN checkpoint in the assigned checkout. Verify that a missing explicit config stops before send and that Web Push treats a 201 with missing or invalid Location as uncertain. Rerun candidate gates and package checks after those changes. Preserve the current signed native bundle and record the earlier bundle's failed resource seal check before calling it a rollback target.

Exercise Auth-bound readiness in the installed CLI and authenticated Home after replacing its nested CLI call. Preserve the same caller project binding and audit attribution. Verify the same failure and empty states and compare the served Home with the packaged bytes.

Remove remaining worker startup from the affected async mutations. Rerun the complete gate with the current thresholds and the same enrollment, reply, review, responder and interruption coverage.

## Native Home replacement

1. Add safe status and deliberate dry-run projection to the existing CLI. Preserve the original output contracts and declare them sensitive for the browser.
2. Hand-author the root design specification, native Dispatch Watch Home and four topic blocks. Remove the old card declaration and files. Package the owner assets and keep the existing Auth verification grants.
3. Verify actual read-only CLI behavior, redaction, empty and failed data, and dry runs with the Mac mini owner suite. Validate the exact files using the candidate creator and SSSS chunk commands, and inspect the npm pack. Record source and runtime verification separately.

## 2026-11-08 workflow catalog review

Author focused owner SSSS documents using the declared operation IDs and existing output. Validate the installed catalog and owner tests. Record local evidence separately from provider configuration and external delivery.

## DOCS-QS-01 — Quick-start verification plan

1. Read the manifest, command help, and owner implementation.
2. Run the selected local CLI or isolated fixture and record its output and exit status.
3. Link the quick start and one shared capture, then verify all added relative links and whitespace. The [Quick start and screenshot](../../../QUICKSTART.md#local-verification) carries the outcome.

## Dispatch Watch upgrade

1. Add the optional watch projection and durable acknowledgement to the owner CLI and manifest. Check compatibility with existing status consumers, category validation and native authorization.
2. Refine the Home around receipt triage and local readiness. Keep the existing element and selector contract, exercise all interactive controls, and check the layout at desktop and 440px.
3. Update the receipt and readiness blocks. Add dedicated responder and decision reply blocks and run the creator gate for operation coverage.
4. Verify with the owner suite, the exact creator command, and a real browser connected to the local owner operations. Exercise acknowledgement in isolated native state. Record limitations and leave the worktree for the harness commit.

## Clickable Mac alerts and incident inbox delivery

1. Add native incident state and review operations, stable IDs, safe URL validation and the Mac detail projection. Thread the ID through dispatch and implement actionable macOS submission.
2. Bind the paged review and reviewed views and exact item selection in Dispatch Watch and its composable surfaces. Preserve legacy status and acknowledgement entry points.
3. Verify process restart, more than 12 newer incidents, same-source notification independence, concurrent reuse and review, unsupported links, old receipt behavior, desktop and compact Home, and CLI/manifest/package parity on the Mac mini.
4. Verify official sender identity and one harmless local-only test notification on the target Mac. Observe actual visibility and click through to the selected source or private alert details. Record each observed result with the full gate receipts. Keep OS notification preferences under operator control.
5. Remove repeated worker startup from the async state mutation paths identified in NAT-04. Keep the configured gate and test time limits, exercise the same native persistence, and recheck all declared incident operations and Home coverage.

## Exact native click in VibeBrain Remote

1. Retain the verified 50-test baseline in the assigned Mac mini source. Build the macOS open argument from the canonical native scheme, route, and persisted ID. Keep the producer link on the record and preserve the other channels.
2. Register the narrow native scheme in the Remote bundle. Validate and accept it in the AppKit delegate, present the app window, and fetch the exact registry Home on the sender's local daemon using existing local or paired Auth. Keep the selection through normal pairing. Pass the ID to the Home mount and resolve it independently of the current page. Preserve registered project data isolation.
3. Capture the exact sender argv with isolated fixtures. Open it via macOS in the staged native bundle against a real isolated daemon and legitimate pairing. Exercise compact and desktop windows, old and archived records, stale and malformed links, the secondary source, unchanged review state, and paging.
4. Run the full Mac mini Alerts gates, creator Home validator, offline package inspection, Remote gates, native tests, and bundle verification. Preserve the linked source and installed native app as rollback targets. Record both candidates and activation status. Leave activation verification and the final physical body click to the parent.
5. Resolve NAT-11 in the Remote owner as part of the paired integration review. Raise an unavailable state for a malformed incident route without submitting a lookup. Verify the installed native window for a stale valid ID and a malformed ID, and confirm neither case changes any incident's review state. Reuse the signed current pair as rollback evidence for subsequent RUN activation.

## Paired review and live acceptance

1. Submit the saved candidate to one independent review through the parent. The Alerts runtime is `ead32a3ba40c0f37bc489a1af93a05addd1a50bb`, verified by full gate `0e5e64fd-279f-45ac-9c1a-8b637e89fd31` and offline archive SHA-1 `7f55371526da4535bb1deb3570cd89b72ed121ef`. The Remote base is `9311e68e8472167be0ac6587b240bb50384d4e45` with `nat-11/remote-owner.patch` SHA-256 `e017ce5b5c21113623c27c97bf3c24c1176381d69cfb5fa418ed7fe7e9328f2b`, verified by full gate `42940293-5299-47be-90a3-1f6f789e4ccd` and strict bundle signing. Record a verdict for both inputs. Preserve the full parent acceptance goal while the worker supplies its staged evidence. The parent must be able to start review before live acceptance.
2. Preserve Alerts `8ef896465464104076a227615a28579d10daf7fc` and the signed `gui-stage/VibeBrainRemote.app` as the verified rollback pair. The staged NAT-11 executable SHA-256 is `f3e9d6864e7d16469ca2f8e8f350f117d09fd151d4b5cbd4f0deb35a85cd371a`. Recheck both source and app identities at authorized landing. The historical version `1.1.6` publication applies to its historical archive. Git push and npm publication remain held for this candidate.
3. Following explicit linked activation approval, have the parent check installed CLI and Home parity, measured desktop and compact native views, exact older and archived selection, stale and malformed URLs, scoped access, and read-only opening. Have the parent observe the existing notification body click and compare the selected incident ID and `reviewedAt` before and after opening. Capture staged opens, live activation, and physical click as separate observations.
4. With separate authorization for external delivery, record provider acceptance and recipient delivery as separate observations. Complete and move the five project documents only after the audit dispositions, required approvals, and installed acceptance evidence are recorded.

### Parent review checkpoint

The parent should accept a worker result once it supplies both staged source identities, the Mac mini gate and signing receipts, and the rollback identities. The parent then reviews the pair. Keep linked activation, installed acceptance, the physical click and external delivery on the parent objective. Including a parent review verdict in the worker's completion criteria prevents Metaharness from starting that review.

Alerts `main` advanced to `e3d414d2742bf79155718fc7a37c251d2c24b321` after the staged Alerts gate. Preserve its responder recovery and its test when preparing the landing candidate. A read-only three-way preview from `8ef8964` combines both sides without conflict markers. Run the full Alerts gate, plugin and Home validators, and offline package inspection on the resulting source before requesting any live authorization. Keep the saved `ead32a3` receipt attached to that exact source. Reuse the staged Remote bundle and receipts only while their pinned identities still match.

Reconcile the two responder files in the existing Mac mini job checkout. Use the existing asynchronous native-store mutations for lease recovery. Exercise the persisted failure and replacement, cooldown, and capped recovery notice in the responder suite with outbound delivery stubbed. Preserve the tested source patch and offline archive alongside the Remote handoff for independent review.

The current Alerts review input is `/tmp/operator-alerts-native-mx8kyi2t.DQ0qzDzC/nat-11/alerts-combined.5bFT3A/alerts-runtime.patch` against main `e3d414d2742bf79155718fc7a37c251d2c24b321`. The patch SHA-256 is `5b55c7e72c5e2a9099ca8493d562dd4d65e86910f57e8a30091fb96dedaa321c`. The offline archive SHA-256 is `dd0e59743d221f0d889d026b184efd6545b5edf0d2aff7fb8b2c7043cb3fa28b`. Gate `a4378d3a-b1c7-429d-8721-66c7ece9ef56` ran against that source in the assigned Mac mini worktree. Pair these receipts with the unchanged Remote patch and signed bundle from step 1. Use the `e3d414d` linked Alerts checkpoint and the verified `gui-stage` bundle as the current live rollback inputs. Keep both the earlier Alerts checkpoint and the newer linked revision addressable.
