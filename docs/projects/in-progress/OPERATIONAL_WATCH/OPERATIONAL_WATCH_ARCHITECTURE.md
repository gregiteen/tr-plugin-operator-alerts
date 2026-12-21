# OPERATIONAL_WATCH — Architecture

## Cross-owner AI control integration — 2026-12-17 (IC-v2)

**Proposed interfaces:** IC-02/09. Shared research design: `tr-plugin-ai-safety:research/ai-control-integration-20261217.md` (SHA-256 `f4eb1188083a6fad1fa4992cba21f0324352a68176a0368a95728a4e4e49bf98`).

Alerts advisory observation; Core delivery; Auth/Security/resource owner independent stop; PM tracking. No grants/jobs from alerts.


> **Project Prefix**: `OPERATIONAL_WATCH`
> **Derived From**: [OPERATIONAL_WATCH_AUDIT.md](OPERATIONAL_WATCH_AUDIT.md), [OPERATIONAL_WATCH_PRD.md](OPERATIONAL_WATCH_PRD.md)
> **Date**: 2026-12-07

---

## 1. Component Boundaries

```
total-recall alerts watch [--dry-run] [--domains ...] [--json]
        │
        ▼
    cli.mjs  ──►  watch.mjs (runOperationalWatch)
                     │
                     ├── 1. Probe Layer (executes verified Total Recall CLIs)
                     │      • lessons status --global
                     │      • meta-harness active-sessions|reviews|usage-queue|quota|status|capacity-status --json
                     │      • auth status --json
                     │      • system-monitor capacity --json
                     │      • cloudroom status --json
                     │      • project-manager status --json
                     │      • git fleet --json
                     │
                     ├── 2. Pure Evaluators (one per domain, zero side effects)
                     │      • evaluateLessonReview(data, ctx)
                     │      • evaluateMetaHarness(data, ctx)
                     │      • evaluateAuthQuota(data, ctx)
                     │      • evaluateCapacityCloudroom(data, ctx)
                     │      • evaluateProjectManager(data, ctx)
                     │      • evaluateGitDrift(data, ctx)
                     │
                     ├── 3. SSSS Watch State Machine (PluginStateStore -> watch-state.json)
                     │      • Tracks consecutiveHits, episode, eventId, incidentId, status (pending|alerted|cleared)
                     │      • Tracks lastCampaignScope for narrowed-campaign detection
                     │      • Domain-isolated clearing: only clears domains whose probe succeeded
                     │
                     └── 4. Delivery & Auto-Clear Bridge (notify-core.mjs)
                            • Resolves OS + Telegram channels from loadConfig()
                            • Fires sendNotification({ channels, eventId, severity, source, sourceContext, respond, dry })
                            • On recovery: sends Cleared notice (respond: false) and calls reviewIncident(incidentId)
                            • Responder (responder.mjs / responder-run.mjs) dispatches actionable verified-owner alerts
                              via meta-harness route at priority: 'critical' (zero pinned harnesses/models)
```

---

## 2. State Machine & Deduplication

### 2.1 Episode Lifecycle
Each detected condition has a deterministic `key` (e.g., `lesson-review:paused`, `meta-harness:job-stalled:<jobId>`, `cloudroom:unhealthy`).

- **New / Re-occurring (`absent` or `cleared` -> `pending`)**:
  - `episode = (prior?.episode ?? 0) + 1`
  - `consecutiveHits = 1`
  - `firstSeenAt = nowIso`, `lastSeenAt = nowIso`
- **Sustained check gate (`pending` -> `alerted`)**:
  - When `consecutiveHits >= condition.sustainedRequired` (1 for immediate conditions; 2 for sustained conditions like capacity, Cloudroom, Lesson Review queue stall, Project Manager stuck campaign, git unpushed/behind drift):
  - `eventId = watch:<sha256(key).slice(0, 24)>:ep<episode>`
  - Deliver to configured `os` and `telegram` channels (fallback `['os']`).
  - Record `status = 'alerted'`, `alertedAt = nowIso`, `incidentId = delivered[0]?.incident_id ?? null`.
- **Steady active state (`alerted` -> `alerted`)**:
  - Condition still present: update `lastSeenAt`, increment `consecutiveHits`, do **not** call `sendNotification` again (`action: 'deduplicated'`).
- **Auto-clear (`alerted` -> `cleared`)**:
  - Only evaluated for domains whose probe succeeded in this run.
  - Send one clear notification with `eventId = "${entry.eventId}:cleared"`, `title = "Cleared: ${entry.title}"`, `severity = 'info'`, `respond = false`.
  - If `!dry` and `entry.incidentId`: call `reviewIncident(entry.incidentId)` (best-effort; ignores already-reviewed/missing).
  - Mark `status = 'cleared'`, `clearedAt = nowIso`, `consecutiveHits = 0`.
- **Transient blip (`pending` -> removed)**:
  - If a `pending` condition disappears before reaching `sustainedRequired`, remove it silently without alerting.

---

## 3. Channel Resolution & Responder Safety

- **Channels**: `resolveWatchChannels(config)` selects every configured channel in `['os', 'telegram']` (preserving OS + Telegram coverage per operator policy) and falls back to `['os']` if neither is configured.
- **Usage-signal suppression avoidance**: Watch alerts use `eventId` prefixed with `watch:` rather than `meta-harness-wall-`, so `notify-core.mjs` `isUsageSignal()` does not silently suppress operator-facing auth/quota wall alerts.
- **Responder `priority: 'critical'`**: `responder-run.mjs` `dispatchRequest()` unconditionally sends `priority: 'critical'` and never hardcodes any harness or model string.
- **Verified operational-watch origin binding**: `notify-core.mjs` exports an unforgeable in-process `WATCH_ORIGIN` symbol. Only `watch.mjs` passes `trustedOrigin: WATCH_ORIGIN` to `sendNotification()`, which binds `origin: { verified: true, binding: 'operational-watch', source }` for `watch:` events without exposing any CLI override. Each watch condition sets `sourceContext.operation = condition.key` so distinct conditions for the same owner never collide in `responder.mjs`'s `conditionKey()`.
- **Safe `respond` boundary**:
  - `respond: false` for `meta-harness` (rule: never dispatch Metaharness to fix Metaharness), `auth-quota` (never spawn jobs into a quota/auth wall), `capacity:host-saturated` (never spawn jobs onto an overloaded host), `lesson-review:paused|held|fix-holds` (intentional operator holds), and `git-drift` (multi-repo git state requires operator review).
  - `respond: true` for verified-owner operational failures (`cloudroom:unhealthy`, `project-manager:campaign-stuck`, `lesson-review:stalled`).

---

## 4. JSON Parsing & Non-Zero Exit Handling
Several verified Total Recall CLIs (e.g., `cloudroom status --json`, `git fleet --json`) exit with status 1 when reporting degraded health while still printing valid structured JSON on stdout, and `lessons status --global` emits an informational log line after the JSON payload.
The probe runner extracts the structured JSON object from stdout (checking full stdout first, then scanning lines for the first valid JSON object that is not a bare `throttled-fetch` log line) and treats the probe as successful whenever a valid structured payload is parsed.

## Optional Wi-Fi coverage
Operational Watch calls existing wifi fleet --json; validates aggregate counts and coverage; reuses native watch state, deduplication and clearing. No per-node identifiers in alert payload, no new scheduler.
