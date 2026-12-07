import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

vi.mock('./auth-client.mjs', () => ({ readAuthSecret: vi.fn(() => 'auth-fixture-key') }));
let home;
let originalPath;
beforeEach(() => {
  originalPath = process.env.PATH;
  home = fs.mkdtempSync(path.join(os.tmpdir(), 'notify-'));
  process.env.TR_NOTIFY_HOME = home;
  process.env.NOTIFY_TEST_KEY = 'ignored-ambient';
  vi.resetModules();
});
afterEach(() => {
  delete process.env.TR_NOTIFY_HOME;
  delete process.env.NOTIFY_TEST_KEY;
  delete process.env.NOTIFY_LOG;
  delete process.env.NOTIFIER_FAIL;
  if (originalPath === undefined) delete process.env.PATH;
  else process.env.PATH = originalPath;
  vi.restoreAllMocks();
  fs.rmSync(home, { recursive: true, force: true });
});

function installFakeTerminalNotifier(version = '3.1.0') {
  const directory = path.join(home, 'bin');
  fs.mkdirSync(directory, { recursive: true });
  const binary = path.join(directory, 'terminal-notifier');
  const log = path.join(home, 'terminal-notifier-args.log');
  fs.writeFileSync(binary, `#!/bin/sh\nif [ "$1" = "-version" ]; then echo "terminal-notifier ${version}"; exit 0; fi\n` +
    'if [ "${NOTIFIER_FAIL:-}" = "3" ]; then echo "Notifications are not allowed" >&2; exit 3; fi\nprintf "%s\\n" "$@" >> "$NOTIFY_LOG"\n');
  fs.chmodSync(binary, 0o755);
  process.env.PATH = `${directory}${path.delimiter}${originalPath || ''}`;
  process.env.NOTIFY_LOG = log;
  return log;
}

const config = {
  email: { key_secret: 'NOTIFY_TEST_KEY', to: 'op@example.com', from: 'alerts@example.com' },
  sms: { key_secret: 'NOTIFY_TEST_KEY', to: '+15550001111', from: '+15550002222' },
  slack: {},
};

async function core() { return import('./notify-core.mjs'); }

