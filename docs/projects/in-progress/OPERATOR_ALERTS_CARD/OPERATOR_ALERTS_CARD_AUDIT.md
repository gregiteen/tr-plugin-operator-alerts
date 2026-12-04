# OPERATOR_ALERTS_CARD — Audit

> **Project Prefix**: `OPERATOR_ALERTS_CARD`
> **Kanban State**: 🏗️ In Progress
> **Author**: Antigravity
> **Date**: 2026-10-25
> **Audit Status**: Complete
> **Audited commit**: `0a2bdf12074642fdd3bba1de1594a5aa77d0a83a`

## 2026-12-01 Web Push audit

W5 implements the Operator Alerts side of VIBEBRAIN_REMOTE C7 and A-008. At `030e8eb`, the checkout has neither a Web Push adapter nor subscription routes. The host loads manifest-declared Express routers. Its installed Auth middleware verifies PATs and exposes their key IDs. The device binding depends on Auth C1 supplying the verified `device_id`. The existing native plugin store writes tenant-private SSSS documents through the kernel with version checks. The Mac mini baseline passed 34 tests across three files.

RFC 8030 defines the HTTPS submission, TTL and expired subscription handling. RFC 8291 specifies encrypted Web Push content. RFC 8292 defines origin-bound VAPID credentials. The declarative payload uses `web_push: 8030` and a visible notification with a navigation URL. The browser service supplies the endpoint. The server must constrain its outbound destinations before making a request. [RFC 8030](https://www.rfc-editor.org/rfc/rfc8030.html) · [RFC 8291](https://www.rfc-editor.org/rfc/rfc8291.html) · [RFC 8292](https://www.rfc-editor.org/rfc/rfc8292.html) · [Declarative Web Push](https://webkit.org/blog/16535/) · [Platform setup](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers)

Use the existing alert dispatch pipeline and the maintained `web-push` library for request encoding and signing. Use Auth for startup credentials and device verification. The route and CLI return a subscription ID without endpoint or encryption material. [Push API working draft](https://www.w3.org/TR/2026/WD-push-api-20261116/) · [Library documentation](https://github.com/web-push-libs/web-push/tree/v4.0.0)

---

## Process note
Audit is authored first before subsequent project specifications or code modifications.

## 1. Scope and method
- **Request being audited for:** Modernize the plugin interface card, establish tokenized styling, guarantee minimum 44px touch targets, ensure full screen keyboard navigation, and eliminate legacy markup artifacts.
- **Repositories and paths in scope:** `/Users/gregoryiteen/github/tr-plugin-operator-alerts/ui/card.js`, `/Users/gregoryiteen/github/tr-plugin-operator-alerts/ui/DESIGN.md`, `/Users/gregoryiteen/github/tr-plugin-operator-alerts/test/`.
- **Out of scope:** Core backend engines and external mesh networking routines.
- **Audit method:** Source code inspection, AST verification, CLI manifest comparison, and record validator analysis.

## 2. Inventory
| Area | Path | Size | Authored / generated | Tracked in git |
|---|---|---|---|---|
| Card Face | `ui/card.js` | Present | Authored component | Tracked |
| Design Tokens | `ui/DESIGN.md` | Specification | Design reference | Tracked |
| Manifest | `plugin.json` | Present | Configuration | Tracked |
| Entry Point | `cli.mjs` | Present | CLI executor | Tracked |
| Test Suite | `test/` | Present | Test scripts | Tracked |

- **Custom element name:** `<tr-operator-alerts-card>`.
- **Domain screens required:** `dispatch`, `channels`, `test`, `log`.

## 3. Findings
- **A-001 (Legacy Markup):** Card requires modern screen switching between `dispatch`, `channels`, `test`, `log` without template artifacts.
- **A-002 (Token Binding):** Styling must bind to standard design tokens rather than hardcoded palette literals.
- **A-003 (Accessibility):** Interactive elements must provide 44px touch targets and full keyboard focus rings.
- **A-004 (Real State):** All displayed values must derive from authentic host data with zero simulated values.

## 2026-11-05 capability audit

> **Audited commit**: 0a2bdf1 plus existing local changes.

### Scope and method

Review `alerts` command behavior, notification adapter source, persistence and packaging. Run repository fixtures and leave real recipient delivery in the owner gate.

### Inventory

`cli.mjs` dispatches the `notify-core.mjs` adapters, `auth-client.mjs` and `ssss-store.mjs`. The archive includes the card and host handler.

### Runtime surface

`config` reads and writes settings, `test` dry-runs configured channels, `send` can reach real recipients and `log` reads the ledger. Stub channels still appear in the adapter map.

### Data and state

Canonical configuration, ledger and history use the native SSSS state bridge. Event IDs, destination references and receipts require privacy and retry handling.

### Integrations

Configured OS, mail, messaging and webhook integrations use separate transports. Provider acceptance and recipient delivery require separate evidence.

### Security and privacy

Resolve secrets and private webhook URLs through Auth. Restrict destinations and redact adapter errors and receipt output. Do not print a credential value in config or logs.

### Standing-rule conflicts

Missing provider outcome and stub channels must fail closed. Require meaningful evidence before counting any delivery as a success.

### Debt and dead code

Adapter stubs and incomplete malformed-response checks can display false success. Current dedupe does not reserve an identity before transport.

### Deploy and operations

Verify installed state and command parity on the Mac mini, then use separately approved recipients for real channel acceptance and delivery tests.

### Content and product fit

Channel test is a dry run. Distinguish configured, supported, validated, accepted, unknown and delivered in CLI and card.

### Quality baseline

Source identity: HEAD `0a2bdf1` plus pre-existing local changes. Mac mini isolated copy of the owner working tree with locally installed dependencies where needed. `npm test` and offline `npm pack --dry-run --ignore-scripts --json` ran before the documentation edits. This baseline covers fixture behavior and package contents. 12/12 tests passed across two Vitest files in the isolated owner source. Offline pack includes CLI, Auth adapter, state bridge and card. The direct file exports a host handler and emitted no output when run with `--help`. The audit did not send operator alerts.

### Findings register

| Finding | Priority | Evidence and impact | Disposition |
| --- | --- | --- | --- |
| A-101 | P1 | `notify-core.mjs:132-156,216-221` emits stub results for unsupported or unconfigured channel paths, while `cli.mjs:37-47` only fails when status equals `failed`. `alerts test` can also produce an empty successful result for unconfigured channels. | RUN-01 in this project |
| A-102 | P1 | `notify-core.mjs:108-116` checks whether `succeeded < 1`. A malformed HTTP 200 response with no `data.succeeded` does not trigger the check and can be labelled accepted with no provider ID. Validate provider response before recording. | RUN-02 in this project |
| A-103 | P1 | `notify-core.mjs:185-223` uses the native store but checks dedupe before external submission and appends afterward. A crash or concurrent dispatch can leave uncertain or duplicate sends. `cli.mjs:33-34` emits JSONL for `log` with no machine JSON array contract, and the install instructions name the plugin ID as a command even though the namespace is `alerts`. | RUN-03 in this project |

### Impact on the requested change

Correct false acceptance and restart/retry semantics before approving the notification card or claiming a channel works.

### Decisions

Keep stub channels unsupported until an actual owner adapter and permitted test destination exist.

The owner tracker schedules these findings before final card and release acceptance. [SMTP2GO Email API](https://developers.smtp2go.com/reference/send-standard-email) · [GitHub issue creation API](https://docs.github.com/en/rest/issues/issues#create-an-issue) · [Node CLI output and exit behavior](https://nodejs.org/api/process.html).

## 2026-11-08 native Home audit

> **Audit Status**: Complete
> **Audited commit**: `cb2832158b59e174b65beaa1c887334b1ebbe166` in an isolated owner worktree on the Mac mini.

The 15 owner tests passed before this edit. The runtime remains the existing Auth-backed adapter and native SSSS state bridge. Source review covered all four declared operations, their adapter inputs and outputs, the old custom element, the package and the candidate browser bridge. No provider calls or live deliveries formed part of the baseline.

| Finding | Priority | Evidence and disposition |
| --- | --- | --- |
| HOME-A1 | P1 | `cli.mjs:34-58` prints full settings, ledger and adapter results. `notify-core.mjs:111-131,164-168` may return resolved destinations during dry runs. Receipt IDs and diagnostic strings also cross the raw CLI. Preserve the operator terminal contract and restrict those operations from browser execution. Add one read-only projection for the interface. |
| HOME-A2 | P1 | `ui/card.js:10-24,96-111` starts from invented channel state and reports a synthetic dispatch or dry run when no result is available. Remove the retired card and use actual read and dry-run results in the Home. |
| HOME-A3 | P2 | `plugin.json` declares a card and no operation chunks. Ship a native Home, a root design spec and individually authored SSSS blocks for all owner operations. Keep settings writes and live delivery in the owner CLI. |

The Home can distinguish configured routes, local dry-run results and recorded dispatch receipts. Provider acceptance and recipient delivery still require their existing independent evidence. The supported browser contract is based on the current [HTML custom-element standard](https://html.spec.whatwg.org/multipage/custom-elements.html), [HTML controls standard](https://html.spec.whatwg.org/multipage/form-elements.html), and [Google Labs DESIGN.md spec](https://github.com/google-labs-code/design.md/blob/main/docs/spec.md).

## 2026-11-08 workflow catalog review

Global Brain status returned 12 redacted receipt rows. The host correctly refused the raw log operation in the browser. A receipt is not proof of final device delivery.

## DOCS-QS-01 — Local quick-start evidence (2026-11-21)

The owner README is the explanation entry point. Its generated or previously modified pages are outside this documentation pass. The installed `total-recall alerts --help` command succeeded. Focused baseline using `node node_modules/vitest/vitest.mjs run alerts.spec.mjs`. Fifteen dry-run and dispatch tests passed with fake Auth and fetch adapters (exit 0).

The owner dry-run and dispatch test uses fake Auth and delivery adapters. No real recipient or notification channel was contacted.

Disposition: preserve the observed boundary and publish it alongside the runnable quick start. See [Quick start and screenshot](../../../QUICKSTART.md#local-verification) and [captured output](../../../evidence/quickstart-cli.png).

## 2026-12-03 Dispatch Watch audit

- DW-01. The current Home lists the newest 12 ledger rows. The installed status showed 12 suppressed internal usage signals and no delivery receipts in that window. Home needs the latest recorded delivery receipts before applying its display limit. The existing status shape is consumed by other plugins.
- DW-02. The desktop media query observes the viewport. An embedded 440px Home needs to reflow by component width. Keep the custom element and the status, receipts, routes, checks, refresh, and check selectors.
- DW-03. The owner has a real local dry-run operation and an authenticated browser bridge. Neither the manifest nor the owner CLI implements acknowledgement. The native SSSS store supports persistent writes with version checking. The Remote bridge permits declared browser-safe reads and writes under the host's normal scopes.
- DW-04. The creator gate reports missing `responder` and `telegram-replies` page coverage. Responder output includes local configuration and raw history. Reply polling can advance the queue and dispatch a handoff. Keep these workflows deliberate and expose only safe result fields in catalog bindings.
- Baseline on the Mac mini worktree. `npm test` passed 45 tests across four root-level specs. This checkout has no `test/` directory. `record.mjs . --home --json` exited 1 with 16 passes, one failure and zero warnings.

Audit Status: Complete

## Clickable Mac notifications and incident inbox audit (2026-12-03)

Audit Status: Complete. Read the installed 1.1.6 command, `notify-core.mjs`, `ui/home.js`, and the native SSSS store. The installed route check returned desktop and direct-message dry-run results. The signed-in Mac mini has Homebrew at `/opt/homebrew/bin/brew` and no `terminal-notifier` on PATH or in either standard Homebrew binary directory.

- NAT-01. The macOS adapter sends `-open` to the shared history file and groups by source. Its AppleScript fallback cannot navigate. The installed alert receipts establish local submission only.
- NAT-02. Dispatch Watch takes the newest 12 delivery receipts before filtering in the Home. Even reviewed or unrelated recent receipts can displace older unreviewed ones. Delivery ledger rows represent routes, so a single notification can create several rows. The history file already groups the successful delivery batch and holds private title and message.
- NAT-03. The first Metaharness attempt produced documentation only at `f528cf6`. Review requested a concrete storage key, URL policy, and sender resolution. No implementation or live click proceeded. The owner plan below supplies those contracts and keeps the earlier audit branch as evidence.

Apple documents the click delegate and the per-app Persistent alert setting. The upstream sender documents `-open URL` for a notification body click and the Version 3 switch to UserNotifications. The verified Homebrew formula offers stable 3.1.0 and an Apple Silicon bottle. [Apple click handling](https://developer.apple.com/documentation/usernotifications/handling-notifications-and-notification-related-actions) · [Apple alert style](https://support.apple.com/en-us/guide/mac-help/-mh40583/mac) · [Upstream click actions](https://github.com/julienXX/terminal-notifier#click-actions) · [Release 3.1.0](https://github.com/julienXX/terminal-notifier/releases/tag/3.1.0) · [Homebrew formula](https://formulae.brew.sh/formula/terminal-notifier).

- NAT-04. The resumed full gate reproduced three timeouts. The incident acceptance test and two responder tests hit Vitest’s 5-second limit. Their async paths invoke a new Node worker for each native state mutation. The installed host exports the same kernel mutation entry point used by the worker and by host UI state. Gate `0ae586e8-c275-4b35-bb73-8b2a7ce4c115`, 47 passed and 3 timed out.

## Exact native click in VibeBrain Remote (2026-12-04)

Audit Status: Complete. This work supersedes the cancelled Metaharness job `mx8iocze-f93ca8ae`, whose terminal receipt records an included-usage failure. The Mac mini linked install at `codex/mac-alerts-verified` resolves to `97833d04cde955e3cad56953e813aa3872c17fd5`. Its historical full gate passed both checks and all 50 tests under receipt `450ad8ab-eb38-4c01-ac8a-ebbefb68e90a`. The current Metaharness checkout starts at its parent `b19729e`. Recover the baseline tree before implementing the route change.

| ID | Severity | Evidence and impact | Disposition |
| --- | --- | --- | --- |
| NAT-05 | P1 | The recovered `notify-core.mjs` persists an incident before delivery and then selects a producer HTTPS link or generated HTML for the macOS argument. Neither opens the selected alert in Home. | Generate the link to the sender's own Remote host and Global Brain, with the opaque ID as the sole incident field. |
| NAT-06 | P1 | The installed `/remote/` router serves public shell assets with private API calls. `ui/shell.js` uses its `node` query for status and links to `/?plugin=<id>`. The Mac launcher defaults to `http://127.0.0.1:3000`; that listener serves both shell and dashboard on the sender. The dashboard root redirected a fresh Chrome profile to `/onboarding` without the query. | Use the dashboard's existing onboarding entry to retain the generic plugin and brain selectors even in a fresh profile. Verify the route against the real host before using it. |
| NAT-07 | P1 | Installed `PluginWorkspace.tsx` resolves the selected brain and registry plugin, then mounts its declared Home. `PluginPanel.tsx` uses an opaque `about:srcdoc` document and an authenticated command bridge. Chrome confirmed the effective `document.baseURI` inherits the embedding URL with its query while the referrer is empty. `Dashboard` shows sign-in in place and mounts the registry after authentication. | Validate the scoped route and exact ID in the owner Home. Use the existing `incident` read independently of paging. Verify real browser and authorization behavior. |
| NAT-08 | P1 | In the recovered source, the legacy notification namespace is node-local and user-private. The host's command route checks the explicitly selected brain against the caller's grants. A command launched for a project has its own `TR_PLUGIN_STATE_DIR`, while the recovered incident reads use the same notification home regardless. | Retain the historic notification home for native CLI delivery and the Global Brain. Ensure project-scoped browser execution cannot read or review Global Brain incidents. |

The Remote asset served on the Mac matched the linked Remote checkout. No alternate HTTPS listener was available on the probed Mac mesh hostname at port 443. The loopback address pins macOS clicks to the sender and requires no mesh proxy. The linked install is the rollback source. Its original native fixture directory is missing according to the prior tracker, so exact URL acceptance requires independent fixtures and a fresh isolated state namespace. No provider delivery is part of the worker verification.

### Native target correction

- NAT-09 supersedes the browser route disposition under NAT-06 and NAT-07. The operator verified the target is `/Applications/VibeBrainRemote.app`, bundle `app.ultrachat.vibebrain-remote`. Its installed plist has no `CFBundleURLTypes`. The Remote owner's `native/build-app.sh` generates the plist, `main.swift` owns AppKit activation, and `PluginHomeWebView.swift` loads the registry-declared Home using the native authenticated command client. The web route remains evidence of why an HTTP destination cannot fulfill the native click. The app's installed executable is ad hoc signed. [Apple AppKit URL delegate contract](https://developer.apple.com/documentation/AppKit/NSApplicationDelegate/application%28_%3Aopen%3A%29?changes=_9).
- NAT-10. The native app uses the local daemon at `127.0.0.1:3000` or a saved paired key. Auth issues device keys with its existing `config:read` and `plugins:run` grants, without arbitrary brain scopes. Use the existing default serving-brain route for a legitimately paired Mac device and preserve server-side project isolation. Keep the app's unrelated paired connection separate from the local incident route.

- NAT-11. The pinned Remote source `58e37b5` returns from `application(_:open:)` when no URL parses as an `OperatorIncidentLink`. A recognized incident route with a malformed ID never reaches the native unavailable state required by NAT-R5. Dispatch Watch already has an unavailable state for an unsuccessful detail lookup. The Remote owner must distinguish malformed incident routes from unrelated URLs before the AppKit delegate discards them. The installed native window still needs direct stale and malformed coverage.

## RUN-01 through RUN-03 checkpoint audit (2026-12-04)

Audit Status: Complete. The assigned Mac mini checkout and local main start at `8ef896465464104076a227615a28579d10daf7fc` (tree `efa511e5c5171b77371efc41bbab7a7edca1ddea`). The only change since `c3bec09` is the tracker. The global plugin symlink resolves to the primary checkout and still identifies as 1.1.6. The released 1.1.6 in the tracker refers to a different source and package. The installed native app registers the expected scheme and passed strict signature verification. The original notification fixture namespace is absent.

- RUN-01. `alerts test` substitutes Desktop when settings are empty. The test bypasses sender availability, credentials or resolved destination checks for several adapters. The terminal config operation advertises one write effect for reads and mutations. A bad config can prevent reading the independent ledger.
- RUN-02. Typed provider result validation is incomplete. Slack can confuse a JSON `raw` field with its text acknowledgement. Telegram accepts a truthy flag and arbitrary message ID. Email can accept a contradictory response. Discord discards its message ID. HTTP rejection and transport ambiguity collapse into one state. Web Push reports service acceptance as `delivered`.
- RUN-03. The native reservation prevents many concurrent sends and retains legacy dedupe. Its reserved and unknown states have no resolution path, and a crash between reservation finalization and ledger append can hide an accepted send. Neither a restart nor a dry check should submit the event again.

Provider contracts checked for this pass. [SMTP2GO](https://developers.smtp2go.com/reference/send-standard-email) · [Telnyx](https://developers.telnyx.com/api-reference/messages/send-a-message) · [Slack](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks/) · [Discord](https://docs.discord.com/developers/resources/webhook#execute-webhook) · [Telegram](https://core.telegram.org/bots/api#sendmessage) · [GitHub](https://docs.github.com/en/rest/issues/issues#create-an-issue) · [Web Push](https://www.rfc-editor.org/rfc/rfc8030.html).

The latest unfinished implementation is `df04c49`, directly based on the assigned HEAD. Its receipt still needs owner review and harness landing. Two gaps remain in that checkpoint. An explicitly named missing config file is treated like an absent optional project file, so a typo can select the fallback route. The Web Push adapter accepts a 201 without the message-resource location required by RFC 8030 §5. Treat an unverifiable Web Push response as uncertain and keep the private resource URL out of terminal and Home output.

The archived prior app executable and plist still match the original hashes. Strict signing fails for both preserved copies because their resource seal is absent. The signed staged bundle is byte-identical to the current installed bundle and passes strict verification. Preserve all copies and distinguish the verified current native bundle from the earlier recovery inputs. The original Alerts source rollback is still available at `97833d0`.

For subsequent RUN activation, the verified rollback pair is Alerts `8ef8964` and the signed Remote GUI stage that matches `/Applications/VibeBrainRemote.app`. Alerts `8ef8964` differs from the native checkpoint `c3bec09` only in the tracker. Both older app copies have a linker-only ad hoc executable signature, an unbound plist, and no sealed resources. Retain them as historical recovery inputs.

An isolated installed check timed out when `alerts test` read its configured Auth reference. The recovered source launches `total-recall auth secret get` from `notify-core.mjs`. The same call is reached by authenticated Home dry checks. The host supplies its verified package root and selected context to every plugin command. Auth already exports a host store selector, app-specific key resolution and audited reads. Use those contracts in the hosted command process and preserve the direct caller's Auth CLI transport.

Gate `78449688` reproduced 5-second timeouts in Telegram replies, receipt acknowledgement, Web Push enrollment and responder workflows. Those async command paths still invoke synchronous native state workers for several mutations. Move those calls to the same in-process native mutation interface adopted for NAT-04. Preserve the caller's receipts and the gate's existing thresholds.

### Candidate review and dispositions (2026-12-04)

Alerts `763e5ae2fe9ce22725a8b0730e004f6360e19c83` differs from the tested `ead32a3` only in the tracker. The offline archive still has 33 entries and SHA-1 `7f55371526da4535bb1deb3570cd89b72ed121ef`. The companion Remote is based on `9311e68` and matches the retained `remote-owner.patch` with SHA-256 `e017ce5b5c21113623c27c97bf3c24c1176381d69cfb5fa418ed7fe7e9328f2b`. The installed live pair still matches the signed rollback checkpoint. The available Metaharness review receipts for both owners identify older diffs.

| Findings | Disposition for this candidate | Remaining acceptance |
| --- | --- | --- |
| A-001–A-004, HOME-A1–A3, DW-01–DW-04 | Dispatch Watch replaces the legacy card. It uses the safe registry projection and native receipts, binds layout to component width, and supplies keyboard focus and 44-pixel controls. The isolated packaged Home and creator gate establish the candidate behavior. | Confirm the same CLI and Home behavior after approved linked activation. |
| A-101–A-103, RUN-01–RUN-03, NAT-04 | Explicit settings failures, typed provider outcomes, and the journal are implemented. The journal reserves before dispatch, distinguishes unknown outcomes, and makes receipt projection idempotent. The complete gate and isolated install verified config effects, JSON log parsing, redacted results, and restart reconciliation. | Obtain separate authorization for external delivery and record provider acceptance and recipient delivery independently. |
| NAT-01–NAT-03, NAT-05, NAT-08–NAT-10 | The native sender has a per-incident URL, the app selects an exact opaque ID independently of paging, and explicit review is separate from opening. Prior paired-registry and measured native evidence covers selection and scope. NAT-09 supersedes the browser target designed under NAT-06 and NAT-07. | Verify the final linked installation and observe the actual notification body opening the exact existing unreviewed fixture. |
| NAT-11 | The staged Remote classifies malformed incident URLs before registry lookup, cancels any pending incident lookup, and shows its unavailable state. Swift regressions cover malformed, unrelated, and ordered URL cases. | Repeat measured compact and desktop checks on the activated pair, including stale and malformed routes and the unchanged review state. |

Technical review is complete for this checkpoint. Independent review on the exact paired candidate, operator release authorization, and final live acceptance remain open. Historical approval and publication of version `1.1.6` apply to the historical archive. The staged pair should move through the same review and activation handoff, with the verified rollback preserved.

Alerts `main` at `e3d414d` adds recovery for an expired responder dispatch lease. It also switches updates in the asynchronous responder to the synchronous store interface, which can reintroduce the native-host subprocess waits found in RUN verification. The recovery notice says a new attempt started even when the hourly cap defers it. Merge the lease, failure receipt, recovery notice, and cooldown test while retaining in-process mutations and reporting the actual retry outcome. Gate the combined source separately.
