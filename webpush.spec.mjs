import { createECDH, createPublicKey, randomBytes, verify } from 'node:crypto';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import express from 'express';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseDocument } from '@gregiteen/ssss-cli/frontmatter';
import { runPushCommand } from './push-cli.mjs';
import { mountPushRoutes, PUSH_PATH } from './push-http.mjs';
import { pushSettings, pushSubscriptionStore } from './push-subscriptions.mjs';
import { PluginStateStore } from './ssss-store.mjs';
import { loadPushKeys, sendWebPush, VAPID_SECRET } from './webpush.mjs';

const require = createRequire(import.meta.url);
const ece = createRequire(require.resolve('web-push'))('http_ece');
const gatewayOrigin = 'https://push.example.test';
const config = { endpoint_origins: [gatewayOrigin], navigate: 'https://remote.example.test/alerts' };
const { origins } = pushSettings(config);
const vapid = createECDH('prime256v1');
vapid.generateKeys();
// OpenSSL can trim leading zero bytes when exporting the private scalar.
const scalar = Buffer.alloc(32);
vapid.getPrivateKey().copy(scalar, scalar.length - vapid.getPrivateKey().length);
const keys = {
  publicKey: vapid.getPublicKey().toString('base64url'),
  privateKey: scalar.toString('base64url'),
  subject: 'mailto:alerts@example.test',
};
const readSecret = vi.fn(name => keys[Object.keys(VAPID_SECRET).find(key => VAPID_SECRET[key] === name)]);
const authority = () => ({ readSecret, activeDevices: () => new Set(['first-device']) });

function browser(name) {
  const privateKey = createECDH('prime256v1');
  privateKey.generateKeys();
  const authSecret = randomBytes(16);
  return {
    privateKey, authSecret,
    subscription: {
      endpoint: `${gatewayOrigin}/${name}`,
      expirationTime: null,
      keys: { p256dh: privateKey.getPublicKey().toString('base64url'), auth: authSecret.toString('base64url') },
    },
  };
}

let home;
let store;
let server;

beforeEach(() => {
  home = mkdtempSync(path.join(os.tmpdir(), 'operator-webpush-'));
  store = pushSubscriptionStore(home);
  readSecret.mockClear();
});

afterEach(async () => {
  if (server) {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    server = null;
  }
  rmSync(home, { force: true, recursive: true });
});

async function serve({ withKeys = true } = {}) {
  const app = express();
  app.use(express.json());
  const device = {
    first: { type: 'pat', device_id: 'first-device', scopes: ['plugins:run'] },
    second: { type: 'pat', device_id: 'second-device', scopes: ['plugins:run'] },
    unpaired: { type: 'pat', key_id: 'key-with-no-device', scopes: ['plugins:run'] },
    readonly: { type: 'pat', device_id: 'third-device', scopes: ['files:read'] },
  };
  app.use(mountPushRoutes(express.Router(), {
    keys: withKeys ? keys : null, config: () => config, store,
    requireAuth(req, res, next) {
      req.auth = device[req.headers.authorization?.slice(7)];
      return req.auth ? next() : res.sendStatus(401);
    },
    requireScope(scope) {
      return (req, res, next) => req.auth.scopes.includes(scope) ? next() : res.sendStatus(403);
    },
  }));
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = `http://127.0.0.1:${server.address().port}`;
  return {
    origin,
    request(url, method, token, body) {
      return fetch(`${origin}${PUSH_PATH}/${url}`, {
        method,
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      });
    },
  };
}

