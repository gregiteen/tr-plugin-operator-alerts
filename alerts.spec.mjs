import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

vi.mock('./auth-client.mjs', () => ({ readAuthSecret: vi.fn(() => 'auth-fixture-key') }));
let home;
beforeEach(() => {
  home = fs.mkdtempSync(path.join(os.tmpdir(), 'notify-'));
  process.env.TR_NOTIFY_HOME = home;
  process.env.NOTIFY_TEST_KEY = 'ignored-ambient';
  vi.resetModules();
});
afterEach(() => {
  delete process.env.TR_NOTIFY_HOME;
  delete process.env.NOTIFY_TEST_KEY;
  vi.restoreAllMocks();
  fs.rmSync(home, { recursive: true, force: true });
});

const config = {
  email: { key_secret: 'NOTIFY_TEST_KEY', to: 'op@example.com', from: 'alerts@example.com' },
  sms: { key_secret: 'NOTIFY_TEST_KEY', to: '+15550001111', from: '+15550002222' },
  slack: {},
};

async function core() { return import('./notify-core.mjs'); }

describe('operator-alerts core', () => {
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
      eventId: 'review-fixture', decision: 'May the held work continue?', config });
    expect(results[0]).toMatchObject({ status: 'accepted', provider_id: 123 });
    expect(results.response).toBeUndefined();
    expect(JSON.parse(fetcher.mock.calls[0][1].body)).toMatchObject({ reply_markup: { force_reply: true } });
    const respond = vi.fn(async () => handoff);
    expect(await pollTelegramReplies({ config, respond })).toMatchObject({ ...outcome, received: 1 });
    expect(respond).toHaveBeenCalledWith(expect.objectContaining({ eventId: 'review-fixture', source: 'ai-models',
      operatorReply: { updateId: 4, text: 'Retry only the current work.' } }));
    expect(await pollTelegramReplies({ config, respond })).toMatchObject({ status: 'idle', received: 0 });
    expect(respond).toHaveBeenCalledTimes(1);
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
      'send', 'test', 'config', 'log', 'responder', 'status', 'acknowledge', 'push-key', 'push-subscribe', 'push-unsubscribe', 'telegram-replies',
    ]);
    expect(m.cli.subcommands.filter(s => s.sensitive_output).map(s => s.name)).toEqual(['send', 'test', 'config', 'log']);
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