describe('operator-alerts core', () => {
  it('derives systemd evidence and a stable event from the failed service invocation', async () => {
    const { systemdFailureContext } = await import('./source-context.mjs');
    const invocationId = 'c422f20bc8df4ea9b5d4da211b68a822';
    const operation = 'jsn-mail-poll.service';
    const env = { MONITOR_UNIT: operation, MONITOR_INVOCATION_ID: invocationId,
      MONITOR_SERVICE_RESULT: 'exit-code', MONITOR_EXIT_CODE: 'exited', MONITOR_EXIT_STATUS: '1' };
    const args = { source: 'portfolio-site', component: 'job-search-navigator', unit: operation };
    const failure = systemdFailureContext(args, { env, node: 'mail' });
    expect(failure.eventId).toBe(`systemd:mail:${operation}:${invocationId}`);
    expect(failure.sourceContext).toMatchObject({ node: 'mail', operation, exitStatus: '1',
      receipt: { kind: 'systemd-journal', id: invocationId, operation } });
    expect(systemdFailureContext(args, { env: { ...env, INVOCATION_ID: 'new-handler' }, node: 'mail' })).toEqual(failure);
    expect(() => systemdFailureContext({ ...args, unit: 'other.service' }, { env, node: 'mail' })).toThrow(/could not be identified/);
  });
  it('offers a pressure episode to the responder if the alert was already delivered', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('', { status: 200 }));
    const { readAuthSecret } = await import('./auth-client.mjs');
    vi.mocked(readAuthSecret).mockResolvedValueOnce('https://example.invalid/fixture');
    const { sendNotification } = await core();
    const opts = { title: 'Sustained load pressure', message: 'Observed pressure', source: 'system-monitor',
      eventId: 'mesh-pressure-' + '1'.repeat(24), channels: ['webhook'],
      config: { webhook: { url_secret: 'NOTIFY_TEST_KEY' } } };
    expect(await sendNotification({ ...opts, respond: false })).toMatchObject([{ status: 'accepted' }]);
    const retry = await sendNotification(opts);
    expect(retry).toMatchObject([{ status: 'duplicate' }]);
    expect(retry.response).toMatchObject({ status: 'disabled', event_id: opts.eventId });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('attributes a scheduled delivery to the plugin while redacting the incident payload', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('', { status: 200 }));
    const { readAuthSecret } = await import('./auth-client.mjs');
    vi.mocked(readAuthSecret).mockResolvedValueOnce('https://example.invalid/fixture');
    const { sendNotification, notificationStatus } = await core();
    const routes = { webhook: { url_secret: 'NOTIFY_TEST_KEY' } };
    await sendNotification({ title: 'Scheduled task failed: system-monitor traffic', message: 'private diagnostic',
      source: 'automations', eventId: 'plugin-task-node-system-monitor-traffic-fixture', channels: ['webhook'],
      config: routes, respond: false });
    const status = await notificationStatus(routes, { plugin: 'system-monitor' });
    expect(status.coverage).toBe('observed');
    expect(status.recentReceipts).toMatchObject([{ owner: 'system-monitor', channel: 'webhook', status: 'accepted' }]);
    expect(JSON.stringify(status)).not.toContain('private diagnostic');
    expect((await notificationStatus(routes, { plugin: 'other-owner' })).coverage).toBe('unobserved');
  });

  it('records routine usage signals once without calling either configured channel', async () => {
    const fetcher = vi.spyOn(globalThis, 'fetch');
    const { sendNotification, readNotificationLedger } = await core();
    const opts = { title: 'Ecosystem Spend/Velocity Alert (1)', message: 'Trip recorded', source: 'ai-models',
      eventId: 'meta-harness-runaway-fixture', severity: 'critical', config: { os: {}, telegram: {} } };
    for (let i = 0; i < 2; i++) {
      expect(await sendNotification(opts)).toMatchObject([{ channel: 'internal', status: 'suppressed', reason: 'no-operator-decision' }]);
    }
    expect(readNotificationLedger()).toHaveLength(1);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it.each([
    [{ status: 'dispatched' }, { ok: true, status: 'routed' }],
    [{ status: 'failed', terminal: true }, { ok: false, status: 'failed' }],
  ])('accepts only an authenticated reply to the exact decision and ignores replays (%j)', async (handoff, outcome) => {
    const config = { telegram: { key_secret: 'NOTIFY_TEST_KEY', to: '12345' } };
    const update = (id, from, parent, bot = 11111) => ({ update_id: id, message: {
      chat: { id: 12345, type: 'private' }, from: { id: from, is_bot: false }, text: 'Retry only the current work.',
      reply_to_message: { message_id: parent, from: { id: bot, is_bot: true } },
    } });
    const updates = [update(1, 99999, 123), update(2, 12345, 124), update(3, 12345, 123, 22222), update(4, 12345, 123)];
    const fetcher = vi.spyOn(globalThis, 'fetch').mockImplementation(async url => new Response(JSON.stringify({
      ok: true, result: url.endsWith('/sendMessage') ? { message_id: 123, from: { id: 11111 }, chat: { id: 12345 } } : updates,
    })));
    const { sendNotification, pollTelegramReplies } = await core();
    const results = await sendNotification({ title: 'Ecosystem Spend/Velocity Alert (1)', message: 'Job held', source: 'ai-models',
      sourceContext: { kind: 'health', operation: 'credit-monitor', evidence: 'token=private-secret' },
      eventId: 'review-fixture', decision: 'May the held work continue?', config });
    expect(results[0]).toMatchObject({ status: 'accepted', provider_id: 123 });
    expect(results.response).toBeUndefined();
    expect(JSON.parse(fetcher.mock.calls[0][1].body)).toMatchObject({ reply_markup: { force_reply: true } });
    const respond = vi.fn(async () => handoff);
    expect(await pollTelegramReplies({ config, respond })).toMatchObject({ ...outcome, received: 1 });
    expect(respond).toHaveBeenCalledWith(expect.objectContaining({ eventId: 'review-fixture', source: 'ai-models',
      incidentId: results[0].incident_id, sourceContext: expect.objectContaining({ kind: 'health', operation: 'credit-monitor',
        evidence: 'token=[redacted]' }),
      operatorReply: { updateId: 4, text: 'Retry only the current work.' } }));
    expect(await pollTelegramReplies({ config, respond })).toMatchObject({ status: 'idle', received: 0 });
    expect(respond).toHaveBeenCalledTimes(1);
  });

  it('enriches the actual Telegram adapter while preserving markup and keeping private evidence off the channel', async () => {
    const fetcher = vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      new Response(JSON.stringify({ ok: true, result: { message_id: 18 } })));
    const { sendNotification, responseIncident } = await core();
    const source = 'portfolio-site';
    const eventId = 'mail-fixture';
    const originalLink = 'https://mail.example.test/jobs#/app/example';
    const result = await sendNotification({ title: 'Jobs mail check failed', source, eventId,
      message: `<a href="${originalLink}">Open Jobs</a>`, incidentUrl: 'https://status.example.test/incident/18?token=hidden',
      sourceContext: { kind: 'service', component: 'job-search-navigator', operation: 'jsn-mail-poll.service',
        evidence: 'Private details password=private-only', evidenceSummary: 'Could not check & classify mail. token=never-emit',
        receipt: { kind: 'systemd-journal', id: 'invocation-18' } },
      config: { telegram: { key_secret: 'NOTIFY_TEST_KEY', to: '12345', parse_mode: 'HTML' } }, respond: false });
    const body = JSON.parse(fetcher.mock.calls[0][1].body);
    expect(body.parse_mode).toBe('HTML');
    expect(body.text).toContain(`<a href="${originalLink}">Open Jobs</a>`);
    expect(body.text).toContain('From job-search-navigator');
    expect(body.text).toContain('Operation jsn-mail-poll.service');
    expect(body.text).toContain('Could not check &amp; classify mail.');
    expect(body.text).toContain('https://status.example.test/incident/18');
    expect(body.text).not.toMatch(/private-only|Private details|never-emit|token=hidden/);
    expect(responseIncident(source, eventId)).toMatchObject({ incidentId: result[0].incident_id,
      sourceContext: { evidence: 'Private details password=[redacted]' } });
  });

  it('exits nonzero when the Telegram poller reports terminal failure', async () => {
    const state = { ok: false, status: 'failed', received: 1 };
    const previousExit = process.exitCode;
    vi.doMock('./notify-core.mjs', async load => ({ ...await load(), pollTelegramReplies: async () => state }));
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    try {
      const { run } = await import('./cli.mjs');
      await run(['node', 'total-recall', 'alerts', 'telegram-replies', '--json']);
      expect(process.exitCode).toBe(1);
      expect(JSON.parse(log.mock.calls.at(-1)[0])).toEqual(state);
    } finally {
      process.exitCode = previousExit;
      vi.doUnmock('./notify-core.mjs');
    }
  });

  it('defaults to all configured channels when channels is omitted', async () => {
    const { sendNotification } = await core();
    const multi = {
      os: {},
      telegram: { key_secret: 'NOTIFY_TEST_KEY', to: '12345' },
    };
    const r = await sendNotification({ title: 't', message: 'm', dry: true, config: multi });
    expect(r.map((x) => x.channel)).toEqual(['os', 'telegram']);
    expect(r.map((x) => x.status)).toEqual(['dry-run', 'dry-run']);
  });

  it('dry-run resolves config and sends nothing', async () => {
    const f = vi.spyOn(globalThis, 'fetch');
    const { sendNotification } = await core();
    const r = await sendNotification({ title: 't', message: 'm', channels: ['email', 'sms'], dry: true, config });
    expect(r.map((x) => x.status)).toEqual(['dry-run', 'dry-run']);
    expect(f).not.toHaveBeenCalled();
    expect(fs.existsSync(path.join(home, 'sent.jsonl'))).toBe(false);
  });

  it('sends via SMTP2GO with the key in a header and dedupes by event id', async () => {
    const f = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ data: { succeeded: 1, email_id: 'e1' } }), { status: 200 }));
    const { sendNotification } = await core();
    const opts = { title: 't', message: 'm', channels: ['email'], eventId: 'x:1', config };
    const a = await sendNotification(opts);
    const b = await sendNotification(opts);
    expect(a[0]).toMatchObject({ status: 'accepted', provider_id: 'e1' });
    expect(b[0].status).toBe('duplicate');
    expect(f).toHaveBeenCalledTimes(1);
    expect(f.mock.calls[0][1].headers['X-Smtp2go-Api-Key']).toBe('auth-fixture-key');
    expect(f.mock.calls[0][1].body).not.toContain('auth-fixture-key');
  });

  it('reports provider failure and keeps going on other channels', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response('nope', { status: 500 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ data: { id: 'm1' } }), { status: 200 }));
    const { sendNotification } = await core();
    const r = await sendNotification({ title: 't', message: 'm', channels: ['email', 'sms'], config });
    expect(r[0].status).toBe('failed');
    expect(r[1]).toMatchObject({ status: 'accepted', provider_id: 'm1' });
  });

  it('suppresses non-critical sends in quiet hours but not critical ones', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ data: { succeeded: 1, email_id: 'quiet-fixture' } }), { status: 200 }));
    const h = new Date().getHours();
    const quiet = `${h}-${(h + 1) % 24}`;
    const { sendNotification } = await core();
    const low = await sendNotification({ title: 't', message: 'm', channels: ['email'], quietHours: quiet, config });
    const crit = await sendNotification({ title: 't', message: 'm', channels: ['email'], quietHours: quiet, severity: 'critical', config });
    expect(low[0].status).toBe('suppressed');
    expect(crit[0].status).toBe('accepted');
  });

  it('sends through the Telegram Bot API with auth-resolved credentials', async () => {
    const f = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ ok: true, result: { message_id: 5368 } }), { status: 200 }));
    const { sendNotification } = await core();
    const telegram = { telegram: { key_secret: 'NOTIFY_TEST_KEY', to: '12345', silent: true } };
    const r = await sendNotification({ title: 't', message: 'm', channels: ['telegram'], severity: 'high', source: 'spec', config: telegram });
    expect(r[0]).toMatchObject({ status: 'accepted', provider_id: 5368 });
    expect(f.mock.calls[0][0]).toBe('https://api.telegram.org/botauth-fixture-key/sendMessage');
    const body = JSON.parse(f.mock.calls[0][1].body);
    expect(body).toMatchObject({ chat_id: '12345', disable_notification: true });
    expect(body.text).toContain('high · spec');
    expect(f.mock.calls[0][1].body).not.toContain('auth-fixture-key');
  });

  it('a Telegram dry run sends nothing and an unverifiable answer fails', async () => {
    const f = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ ok: true, result: {} }), { status: 200 }));
    const { sendNotification } = await core();
    const telegram = { telegram: { key_secret: 'NOTIFY_TEST_KEY', to: '12345' } };
    const dry = await sendNotification({ title: 't', message: 'm', channels: ['telegram'], dry: true, config: telegram });
    expect(dry[0].status).toBe('dry-run');
    expect(f).not.toHaveBeenCalled();
    const r = await sendNotification({ title: 't', message: 'm', channels: ['telegram'], config: telegram });
    expect(r[0].status).toBe('failed');
    expect(r[0].error).toBe('Telegram acceptance could not be verified');
  });

  it('unavailable channels send nothing and are not recorded', async () => {
    const f = vi.spyOn(globalThis, 'fetch');
    const { sendNotification } = await core();
    const r = await sendNotification({ title: 't', message: 'm', channels: ['expo'], eventId: 's:1', config });
    expect(r[0].status).toBe('failed');
    expect(f).not.toHaveBeenCalled();
    expect(fs.existsSync(path.join(home, 'sent.jsonl'))).toBe(false);
  });

  it('fails clearly on an unknown channel or missing sender', async () => {
    const { sendNotification } = await core();
    const r = await sendNotification({ title: 't', message: 'm', channels: ['pigeon', 'email'], config: { email: { to: 'a@b.c' } } });
    expect(r[0]).toMatchObject({ status: 'failed', error: 'Notification channel is unavailable' });
    expect(r[1].error).toMatch(/missing from/);
  });

  it('reserves a concurrent send and blocks replay after ambiguous acceptance', async () => {
    let finish;
    const pending = new Promise(resolve => { finish = resolve; });
    const f = vi.spyOn(globalThis, 'fetch').mockReturnValue(pending);
    const { sendNotification } = await core();
    const opts = { title: 't', message: 'm', channels: ['email'], eventId: 'concurrent:1', config };
    const first = sendNotification(opts);
    const second = await sendNotification(opts);
    expect(second[0].status).toBe('pending');
    finish(new Response('{}', { status: 200 }));
    expect((await first)[0]).toMatchObject({ status: 'failed', outcome: 'unknown' });
    expect((await sendNotification(opts))[0].status).toBe('pending');
    expect(f).toHaveBeenCalledTimes(1);
  });
});