describe('device-bound Web Push HTTP and CLI', () => {
  it('reads the public key, writes an SSSS document and removes it through the CLI routes', async () => {
    const { origin } = await serve();
    const auth = vi.fn(() => 'first');
    const argv = ['--server', origin, '--credential', 'DEVICE_KEY', '--json'];
    const dependencies = { readSecret: auth };
    expect(await runPushCommand('push-key', argv, dependencies)).toEqual({
      ok: true, public_key: keys.publicKey, device_id: 'first-device',
    });
    const { subscription } = browser('enroll');
    const added = await runPushCommand('push-subscribe', argv, {
      ...dependencies, input: Readable.from([JSON.stringify(subscription)]),
    });
    expect(added).toEqual({ ok: true, id: expect.stringMatching(/^[a-f0-9]{64}$/), device_id: 'first-device' });
    const document = new PluginStateStore(path.join(home, 'web-push-subscriptions.json'), 'operator-alerts');
    expect(parseDocument(readFileSync(document.documentPath, 'utf8')).data.type).toBe('plugin-store:state');
    expect(document.read([])).toEqual([expect.objectContaining({ id: added.id, device_id: 'first-device', ...subscription })]);
    expect(await runPushCommand('push-unsubscribe', [...argv, '--id', added.id], dependencies)).toEqual({ ...added, removed: true });
    expect(document.read([])).toEqual([]);
    expect(auth.mock.calls).toEqual([['DEVICE_KEY'], ['DEVICE_KEY'], ['DEVICE_KEY']]);
  });

  it('refuses missing credentials, unpaired keys and missing scopes on all three routes', async () => {
    const { request } = await serve();
    const { subscription } = browser('refused');
    const { id } = await store.register('first-device', subscription, origins, keys.publicKey);
    for (const [route, method, body] of [
      ['key', 'GET'], ['subscriptions', 'POST', subscription], [`subscriptions/${id}`, 'DELETE'],
    ]) {
      expect((await request(route, method)).status).toBe(401);
      expect((await request(route, method, 'unpaired', body)).status).toBe(403);
      expect((await request(route, method, 'readonly', body)).status).toBe(403);
    }
    expect(store.list()).toHaveLength(1);
  });

  it('refuses identity spoofing, malformed subscription keys, unsafe destinations and cross-device operations', async () => {
    const { request } = await serve();
    const { subscription } = browser('owner');
    const add = body => request('subscriptions', 'POST', 'first', body);
    expect((await add({ ...subscription, device_id: 'second-device' })).status).toBe(400);
    expect((await request('key?device_id=second-device', 'GET', 'first')).status).toBe(400);
    expect((await add({ ...subscription, keys: { ...subscription.keys, p256dh: Buffer.alloc(65).toString('base64url') } })).status).toBe(400);
    expect((await add({ ...subscription, expirationTime: Date.now() - 1 })).status).toBe(400);
    for (const endpoint of ['http://push.example.test/private', 'https://localhost/status', 'https://push.example.test@other.example.test/path',
      'https://push.example.test.evil.example.test/path', 'https://name:password@push.example.test/path', 'https://push.example.test:8443/path']) {
      expect((await add({ ...subscription, endpoint })).status).toBe(400);
    }
    const result = await add(subscription);
    expect(result.status).toBe(201);
    expect(result.headers.get('cache-control')).toBe('no-store');
    const added = await result.json();
    expect((await request('subscriptions', 'POST', 'second', subscription)).status).toBe(409);
    expect((await request(`subscriptions/${added.id}`, 'DELETE', 'second')).status).toBe(404);
    expect((await request('subscriptions/invalid', 'DELETE', 'first')).status).toBe(404);
    expect(store.list()).toEqual([expect.objectContaining({ id: added.id, device_id: 'first-device' })]);
  });

  it('refuses enrollment when keys are unavailable and allows the owner to remove an existing subscription', async () => {
    const { request } = await serve({ withKeys: false });
    const { subscription } = browser('existing');
    const { id } = await store.register('first-device', subscription, origins, keys.publicKey);
    expect((await request('key', 'GET', 'first')).status).toBe(503);
    expect((await request('subscriptions', 'POST', 'first', subscription)).status).toBe(503);
    expect((await request(`subscriptions/${id}`, 'DELETE', 'first')).status).toBe(200);
    expect(store.list()).toEqual([]);
  });

  it('refuses CLI plaintext remote servers, identity overrides and invalid IDs before reading a credential', async () => {
    const auth = vi.fn();
    const dependencies = { readSecret: auth };
    const argv = ['--server', 'https://remote.example.test', '--credential', 'DEVICE_KEY'];
    await expect(runPushCommand('push-key', ['--server', 'http://remote.example.test', '--credential', 'DEVICE_KEY'], dependencies)).rejects.toThrow('HTTPS');
    await expect(runPushCommand('push-key', [...argv, '--device-id', 'first-device'], dependencies)).rejects.toThrow('Invalid Web Push arguments');
    await expect(runPushCommand('push-unsubscribe', [...argv, '--id', '../other'], dependencies)).rejects.toThrow('subscription ID');
    expect(auth).not.toHaveBeenCalled();
  });
});

