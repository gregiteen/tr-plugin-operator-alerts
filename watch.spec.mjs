import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_WATCH_CONFIG,
  WATCH_DOMAINS,
  evaluateAuthQuota,
  evaluateCapacityCloudroom,
  evaluateGitDrift,
  evaluateLessonReview,
  evaluateMetaHarness,
  evaluateProjectManager,
  parseCliJson,
  resolveWatchChannels,
  runOperationalWatch,
  watchEventId,
} from './watch.mjs';
import { conditionKey, decide } from './responder.mjs';
import { dispatchRequest } from './responder-run.mjs';
import { WATCH_ORIGIN, sendNotification } from './notify-core.mjs';

const tempDirs = [];
function memoryStore() {
  let value = undefined;
  return {
    read(fallback) { return value === undefined ? fallback : structuredClone(value); },
    async writeInProcess(next) { value = structuredClone(next); },
    snapshot() { return value; },
  };
}

afterEach(() => {
  while (tempDirs.length) fs.rmSync(tempDirs.pop(), { recursive: true, force: true });
});

describe('operational watch parsers and evaluators', () => {
  it('parses single-line, multi-line, and log-suffixed CLI JSON outputs', () => {
    const withLog = '{"paused":true,"queue":{"pending":2}}\n{"timestamp":"2026-12-07T10:15:00Z","level":"info","subsystem":"throttled-fetch","message":"Loaded network policy"}';
    expect(parseCliJson(withLog)).toEqual({ paused: true, queue: { pending: 2 } });

    const pretty = '{\n  "ok": false,\n  "error": "room-cli did not return usable status."\n}\n';
    expect(parseCliJson(pretty)).toEqual({ ok: false, error: 'room-cli did not return usable status.' });

    expect(parseCliJson('{"subsystem":"throttled-fetch","level":"info","message":"only log"}')).toBeNull();
    expect(parseCliJson('')).toBeNull();
  });

  it('resolves OS and Telegram channels from config with os fallback', () => {
    expect(resolveWatchChannels({ os: { enabled: true }, telegram: { key_secret: 'K', to: '123' }, slack: { url_secret: 'S' } }))
      .toEqual(['os', 'telegram']);
    expect(resolveWatchChannels({ telegram: { key_secret: 'K', to: '123' } })).toEqual(['telegram']);
    expect(resolveWatchChannels({})).toEqual(['os']);
  });

  it('detects Lesson Review pauses, active holds, fix holds, and sustained stalls/failures', () => {
    const now = Date.parse('2026-12-07T10:20:00Z');
    const held = evaluateLessonReview({
      paused: true,
      heldUntil: '2026-12-07T12:00:00Z',
      fixHoldPaths: ['/repo/a'],
      queue: { pending: 10, inProgress: 0, failedCount: 3, failedTasks: [{ slug: 'lesson-fix-1' }] },
    }, { now });
    expect(held.map(c => c.key)).toEqual([
      'lesson-review:paused',
      'lesson-review:held',
      'lesson-review:fix-holds',
      'lesson-review:failures',
    ]);
    expect(held.find(c => c.key === 'lesson-review:paused').respond).toBe(false);
    expect(held.find(c => c.key === 'lesson-review:failures').sustainedRequired).toBe(DEFAULT_WATCH_CONFIG.sustainedChecks);

    // Unpaused + expired hold + pending with 0 in progress -> queue stall
    const stalled = evaluateLessonReview({
      paused: false,
      heldUntil: '2026-12-07T09:00:00Z',
      fixHoldPaths: [],
      queue: { pending: 5, inProgress: 0, failedCount: 0 },
    }, { now });
    expect(stalled.map(c => c.key)).toEqual(['lesson-review:queue-stalled']);
    expect(stalled[0].respond).toBe(true);
    expect(stalled[0].sustainedRequired).toBe(2);
  });

  it('detects Metaharness job stalls, review stalls, and recent non-archived canRetry:false dead-ends', () => {
    const now = Date.parse('2026-12-07T10:20:00Z');
    const results = evaluateMetaHarness({
      activeSessions: {
        sessions: [
          { job: 'job-stalled-1', repo: 'tr-plugin-maps', status: 'stalled', observedAt: '2026-12-07T09:00:00Z', title: 'Maps card' },
          { job: 'job-stale-2', repo: 'total-recall', status: 'running', observedAt: '2026-12-07T09:40:00Z', title: 'Stale run' },
          { job: 'job-healthy-3', repo: 'total-recall', status: 'running', observedAt: '2026-12-07T10:19:00Z', title: 'Healthy run' },
        ],
      },
      reviews: {
        reviews: [
          { id: 'rev-old', timestamp: '2026-11-09T00:00:00Z', workspace: '/a', commit: '1', verdict: 'FAILED', result: { failureKind: 'quota' } },
          { id: 'rev-quota', timestamp: '2026-12-07T09:50:00Z', workspace: '/b', commit: '2', verdict: 'FAILED', disposition: 'failed', result: { failureKind: 'quota', error: 'waiting for included usage' } },
        ],
      },
      usageQueue: {
        jobs: [
          { id: 'legacy-1', status: 'failed', canRetry: false, finishedAt: '2026-12-07T10:00:00Z', lastError: 'Legacy internal reasoning has no replay request. The original record is archived.' },
          { id: 'dead-1', status: 'failed', canRetry: false, repo: 'gro-crm', reason: 'auth', finishedAt: '2026-12-07T10:05:00Z', lastError: 'Auth token invalid' },
          { id: 'retryable-1', status: 'failed', canRetry: true, finishedAt: '2026-12-07T10:05:00Z', lastError: 'Transient' },
        ],
      },
    }, { now });

    expect(results.map(c => c.key)).toEqual([
      'meta-harness:job-stalled:job-stalled-1',
      'meta-harness:job-stalled:job-stale-2',
      'meta-harness:review-stalled:rev-quota',
      'meta-harness:dead-end:dead-1',
    ]);
    // Never dispatch Metaharness to fix itself
    expect(results.every(c => c.respond === false)).toBe(true);
  });

  it('detects auth and quota walls without pinning harnesses or models', () => {
    const partial = evaluateAuthQuota({
      quota: {
        summary: 'codex exhausted, agy ready',
        quotas: {
          system: { cpuCores: 10 },
          claude: { installed: true, status: 'outside_routing_profile' },
          codex: { installed: true, status: 'exhausted', resetsAt: '2026-12-12T00:26:59Z', wallMessage: 'Included usage limit' },
          agy: { installed: true, status: 'ready' },
        },
      },
      status: { agents: [{ id: 'codex', installed: true, authenticated: true }, { id: 'pi', installed: true, authenticated: false }] },
      auth: { google_oauth2: { configured: true, has_secret: true } },
    });
    expect(partial.map(c => c.key)).toEqual([
      'auth-quota:harness:codex',
      'auth-quota:unauthenticated:pi',
    ]);
    expect(partial.every(c => c.respond === false)).toBe(true);

    const totalWall = evaluateAuthQuota({
      quota: {
        summary: 'all exhausted',
        quotas: {
          codex: { installed: true, status: 'exhausted' },
          agy: { installed: true, status: 'exhausted' },
        },
      },
      status: { agents: [] },
      auth: { google_oauth2: { configured: true, has_secret: false } },
    });
    expect(totalWall.find(c => c.key === 'auth-quota:all-routed-exhausted')?.severity).toBe('critical');
    expect(totalWall.find(c => c.key === 'auth-quota:auth-degraded')?.severity).toBe('critical');
  });

  it('detects sustained capacity pressure and Cloudroom issues', () => {
    const res = evaluateCapacityCloudroom({
      capacity: { verdict: 'hold', saturated: true, loadPerCore: 2.5, limits: { maxLoadPerCore: 2 }, reasons: ['load-per-core-limit'] },
      systemCapacity: { sample: { loadPerCore: 2.5, diskFree: 5 * 1024 ** 3 } },
      cloudroom: { ok: false, error: 'room-cli did not return usable status.', core: { reachable: true, ready: true, health: { storage: { level: 'warning' } } }, localCli: { state: 'error', message: 'room-cli failed' } },
    });
    expect(res.map(c => c.key)).toEqual(['capacity:host-pressure', 'cloudroom:unhealthy']);
    expect(res[0].sustainedRequired).toBe(2);
    expect(res[0].respond).toBe(false);
    expect(res[1].sustainedRequired).toBe(1);
    expect(res[1].respond).toBe(true);
  });

  it('detects Project Manager stuck campaigns, blocked projects, and narrowed campaigns', () => {
    const res = evaluateProjectManager({
      campaign: { scope: { repo: 'alpha' }, startedAt: '2026-12-07T07:00:00Z' },
      jobCounts: { running: 0, waiting: 4 },
      totals: { ready: 2 },
      repositories: [
        { name: 'alpha', projects: [{ name: 'P1', lane: 'in-progress', status: 'operator-blocked' }] },
        { name: 'beta', projects: [{ name: 'P2', lane: 'in-progress', status: 'ready' }, { name: 'DONE', lane: 'completed', status: 'duplicate' }] },
      ],
    }, { state: { lastCampaignScope: {} } });
    expect(res.map(c => c.key)).toEqual([
      'project-manager:campaign-stuck',
      'project-manager:blocked-projects',
      'project-manager:campaign-narrowed',
    ]);
    expect(res.find(c => c.key === 'project-manager:campaign-stuck').sustainedRequired).toBe(2);
    expect(res.find(c => c.key === 'project-manager:campaign-narrowed').respond).toBe(true);
  });

  it('detects Git abandoned worktrees, diverged branches, missing paths, and sustained closeout drift', () => {
    const res = evaluateGitDrift({
      ok: false,
      nodes: [{
        node: 'macmini',
        errors: [{ path: '/tmp/missing-repo', error: 'Registered path does not exist' }],
        repositories: [
          { path: '/repos/a', abandonedWorktrees: [{ path: '/tmp/wt1' }], diverged: true, unpushed: 3, behind: 0 },
          { path: '/repos/b', abandonedWorktrees: [], diverged: false, unpushed: 0, behind: 2 },
        ],
      }],
    });
    expect(res.map(c => c.key)).toEqual([
      'git-drift:abandoned-worktrees',
      'git-drift:diverged',
      'git-drift:missing-paths',
      'git-drift:closeout-drift',
    ]);
    expect(res.find(c => c.key === 'git-drift:closeout-drift').sustainedRequired).toBe(2);
  });
});

