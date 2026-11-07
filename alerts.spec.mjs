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
    expect(m.cli.subcommands.map((s) => s.name)).toEqual(['send', 'test', 'config', 'log']);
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