describe('operator-alerts manifest', () => {
  it('declares the CLI it implements', async () => {
    const pluginJsonPath = fs.existsSync(path.join(process.cwd(), 'plugin.json'))
      ? path.join(process.cwd(), 'plugin.json')
      : path.join(process.cwd(), 'plugins/operator-alerts/plugin.json');
    const m = JSON.parse(fs.readFileSync(pluginJsonPath, 'utf8'));
    const cli = await import('./cli.mjs');
    expect(m.id).toBe('operator-alerts');
    expect(typeof cli.run).toBe('function');
    expect(m.cli.subcommands.map((s) => s.name)).toEqual([
      'send', 'test', 'config', 'log', 'responder', 'responder-reconcile', 'responder-owner', 'status', 'acknowledge', 'incidents', 'incident', 'review-incident',
      'push-key', 'push-subscribe', 'push-unsubscribe', 'telegram-replies', 'watch',
    ]);
    expect(m.cli.subcommands.filter(s => s.sensitive_output).map(s => s.name)).toEqual(['send', 'test', 'config', 'log', 'responder-owner']);
    expect(m.cli.subcommands.find((s) => s.name === 'status')).toMatchObject({ effect: 'read', output: 'json' });
    expect(m.cli.subcommands.find((s) => s.name === 'acknowledge')).toMatchObject({ effect: 'write', output: 'json' });
    expect(m.ui.home).toBe('home');
    expect(m.ui.elements).toEqual([
      expect.objectContaining({ id: 'home', kind: 'panel', module: 'ui/home.js' }),
      ...['push-key', 'push-subscribe', 'push-unsubscribe'].map(id => expect.objectContaining({ id, kind: 'panel', module: 'ui/push.js' })),
    ]);
  });
});