describe('Web Push gateway', () => {
  const alert = { title: 'Build ready', message: 'Open the report.' };

  async function enroll(name) {
    const client = browser(name);
    await store.register('first-device', client.subscription, origins, keys.publicKey);
    return client;
  }

  it('submits RFC-encrypted declarative notification data and a verified origin-bound authorization', async () => {
    const { privateKey, authSecret, subscription } = await enroll('active');
    const fetchPush = vi.fn(async (url, options) => {
      expect(url).toBe(subscription.endpoint);
      expect(options.method).toBe('POST');
      expect(options.redirect).toBe('error');
      expect(Number(options.headers.TTL)).toBeGreaterThan(0);
      expect(options.headers['Content-Encoding']).toBe('aes128gcm');
      const signed = options.headers.Authorization.match(/^vapid t=([^,]+),\s*k=(.+)$/);
      expect(signed[2]).toBe(keys.publicKey);
      const [header, claims, signature] = signed[1].split('.');
      const point = vapid.getPublicKey();
      const key = createPublicKey({ format: 'jwk', key: {
        kty: 'EC', crv: 'P-256', x: point.subarray(1, 33).toString('base64url'), y: point.subarray(33).toString('base64url'),
      } });
      expect(verify('sha256', Buffer.from(`${header}.${claims}`), { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(signature, 'base64url'))).toBe(true);
      expect(JSON.parse(Buffer.from(claims, 'base64url'))).toMatchObject({ aud: gatewayOrigin, sub: keys.subject });
      expect(JSON.parse(ece.decrypt(options.body, { version: 'aes128gcm', privateKey, authSecret }))).toEqual({
        web_push: 8030, notification: { title: alert.title, body: alert.message, navigate: config.navigate },
      });
      return new Response(null, { status: 201, headers: { Location: '/message/private-receipt' } });
    });
    const receipt = await sendWebPush(alert, config, {}, { store, authority, fetchPush });
    expect(receipt).toMatchObject({ accepted: true, accepted_count: 1 });
    expect(JSON.stringify(receipt)).not.toContain('private-receipt');
    expect(readSecret.mock.calls.map(([name]) => name)).toEqual(Object.values(VAPID_SECRET));
  });

  it('removes 404 and 410 subscriptions, preserves other failures and excludes service details from results', async () => {
    for (const name of ['404', '410', '429', '201']) await enroll(name);
    const fetchPush = vi.fn(async url => {
      const status = Number(new URL(url).pathname.slice(1));
      const headers = status === 201 ? { Location: `${gatewayOrigin}/message/private-receipt` } : {};
      return new Response('private service response', { status, headers });
    });
    const receipt = await sendWebPush(alert, config, {}, { store, authority, fetchPush });
    expect(receipt).toEqual({ status: 'failed', accepted: true, accepted_count: 1, failed: 1, removed: 2,
      outcome: 'partial', error: 'Some Web Push submissions failed or could not be verified.' });
    expect(store.list().map(row => row.endpoint)).toEqual([`${gatewayOrigin}/429`, `${gatewayOrigin}/201`]);
  });

  it('retains a re-enrolled subscription when the old request returns gone', async () => {
    const { subscription } = await enroll('renewed');
    const previous = store.list()[0];
    const fetchPush = vi.fn(async () => {
      await store.register(previous.device_id, subscription, origins, keys.publicKey);
      return new Response(null, { status: 410 });
    });
    expect(await sendWebPush(alert, config, {}, { store, authority, fetchPush })).toMatchObject({ accepted: false, removed: 0 });
    expect(store.list()).toEqual([expect.objectContaining({ id: previous.id, revision: expect.not.stringMatching(previous.revision) })]);
  });

  it('keeps dry runs offline and refuses missing Auth credentials, changed origins and oversized alerts', async () => {
    await enroll('active');
    const fetchPush = vi.fn();
    expect(await sendWebPush(alert, config, { dry: true }, { store, authority, fetchPush })).toEqual({ dry: true });
    expect(readSecret.mock.calls.map(([name]) => name)).toEqual(Object.values(VAPID_SECRET));
    const emptyAuth = () => ({ ...authority(), readSecret: () => '' });
    await expect(sendWebPush(alert, config, { dry: true }, { store, authority: emptyAuth, fetchPush })).rejects.toThrow('credentials are missing or invalid');
    await expect(sendWebPush(alert, config, {}, { store, authority: emptyAuth, fetchPush })).rejects.toThrow('credentials are missing or invalid');
    await expect(loadPushKeys(name => name === VAPID_SECRET.privateKey ? randomBytes(32).toString('base64url') : readSecret(name))).rejects.toThrow('credentials are missing or invalid');
    await expect(sendWebPush({ ...alert, message: 'á'.repeat(3000) }, config, {}, { store, authority, fetchPush })).rejects.toThrow('too large');
    expect(await sendWebPush(alert, { ...config, endpoint_origins: ['https://different.example.test'] }, {}, { store, authority, fetchPush })).toMatchObject({ accepted: false, failed: 1 });
    expect(fetchPush).not.toHaveBeenCalled();
    expect(store.list()).toHaveLength(1);
  });

  it('does not count an undocumented HTTP 200 as Web Push acceptance', async () => {
    await enroll('active');
    const fetchPush = vi.fn(async () => new Response('unexpected acknowledgement'));
    expect(await sendWebPush(alert, config, {}, { store, authority, fetchPush })).toMatchObject({
      status: 'failed', outcome: 'unknown', accepted: false, accepted_count: 0,
    });
    expect(fetchPush).toHaveBeenCalledOnce();
  });

  it.each([undefined, 'http://example.test/message', 'https://user:pass@example.test/message', 'https://[invalid'])
    ('keeps a 201 with an unusable message location uncertain (%s)', async location => {
      await enroll('active');
      const headers = location === undefined ? {} : { Location: location };
      const fetchPush = vi.fn(async () => new Response(null, { status: 201, headers }));
      expect(await sendWebPush(alert, config, {}, { store, authority, fetchPush })).toMatchObject({
        status: 'failed', outcome: 'unknown', accepted: false, accepted_count: 0,
      });
      expect(fetchPush).toHaveBeenCalledOnce();
    });

  it('refuses delivery after the paired device loses authorization', async () => {
    await enroll('revoked-device');
    const fetchPush = vi.fn();
    const revokedAuth = () => ({ ...authority(), activeDevices: () => new Set() });
    expect(await sendWebPush(alert, config, {}, { store, authority: revokedAuth, fetchPush })).toMatchObject({ accepted: false, failed: 1 });
    expect(fetchPush).not.toHaveBeenCalled();
  });
});