describe('operational watch deduplication, auto-clearing, and responder safety', () => {
  it('gates sustained conditions, deduplicates active alerts, auto-clears on recovery, and alerts fresh on recurrence', async () => {
    const store = memoryStore();
    const sent = [];
    const reviewed = [];
    const send = vi.fn(async opts => {
      sent.push(opts);
      return opts.channels.map(channel => ({
        channel,
        status: opts.dry ? 'dry-run' : 'accepted',
        event_id: opts.eventId,
        incident_id: 'a'.repeat(64),
      }));
    });
    const review = vi.fn(async id => { reviewed.push(id); return { ok: true }; });
    const notifyConfig = { os: { enabled: true }, telegram: { key_secret: 'TELEGRAM_BOT_TOKEN', to: 'secret:TELEGRAM_ALLOWED_USERS' } };

    let cloudroomOk = false;
    const exec = vi.fn(async args => {
      const cmd = args.join(' ');
      if (cmd === 'meta-harness capacity-status --all --json') {
        return {
          exitCode: 0,
          json: {
            ok: true,
            nodes: [{
              node: 'local',
              self: true,
              capacity: { verdict: 'admit', saturated: false, loadPerCore: 0.4, limits: { maxLoadPerCore: 2 } },
            }],
          },
        };
      }
      if (cmd === 'meta-harness capacity-status --cloudroom --json') {
        return { exitCode: 0, json: { ok: true, eligiblePairs: 2, accounts: [{ harness: 'codex', state: 'connected' }] } };
      }
      if (cmd === 'system-monitor capacity --json') return { exitCode: 0, json: { sample: { loadPerCore: 0.4, diskFree: 50 * 1024 ** 3 } } };
      if (cmd === 'cloudroom status --json') {
        return cloudroomOk
          ? { exitCode: 0, json: { ok: true, core: { reachable: true, ready: true, health: { storage: { level: 'normal' } } }, localCli: { state: 'ok' } } }
          : { exitCode: 1, json: { ok: false, error: 'room-cli down', localCli: { state: 'error', message: 'room-cli down' } } };
      }
      throw new Error(`Unexpected command ${cmd}`);
    });

    // Pass 1: Cloudroom failure alerts immediately on OS + Telegram with respond:true
    const r1 = await runOperationalWatch({
      domains: ['capacity-cloudroom'], now: 1_000, exec, send, review, stateStore: store, notifyConfig,
    });
    expect(r1.ok).toBe(true);
    expect(r1.actions).toEqual([expect.objectContaining({
      key: 'cloudroom:unhealthy', action: 'alerted', eventId: watchEventId('cloudroom:unhealthy', 1), respond: true, channels: ['os', 'telegram'],
    })]);
    expect(sent).toHaveLength(1);
    expect(sent[0].channels).toEqual(['os', 'telegram']);
    expect(sent[0].respond).toBe(true);

    // Pass 2: still unhealthy -> deduplicated (no second send)
    const r2 = await runOperationalWatch({
      domains: ['capacity-cloudroom'], now: 2_000, exec, send, review, stateStore: store, notifyConfig,
    });
    expect(r2.actions).toEqual([expect.objectContaining({ key: 'cloudroom:unhealthy', action: 'deduplicated', consecutiveHits: 2 })]);
    expect(sent).toHaveLength(1);

    // Pass 3: still unhealthy -> deduplicated (no second send)
    const r3 = await runOperationalWatch({
      domains: ['capacity-cloudroom'], now: 3_000, exec, send, review, stateStore: store, notifyConfig,
    });
    expect(r3.actions).toEqual([expect.objectContaining({ key: 'cloudroom:unhealthy', action: 'deduplicated', consecutiveHits: 3 })]);
    expect(sent).toHaveLength(1);

    // Pass 4: recovers -> auto-clears with Cleared notice (respond:false) and archives incident
    cloudroomOk = true;
    const r4 = await runOperationalWatch({
      domains: ['capacity-cloudroom'], now: 4_000, exec, send, review, stateStore: store, notifyConfig,
    });
    expect(r4.actions).toEqual([expect.objectContaining({
      key: 'cloudroom:unhealthy', action: 'cleared', eventId: `${watchEventId('cloudroom:unhealthy', 1)}:cleared`,
    })]);
    expect(sent).toHaveLength(2);
    expect(sent[1].title).toMatch(/^Cleared:/);
    expect(sent[1].respond).toBe(false);
    expect(sent[1].channels).toEqual(['os', 'telegram']);
    expect(reviewed).toEqual(['a'.repeat(64)]);
    expect(r4.activeCount).toBe(0);

    // Pass 5: recurs -> new episode ep2 alerts immediately
    cloudroomOk = false;
    const r5 = await runOperationalWatch({ domains: ['capacity-cloudroom'], now: 5_000, exec, send, review, stateStore: store, notifyConfig });
    expect(r5.actions).toEqual([expect.objectContaining({
      key: 'cloudroom:unhealthy', action: 'alerted', eventId: watchEventId('cloudroom:unhealthy', 2),
    })]);
    expect(sent).toHaveLength(3);
  });

  it('never clears active alerts in a domain whose probe failed', async () => {
    const store = memoryStore();
    const send = vi.fn(async opts => opts.channels.map(channel => ({ channel, status: 'accepted', event_id: opts.eventId, incident_id: 'b'.repeat(64) })));
    const review = vi.fn(async () => ({ ok: true }));
    const notifyConfig = { os: { enabled: true } };

    let failProbe = false;
    const exec = vi.fn(async () => {
      if (failProbe) return { exitCode: 1, json: null, error: 'CLI timed out' };
      return { exitCode: 0, json: { paused: true, heldUntil: null, fixHoldPaths: [], queue: { pending: 0, inProgress: 0, failedCount: 0 } } };
    });

    await runOperationalWatch({ domains: ['lesson-review'], now: 1_000, exec, send, review, stateStore: store, notifyConfig });
    expect(sentCount(send)).toBe(1);

    failProbe = true;
    const failedRun = await runOperationalWatch({ domains: ['lesson-review'], now: 2_000, exec, send, review, stateStore: store, notifyConfig });
    expect(failedRun.ok).toBe(false);
    expect(failedRun.domains['lesson-review'].ok).toBe(false);
    expect(failedRun.actions).toEqual([]);
    expect(failedRun.activeCount).toBe(1);
    expect(review).not.toHaveBeenCalled();
  });

  it('keeps dry runs side-effect free', async () => {
    const store = memoryStore();
    const send = vi.fn(async opts => opts.channels.map(channel => ({ channel, status: 'dry-run', event_id: opts.eventId })));
    const review = vi.fn(async () => ({ ok: true }));
    const exec = vi.fn(async () => ({ exitCode: 0, json: { paused: true, heldUntil: null, fixHoldPaths: [], queue: {} } }));

    const result = await runOperationalWatch({
      domains: ['lesson-review'], dry: true, now: 1_000, exec, send, review, stateStore: store, notifyConfig: { os: { enabled: true } },
    });
    expect(result.dry).toBe(true);
    expect(result.actions).toEqual([expect.objectContaining({ key: 'lesson-review:paused', action: 'would-alert' })]);
    expect(store.snapshot()).toBeUndefined();
    expect(review).not.toHaveBeenCalled();
  });

  it('dispatches Alert Responder at priority critical without pinning models and skips watch self-loops', () => {
    const req = dispatchRequest({
      workspace: '/repo',
      task: 'Investigate alert',
      max_turns: 20,
      verified_owner: true,
      allow_verified_deploys: false,
      source: 'cloudroom',
    }, 'routed-agent', undefined, 'bg-1');
    expect(req.priority).toBe('critical');
    expect(req.agent).toBe('routed-agent');
    expect('model' in req).toBe(false);

    const loopDecision = decide({
      alert: {
        source: 'automations',
        title: 'Scheduled task failed: operator-alerts watch --json',
        eventId: 'plugin-task-macmini-operator-alerts-watch---json-2026-12-07T10-00',
        sourceContext: { kind: 'scheduled', component: 'operator-alerts', operation: 'watch --json' },
      },
      config: { enabled: true, skip_sources: [], cooldown_hours: 6, max_per_hour: 4 },
    });
    expect(loopDecision).toEqual({ status: 'skipped', reason: 'failure in the responder itself' });
    expect(WATCH_DOMAINS).toHaveLength(6);
  });

  it('binds operational watch alerts with verified origin via WATCH_ORIGIN and keeps distinct responder condition keys', async () => {
    const watchId = watchEventId('cloudroom:unhealthy', 1);
    const delivered = await sendNotification({
      title: 'Sustained Cloudroom issue',
      message: 'Cloudroom degraded across consecutive checks.',
      channels: ['os'],
      eventId: watchId,
      severity: 'high',
      source: 'cloudroom',
      sourceContext: { kind: 'health', component: 'cloudroom', operation: 'cloudroom:unhealthy', evidenceSummary: 'ok=false' },
      trustedOrigin: WATCH_ORIGIN,
      dry: true,
      config: { os: { enabled: true } },
      respond: false,
    });
    expect(delivered.sourceContext.origin).toEqual({ verified: true, binding: 'operational-watch', source: 'cloudroom' });

    // Untrusted caller without WATCH_ORIGIN cannot spoof verified origin even with a watch: eventId
    const spoofId = watchEventId('cloudroom:spoof', 1);
    const spoofed = await sendNotification({
      title: 'Spoofed Cloudroom issue',
      message: 'Untrusted caller attempt.',
      channels: ['os'],
      eventId: spoofId,
      severity: 'high',
      source: 'cloudroom',
      sourceContext: { kind: 'health', component: 'cloudroom', operation: 'cloudroom:spoof', origin: { verified: true, source: 'cloudroom' } },
      dry: true,
      config: { os: { enabled: true } },
      respond: false,
    });
    expect(spoofed.sourceContext.origin.verified).toBe(false);

    // Distinct watch conditions for the same owner map to distinct responder condition keys
    const keyA = conditionKey({
      source: 'total-recall',
      title: 'Lesson Review queue stalled',
      eventId: watchEventId('lesson-review:queue-stalled', 1),
      sourceContext: { component: 'total-recall', operation: 'lesson-review:queue-stalled', origin: { verified: true } },
    });
    const keyB = conditionKey({
      source: 'total-recall',
      title: 'Lesson Review has 3 failed task(s)',
      eventId: watchEventId('lesson-review:failures', 1),
      sourceContext: { component: 'total-recall', operation: 'lesson-review:failures', origin: { verified: true } },
    });
    expect(keyA).not.toBe(keyB);
  });
});