describe('redacted alert status', () => {
  it('keeps delivery receipts visible amid internal signals and persists idempotent review', async () => {
    const { acknowledgeReceipt, notificationStatus } = await core();
    const { PluginStateStore } = await import('./ssss-store.mjs');
    const ledger = new PluginStateStore(path.join(home, 'sent.jsonl'), 'operator-alerts');
    const at = '2026-11-08T10:00:00.000Z';
    ledger.write([
      { channel: 'email', status: 'failed', at, outcome: 'unknown', event_id: 'private-event', error: 'private-error' },
      { channel: 'os', status: 'accepted', at, provider_id: 'private-record' },
      ...Array.from({ length: 12 }, () => ({ channel: 'internal', status: 'suppressed', at })),
    ]);
    const original = fs.readFileSync(ledger.documentPath);
    expect((await notificationStatus({})).recentReceipts.every(row => row.channel === 'internal')).toBe(true);

    const watch = await notificationStatus({}, { watch: true });
    expect(watch.recentReceipts).toEqual([
      { channel: 'os', status: 'accepted', at, receipt: expect.stringMatching(/^[a-f0-9]{64}$/), acknowledgedAt: null },
      { channel: 'email', status: 'failed', at, outcome: 'unknown', receipt: expect.stringMatching(/^[a-f0-9]{64}$/), acknowledgedAt: null },
    ]);
    expect(JSON.stringify(watch)).not.toContain('private-');
    expect(() => acknowledgeReceipt('../sent.jsonl')).toThrow('Unknown alert receipt');
    expect(() => acknowledgeReceipt('0'.repeat(64))).toThrow('Unknown alert receipt');

    const receipt = watch.recentReceipts[1].receipt;
    const reviewed = acknowledgeReceipt(receipt);
    expect(reviewed).toEqual({ receipt, acknowledgedAt: expect.any(String) });
    expect(acknowledgeReceipt(receipt)).toEqual(reviewed);
    expect((await notificationStatus({}, { watch: true })).recentReceipts[1]).toEqual({
      ...watch.recentReceipts[1], acknowledgedAt: reviewed.acknowledgedAt,
    });
    expect(fs.readFileSync(ledger.documentPath)).toEqual(original);
  });

  it('reads only safe fields and uses the existing dry-run route checks on request', async () => {
    const transport = vi.spyOn(globalThis, 'fetch');
    const { readAuthSecret } = await import('./auth-client.mjs');
    vi.mocked(readAuthSecret).mockClear();
    const { setNotificationChannel } = await core();
    const { PluginStateStore } = await import('./ssss-store.mjs');
    const { run } = await import('./cli.mjs');
    setNotificationChannel('email', { ...config.email, to: 'secret:ALERT_DESTINATION' });
    setNotificationChannel('webhook', {});
    const ledger = new PluginStateStore(path.join(home, 'sent.jsonl'), 'operator-alerts');
    const at = '2026-11-08T10:00:00.000Z';
    ledger.write([
      { channel: 'email', status: 'accepted', at, provider_id: 'PRIVATE_RECEIPT', event_id: 'PRIVATE_EVENT' },
      { channel: 'sms', status: 'failed', at, error: 'PRIVATE_DIAGNOSTIC', outcome: 'unknown' },
      { channel: 'PRIVATE_ROUTE', status: 'accepted', at },
    ]);
    const original = fs.readFileSync(ledger.documentPath);
    const output = vi.spyOn(console, 'log').mockImplementation(() => {});
    const argv = ['node', 'runner', 'alerts', 'status', '--json'];

    await run(argv);
    const status = JSON.parse(output.mock.lastCall[0]);
    expect(status).toEqual({
      ok: true, authOwner: 'auth', configuredChannels: ['email', 'webhook'],
      recentReceipts: [{ channel: 'sms', status: 'failed', at, outcome: 'unknown' }, { channel: 'email', status: 'accepted', at }],
    });
    expect(readAuthSecret).not.toHaveBeenCalled();

    await run([...argv, '--check']);
    expect(JSON.parse(output.mock.lastCall[0])).toEqual({
      ...status, channelChecks: [{ channel: 'email', status: 'dry-run' }, { channel: 'webhook', status: 'failed' }],
    });
    expect(readAuthSecret).toHaveBeenCalledWith('ALERT_DESTINATION');
    expect(transport).not.toHaveBeenCalled();
    expect(fs.readFileSync(ledger.documentPath)).toEqual(original);
  });

  it('reports empty routes and keeps private configuration paths out of status errors', async () => {
    const { notificationStatus } = await core();
    const { run } = await import('./cli.mjs');
    expect(await notificationStatus({}, { check: true })).toEqual({
      ok: true, authOwner: 'auth', configuredChannels: [], recentReceipts: [], channelChecks: [],
    });
    const output = vi.spyOn(console, 'log').mockImplementation(() => {});
    const previous = process.exitCode;
    try {
      await run(['node', 'runner', 'alerts', 'status', '--config', '/private/settings.json', '--json']);
      expect(process.exitCode).toBe(1);
      expect(JSON.parse(output.mock.lastCall[0])).toEqual({ ok: false, error: 'Could not read alert status.' });
    } finally {
      process.exitCode = previous;
    }
  });
});

