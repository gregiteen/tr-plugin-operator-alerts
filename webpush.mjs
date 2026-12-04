import { createECDH } from 'node:crypto';
import { encrypt, getVapidHeaders } from 'web-push';
import { pushAuthority } from './push-auth.mjs';
import { approvedEndpoint, decodePushKey, pushSettings, pushSubscriptionStore, PushRequestError } from './push-subscriptions.mjs';

export const VAPID_SECRET = {
  publicKey: 'OPERATOR_ALERTS_PUSH_PUBLIC_KEY',
  privateKey: 'OPERATOR_ALERTS_PUSH_PRIVATE_KEY',
  subject: 'OPERATOR_ALERTS_PUSH_CONTACT',
};

export async function loadPushKeys(readSecret) {
  try {
    const [publicKey, privateKey, subject] = await Promise.all(Object.values(VAPID_SECRET).map(readSecret));
    const curve = createECDH('prime256v1');
    curve.setPrivateKey(decodePushKey(privateKey, 32));
    if (!curve.getPublicKey().equals(decodePushKey(publicKey, 65))) throw new Error('Key pair mismatch');
    const contact = new URL(subject);
    if (!['mailto:', 'https:'].includes(contact.protocol) || !subject.slice(contact.protocol.length) ||
        contact.username || contact.password) throw new Error('Invalid contact');
    return { publicKey, privateKey, subject };
  } catch {
    throw new PushRequestError(503, 'Web Push credentials are missing or invalid.');
  }
}

export async function sendWebPush({ title, message }, config, ctx, {
  store = pushSubscriptionStore(), authority = pushAuthority, fetchPush = fetch,
} = {}) {
  const { origins, navigate } = pushSettings(config);
  const rows = store.list();
  if (!rows.length) throw new Error('No devices are subscribed to Web Push.');
  let auth;
  let activeDevices;
  try {
    auth = await authority();
    activeDevices = await auth.activeDevices();
  } catch {
    throw new Error('Web Push device authorization is unavailable.');
  }
  const vapidDetails = await loadPushKeys(auth.readSecret);
  const payload = JSON.stringify({ web_push: 8030, notification: { title, body: message, navigate } });
  if (Buffer.byteLength(payload) > 3993) throw new Error('The Web Push notification is too large.');
  const encoding = 'aes128gcm';

  function prepare(row) {
    if (row.expirationTime !== null && row.expirationTime <= Date.now()) return 'gone';
    if (!activeDevices.has(row.device_id) || row.applicationKey !== vapidDetails.publicKey) return 'failed';
    try {
      const endpoint = approvedEndpoint(row.endpoint, origins);
      const { cipherText } = encrypt(row.keys.p256dh, row.keys.auth, payload, encoding);
      const { publicKey, privateKey, subject } = vapidDetails;
      const headers = getVapidHeaders(new URL(endpoint).origin, subject, publicKey, privateKey, encoding);
      return { endpoint, headers, cipherText };
    } catch { return 'failed'; }
  }

  if (ctx.dry) {
    const routes = rows.map(prepare);
    if (!routes.some(route => typeof route === 'object') || routes.includes('failed')) {
      throw new Error('One or more Web Push device routes are unavailable.');
    }
    return { dry: true };
  }

  async function deliver(row) {
    const route = prepare(row);
    if (typeof route === 'string') return route;
    const { endpoint, headers, cipherText } = route;
    try {
      ctx.attempted = true;
      const response = await fetchPush(endpoint, {
        method: 'POST',
        headers: { ...headers, TTL: '300', 'Content-Encoding': encoding, 'Content-Type': 'application/octet-stream' },
        body: cipherText,
        redirect: 'error', signal: AbortSignal.timeout(10_000),
      });
      // The service response body is never exposed in receipts.
      await response.body?.cancel().catch(() => {});
      if (response.status === 404 || response.status === 410) return 'gone';
      if (response.status === 201) {
        const location = response.headers.get('location');
        if (!location || /[\s\\]/.test(location)) return 'unknown';
        const resource = new URL(location, endpoint);
        return resource.protocol === 'https:' && !resource.username && !resource.password && !resource.hash
          ? 'accepted' : 'unknown';
      }
      return response.status >= 400 && response.status < 500 && ![408, 409].includes(response.status) ? 'rejected' : 'unknown';
    } catch {
      return 'unknown';
    }
  }

  const gone = [];
  let accepted = 0;
  let failed = 0;
  let uncertain = 0;
  let rejected = 0;
  for (let i = 0; i < rows.length; i += 8) {
    const batch = rows.slice(i, i + 8);
    const outcomes = await Promise.all(batch.map(deliver));
    for (const [index, status] of outcomes.entries()) {
      if (status === 'accepted') accepted++;
      else if (status === 'gone') gone.push(batch[index]);
      else {
        failed++;
        if (status === 'unknown') uncertain++;
        if (status === 'rejected') rejected++;
      }
    }
  }
  const counts = { accepted: accepted > 0, accepted_count: accepted, failed };
  const outcome = uncertain ? 'unknown' : accepted ? 'partial' : rejected || ctx.attempted ? 'rejected' : undefined;
  const failure = {
    status: 'failed', ...(outcome ? { outcome } : {}),
    error: accepted ? 'Some Web Push submissions failed or could not be verified.' : 'No Web Push submission was confirmed.',
  };
  try {
    const removed = await store.removeGone(gone);
    if (!accepted || failed) {
      return { ...counts, removed, ...failure };
    }
    return { ...counts, removed };
  } catch {
    return { ...counts, ...(!accepted || failed ? failure : {}),
      persistence: 'unverified', error: 'Could not remove expired Web Push subscriptions.' };
  }
}