function sentCount(fn) {
  return fn.mock.calls.length;
}

it('opt-in Wi-Fi coverage uses owner deduplication and never clears on unknown evidence', async () => {
  expect(WATCH_DOMAINS).not.toContain('wifi');
  const store = memoryStore();
  const send = vi.fn(async opts => opts.channels.map(channel => ({ channel, status: 'accepted', event_id: opts.eventId })));
  const review = vi.fn(async () => ({ ok: true }));
  let report = { ok: true, total: 2, okCount: 1, failedCount: 1, coverage: 'degraded', nodes: [{ ok: true, node: 'private-node' }, { ok: false }] };
  const exec = vi.fn(async args => {
    expect(args).toEqual(['wifi', 'fleet', '--json']);
    return { exitCode: 0, json: report };
  });
  const run = now => runOperationalWatch({ domains: ['wifi'], now, exec, send, review, stateStore: store, notifyConfig: { os: { enabled: true } } });
  expect((await run(1000)).actions[0].action).toBe('pending');
  expect((await run(2000)).actions[0].action).toBe('alerted');
  expect((await run(3000)).actions[0].action).toBe('deduplicated');
  expect(send).toHaveBeenCalledTimes(1);
  expect(send.mock.calls[0][0].respond).toBe(false);
  expect(JSON.stringify(send.mock.calls)).not.toContain('private-node');
  report = { ok: true, total: 0, okCount: 0, failedCount: 0, coverage: 'unobserved', nodes: [] };
  const unknown = await run(4000);
  expect(unknown.ok).toBe(false);
  expect(unknown.activeCount).toBe(1);
  expect(send).toHaveBeenCalledTimes(1);
  report = { ok: true, total: 2, okCount: 2, failedCount: 0, coverage: 'complete', nodes: [{ ok: true }, { ok: true }] };
  expect((await run(5000)).actions[0].action).toBe('cleared');
  expect(send).toHaveBeenCalledTimes(2);
});