describe('clickable incident inbox', () => {
  it.runIf(process.platform === 'darwin')('retains an incident and reports a known sender rejection on a newer major', async () => {
    installFakeTerminalNotifier('4.0.0');
    process.env.NOTIFIER_FAIL = '3';
    const { sendNotification, listIncidents } = await core();
    const result = await sendNotification({ title: 'Permission fixture', message: 'Local only', source: 'fixture', eventId: 'permission:fixture',
      channels: ['os'], config: { os: {} }, respond: false });
    expect(result[0]).toMatchObject({ status: 'failed', error: expect.stringContaining('Notifications are not allowed') });
    expect(result[0]).not.toHaveProperty('outcome');
    expect(listIncidents({ state: 'unreviewed' }).incidents).toMatchObject([{ id: result[0].incident_id }]);
  });

  it.runIf(process.platform === 'darwin')('persists one private incident before delivery and keeps receipt review independent', async () => {
    process.env.TR_NOTIFY_HOME = path.join(home, 'private alert home');
    const log = installFakeTerminalNotifier();
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ data: { succeeded: 1, email_id: 'incident-email' } }), { status: 200 }));
    const { sendNotification, listIncidents, getIncident, readNotificationLedger, acknowledgeReceipt, notificationStatus } = await core();
    const opts = {
      title: 'Alert <urgent> & "quoted"', message: 'Exact <private> body & "quoted"', source: 'system-monitor', eventId: 'traffic:fixture',
      channels: ['os', 'email'], config: { os: {}, email: config.email }, respond: false,
    };
    const first = await sendNotification(opts);
    expect(first.map(row => row.status)).toEqual(['accepted', 'accepted']);
    const lines = fs.readFileSync(log, 'utf8').trim().split('\n');
    const open = lines.indexOf('-open');
    const group = lines.indexOf('-group');
    expect(lines[group + 1]).toMatch(/^operator-alert-[a-f0-9]{64}$/);
    const id = first[0].incident_id;
    expect(id).toMatch(/^[a-f0-9]{64}$/);
    expect(lines[open + 1]).toBe('vibebrain-remote://operator-alerts/incident/' + id);
    expect(fs.existsSync(path.join(process.env.TR_NOTIFY_HOME, 'incident-details'))).toBe(false);
    expect(first.every(row => row.incident_id === id)).toBe(true);
    expect(readNotificationLedger()).toHaveLength(2);
    expect(listIncidents({ state: 'unreviewed' }).incidents).toEqual([expect.objectContaining({ id, source: 'system-monitor' })]);
    expect(getIncident(id).incident).not.toHaveProperty('message');
    expect(JSON.stringify(getIncident(id))).not.toContain('Exact <private> body');
    const { run } = await import('./cli.mjs');
    const output = vi.spyOn(console, 'log').mockImplementation(() => {});
    await run(['node', 'runner', 'alerts', 'incidents', '--state', 'unreviewed', '--limit', '2', '--json']);
    expect(JSON.parse(output.mock.lastCall[0]).incidents).toMatchObject([{ id }]);
    await run(['node', 'runner', 'alerts', 'incident', '--id', id, '--json']);
    expect(JSON.parse(output.mock.lastCall[0]).incident).not.toHaveProperty('message');

    const duplicate = await sendNotification(opts);
    expect(duplicate.map(row => row.status)).toEqual(['duplicate', 'duplicate']);
    expect(fs.readFileSync(log, 'utf8')).toBe(lines.join('\n') + '\n');
    expect(listIncidents({ state: 'unreviewed' }).incidents).toHaveLength(1);

    const next = await sendNotification({ ...opts, source: 'other-system', channels: ['os'], incidentUrl: 'https://status.example.test/incidents/2' });
    expect(next[0].status).toBe('accepted');
    const nextLines = fs.readFileSync(log, 'utf8').trim().split('\n');
    const groups = nextLines.flatMap((value, index) => value === '-group' ? [nextLines[index + 1]] : []);
    expect(groups).toHaveLength(2);
    expect(groups[0]).not.toBe(groups[1]);
    expect(nextLines).toContain('vibebrain-remote://operator-alerts/incident/' + next[0].incident_id);
    expect(nextLines).not.toContain('https://status.example.test/incidents/2');
    expect(getIncident(next[0].incident_id).incident.sourceUrl).toBe('https://status.example.test/incidents/2');

    const watch = await notificationStatus({}, { watch: true });
    expect(watch.recentReceipts).toHaveLength(3);
    expect(watch.recentReceipts.every(row => !Object.hasOwn(row, 'incident_id'))).toBe(true);
    const receipt = watch.recentReceipts[0].receipt;
    const ack = acknowledgeReceipt(receipt);
    expect(acknowledgeReceipt(receipt)).toEqual(ack);
    await run(['node', 'runner', 'alerts', 'review-incident', '--id', id, '--json']);
    const reviewed = JSON.parse(output.mock.lastCall[0]);
    expect(reviewed.incident.reviewedAt).toEqual(expect.any(String));
    await run(['node', 'runner', 'alerts', 'review-incident', '--id', id, '--json']);
    expect(JSON.parse(output.mock.lastCall[0])).toEqual(reviewed);
    expect(listIncidents({ state: 'unreviewed' }).incidents).toHaveLength(1);
    expect(listIncidents({ state: 'archived' }).incidents).toHaveLength(1);

    vi.resetModules();
    const restarted = await import('./notify-core.mjs');
    expect(restarted.listIncidents({ state: 'archived' }).incidents[0].id).toBe(id);
    expect((await restarted.notificationStatus({}, { watch: true })).recentReceipts[0].acknowledgedAt).toBe(ack.acknowledgedAt);
  });

  it('rejects non-HTTPS or credentialed producer URLs before creating or delivering an incident', async () => {
    const fetcher = vi.spyOn(globalThis, 'fetch');
    const { sendNotification, listIncidents } = await core();
    const options = { title: 'bad link', message: 'private', channels: ['email'], config, respond: false };
    await expect(sendNotification({ ...options, incidentUrl: 'http://example.test/case' })).rejects.toThrow(/absolute HTTPS/);
    await expect(sendNotification({ ...options, incidentUrl: 'https:example.test/case' })).rejects.toThrow(/absolute HTTPS/);
    await expect(sendNotification({ ...options, incidentUrl: 'https:///example.test/case' })).rejects.toThrow(/absolute HTTPS/);
    await expect(sendNotification({ ...options, incidentUrl: 'https://user:password@example.test/case' })).rejects.toThrow(/absolute HTTPS/);
    expect(fetcher).not.toHaveBeenCalled();
    expect(listIncidents().incidents).toHaveLength(0);
  });

  it('pages unreviewed and archived incidents independently of the newest 12 delivery receipts', async () => {
    const { PluginStateStore } = await import('./ssss-store.mjs');
    const { getIncident, listIncidents, notificationStatus, reviewIncident } = await core();
    for (let index = 0; index < 13; index++) {
      const id = index.toString(16).padStart(64, '0');
      const store = new PluginStateStore(path.join(home, 'incidents', `${id}.json`), 'operator-alerts');
      await store.writeInProcess({ id, title: `Incident ${index}`, message: `Private ${index}`, source: 'fixture', severity: 'info',
        createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, index)).toISOString(), reviewedAt: index % 3 === 0 ? '2026-01-02T00:00:00.000Z' : null });
    }
    const ledger = new PluginStateStore(path.join(home, 'sent.jsonl'), 'operator-alerts');
    await ledger.writeInProcess(Array.from({ length: 15 }, (_, index) => ({ channel: 'email', status: 'accepted', at: new Date(Date.UTC(2026, 0, 1, 0, 0, index)).toISOString() })));

    const unreviewedFirst = listIncidents({ state: 'unreviewed', limit: 2 });
    const unreviewedSecond = listIncidents({ state: 'unreviewed', cursor: unreviewedFirst.nextCursor, limit: 2 });
    expect(unreviewedFirst.incidents).toHaveLength(2);
    expect(unreviewedFirst.nextCursor).toBeTruthy();
    expect(unreviewedSecond.incidents).toHaveLength(2);
    expect(unreviewedFirst.incidents.map(row => row.id)).not.toEqual(expect.arrayContaining(unreviewedSecond.incidents.map(row => row.id)));
    expect(unreviewedSecond.incidents.every(row => !Object.hasOwn(row, 'message'))).toBe(true);
    const archived = listIncidents({ state: 'archived', limit: 2 });
    expect(archived.incidents).toHaveLength(2);
    expect(archived.nextCursor).toBeTruthy();
    expect(listIncidents({ state: 'archived', cursor: archived.nextCursor, limit: 2 }).incidents).toHaveLength(2);
    expect(archived.incidents.every(row => row.reviewedAt)).toBe(true);
    const oldest = '0'.repeat(64);
    expect(archived.incidents.some(row => row.id === oldest)).toBe(false);
    expect(getIncident(oldest).incident).toMatchObject({ id: oldest, title: 'Incident 0', reviewedAt: expect.any(String) });
    expect(() => getIncident('f'.repeat(64))).toThrow('Unknown incident.');
    expect(() => getIncident('../incident')).toThrow('Unknown incident.');
    expect((await notificationStatus({}, { watch: true })).recentReceipts).toHaveLength(12);
    expect(listIncidents({ state: 'unreviewed', limit: 100 }).incidents).toHaveLength(8);
    expect(listIncidents({ state: 'archived', limit: 100 }).incidents).toHaveLength(5);

    const id = unreviewedFirst.incidents[0].id;
    const [firstReview, secondReview] = await Promise.all([reviewIncident(id), reviewIncident(id)]);
    expect(firstReview).toEqual(secondReview);
    expect(firstReview.incident.reviewedAt).toEqual(expect.any(String));
    expect(listIncidents({ state: 'archived', limit: 100 }).incidents.filter(incident => incident.id === id)).toEqual([firstReview.incident]);
  });

  it('keeps browser project incidents separate from the Mac notification inbox', async () => {
    const { PluginStateStore } = await import('./ssss-store.mjs');
    const { getIncident, listIncidents, reviewIncident } = await core();
    const id = 'a'.repeat(64);
    const record = { id, title: 'Global alert', createdAt: new Date().toISOString(), reviewedAt: null };
    const global = new PluginStateStore(path.join(home, 'incidents', id + '.json'), 'operator-alerts');
    await global.writeInProcess(record);

    const project = path.join(home, 'project-brain');
    fs.mkdirSync(path.join(project, 'config'), { recursive: true });
    fs.writeFileSync(path.join(project, 'config', 'brain.json'), '{}');
    const state = path.join(project, 'plugin-state', 'operator-alerts');
    vi.stubEnv('TR_PLUGIN_STATE_DIR', state);
    expect(getIncident(id).incident.title).toBe('Global alert');
    vi.stubEnv('TR_SECRETS_BRAIN', path.join(home, 'global-brain'));
    try {
      expect(listIncidents().incidents).toEqual([]);
      expect(() => getIncident(id)).toThrow('Unknown incident.');
      await expect(reviewIncident(id)).rejects.toThrow('Unknown incident.');
      expect(global.read(null).reviewedAt).toBeNull();
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

it('native settings persist and authored invalid configuration fails explicitly', async () => {
  const { loadConfig, setNotificationChannel } = await core();
  setNotificationChannel('email', config.email);
  expect(loadConfig(home)).toMatchObject({ email: config.email });
  expect(fs.existsSync(path.join(home, 'config.json'))).toBe(false);
  fs.mkdirSync(path.join(home, '.agent'), { recursive: true });
  fs.writeFileSync(path.join(home, '.agent/notify.json'), 'invalid-json');
  expect(() => loadConfig(home)).toThrow(/unreadable/);
});

it('uses native append-only ledger/history and refuses persistence failure before sending', async () => {
  const { sendNotification, readNotificationLedger } = await core();
  const f = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ data: { succeeded: 1, email_id: 'ledger-fixture' } }), { status: 200 }));
  await sendNotification({ title: 'title', message: 'message', channels: ['email'], config });
  expect(readNotificationLedger()[0].status).toBe('accepted');
  expect(fs.existsSync(path.join(home, 'sent.jsonl'))).toBe(false);
  expect(fs.existsSync(path.join(home, '.ssss/operator-alerts'))).toBe(true);
  fs.writeFileSync(path.join(home, 'notification-history.jsonl'), 'legacy');
  // An imported canonical history is authoritative; this fixture instead corrupts its document to verify fail-closed sending.
  const { PluginStateStore } = await import('./ssss-store.mjs');
  const store = new PluginStateStore(path.join(home, 'notification-history.jsonl'), 'operator-alerts');
  fs.writeFileSync(store.documentPath, 'corrupt');
  await expect(sendNotification({ title: 'title', message: 'message', channels: ['email'], config })).rejects.toThrow();
  expect(f).toHaveBeenCalledTimes(1);
});