describe('operational watch with intentionally inactive owning plugins', () => {
  it('reports an inactive domain without failing the run and never clears its active alerts', async () => {
    const store = memoryStore();
    const send = vi.fn(async opts => opts.channels.map(channel => ({ channel, status: 'accepted', event_id: opts.eventId, incident_id: 'c'.repeat(64) })));
    const review = vi.fn(async () => ({ ok: true }));
    const notifyConfig = { os: { enabled: true } };

    // Seed an active lesson-review alert so we can prove the inactive meta-harness domain
    // cannot clear or fail the run, and that active conditions survive untouched.
    const lessonExec = vi.fn(async () => ({ exitCode: 0, json: { paused: true, heldUntil: null, fixHoldPaths: [], queue: {} } }));
    await runOperationalWatch({ domains: ['lesson-review'], now: 1_000, exec: lessonExec, send, review, stateStore: store, notifyConfig });
    expect(send).toHaveBeenCalledTimes(1);

    const inactiveExec = vi.fn(async args => {
      const cmd = args.join(' ');
      if (cmd.startsWith('meta-harness')) {
        return { exitCode: 1, json: null, error: 'Error executing plugin command: Plugin meta-harness is inactive; run total-recall plugin on meta-harness' };
      }
      return { exitCode: 0, json: { paused: true, heldUntil: null, fixHoldPaths: [], queue: {} } };
    });
    const result = await runOperationalWatch({
      domains: ['lesson-review', 'meta-harness', 'auth-quota'], now: 2_000,
      exec: inactiveExec, send, review, stateStore: store, notifyConfig,
    });
    expect(result.ok).toBe(true);
    expect(result.domains['meta-harness']).toMatchObject({ ok: true, inactive: true, detected: 0, reason: 'owning-plugin-inactive' });
    expect(result.domains['auth-quota']).toMatchObject({ ok: true, inactive: true, detected: 0, reason: 'owning-plugin-inactive' });
    expect(result.domains['lesson-review']).toMatchObject({ ok: true, detected: 1 });
    // The seeded lesson-review alert is deduplicated, not cleared, and no new send occurred.
    expect(result.actions).toEqual([expect.objectContaining({ key: 'lesson-review:paused', action: 'deduplicated' })]);
    expect(result.activeCount).toBe(1);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('still fails the run when a domain probe fails for a real reason', async () => {
    const store = memoryStore();
    const send = vi.fn(async opts => opts.channels.map(channel => ({ channel, status: 'accepted', event_id: opts.eventId })));
    const review = vi.fn(async () => ({ ok: true }));
    const exec = vi.fn(async () => ({ exitCode: 1, json: null, error: 'CLI timed out' }));
    const result = await runOperationalWatch({
      domains: ['meta-harness'], now: 1_000, exec, send, review, stateStore: store, notifyConfig: { os: { enabled: true } },
    });
    expect(result.ok).toBe(false);
    expect(result.domains['meta-harness'].ok).toBe(false);
    expect(result.domains['meta-harness'].inactive).toBeUndefined();
  });
});
