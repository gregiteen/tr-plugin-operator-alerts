/**
 * notify-core: send an alert to the operator over one or more channels.
 *
 * Generic: no recipients, senders or key names are hardcoded. Everything comes
 * from flags, a notify.json config, or the Total Recall secret store.
 * See README.md.
 */
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { readAuthSecret, readHostedAuthSecret, isAuthReference } from './auth-client.mjs';
import { PluginStateStore, listPluginStates, globalPluginsDir } from './ssss-store.mjs';
import { dispatchJournal } from './dispatch-journal.mjs';
import { pushSettings } from './push-subscriptions.mjs';

const run = promisify(execFile);
const HOME_DIR = process.env.TR_NOTIFY_HOME || path.join(os.homedir(), '.total-recall', 'notifications');
const LEDGER = path.join(HOME_DIR, 'sent.jsonl');
const ledger = new PluginStateStore(LEDGER, 'operator-alerts');
const settings = new PluginStateStore(path.join(HOME_DIR, 'config.json'), 'operator-alerts');
const history = new PluginStateStore(path.join(HOME_DIR, 'notification-history.jsonl'), 'operator-alerts');
const journal = dispatchJournal(HOME_DIR, ledger, readNotificationLedger);
const DECISION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const privateTelegramId = value => /^[1-9][0-9]{0,15}$/.test(String(value));
const ownerId = value => typeof value === 'string' && /^[a-z][a-z0-9-]{0,63}$/.test(value) ? value : null;
const incidentIdPattern = /^[a-f0-9]{64}$/;
const incidentDirectory = path.join(HOME_DIR, 'incidents');
const incidentStore = (id, directory = incidentDirectory) =>
  new PluginStateStore(path.join(directory, id + '.json'), 'operator-alerts');
const decisionStore = chat => new PluginStateStore(path.join(HOME_DIR, `telegram-decisions-${crypto.createHash('sha256').update(chat).digest('hex')}.json`), 'operator-alerts');
const emptyDecisions = () => ({ offset: 0, messages: {}, pending: {} });

async function updateDecisions(chat, change) {
  for (let attempt = 0; attempt < 8; attempt++) {
    const store = decisionStore(chat);
    const state = store.read(emptyDecisions());
    const result = change(state);
    try { await store.writeInProcess(state); return result; }
    catch (error) { if (!error.message.includes('version conflict') || attempt === 7) throw error; }
  }
}
export function readNotificationLedger() { const rows = ledger.read([]); if (!Array.isArray(rows)) throw new Error('Invalid notification ledger'); return rows; }

function producerUrl(value) {
  if (value == null || value === '') return null;
  if (typeof value !== 'string' || value.length > 4096 || !/^https:\/\/[^/\\?#\s]/i.test(value)) {
    throw new Error('Incident URL must be an absolute HTTPS URL without credentials');
  }
  let url;
  try { url = new URL(value); } catch { throw new Error('Incident URL must be an absolute HTTPS URL without credentials'); }
  if (url.protocol !== 'https:' || !url.hostname || url.username || url.password) {
    throw new Error('Incident URL must be an absolute HTTPS URL without credentials');
  }
  return url.href;
}

function macIncidentUrl(id) {
  if (typeof id !== 'string' || !incidentIdPattern.test(id)) {
    throw new Error('Clickable incident destination is unavailable');
  }
  return 'vibebrain-remote://operator-alerts/incident/' + id;
}

function readableIncidentDirectory() {
  // The HTTP runner supplies both the Auth brain and the selected state scope.
  const { TR_SECRETS_BRAIN, TR_PLUGIN_STATE_DIR } = process.env;
  if (!TR_SECRETS_BRAIN || !TR_PLUGIN_STATE_DIR) return incidentDirectory;
  const selectedBrain = path.resolve(TR_PLUGIN_STATE_DIR, '../..');
  const globalBrain = path.dirname(globalPluginsDir());
  // The unqualified daemon route builds a state path from its serving cwd.
  // Registered project selections always have a brain identity at that path.
  return selectedBrain === globalBrain || !fs.existsSync(path.join(selectedBrain, 'config', 'brain.json'))
    ? incidentDirectory
    : path.join(TR_PLUGIN_STATE_DIR, 'incidents');
}

function incidentIdentity(source, eventId) {
  return eventId
    ? crypto.createHash('sha256').update(JSON.stringify([source || 'operator-alerts', eventId])).digest('hex')
    : crypto.randomBytes(32).toString('hex');
}

async function persistIncident(candidate) {
  const store = incidentStore(candidate.id);
  const existing = store.read(null);
  if (existing) return existing;
  try { await store.writeInProcess(candidate); return candidate; }
  catch (error) {
    if (!String(error.message).includes('version conflict')) throw error;
    const winner = incidentStore(candidate.id).read(null);
    if (winner) return winner;
    throw error;
  }
}

function safeIncidentSummary(value) {
  const createdAt = new Date(value.createdAt).toISOString();
  let sourceUrl = null;
  try { sourceUrl = producerUrl(value.sourceUrl); } catch { /* A corrupt or legacy link is not browser-safe. */ }
  return {
    id: value.id,
    title: typeof value.title === 'string' ? value.title : 'Operator alert',
    source: ownerId(value.source) || null,
    severity: ['info', 'high', 'critical'].includes(value.severity) ? value.severity : 'info',
    createdAt,
    reviewedAt: value.reviewedAt && Number.isFinite(Date.parse(value.reviewedAt)) ? new Date(value.reviewedAt).toISOString() : null,
    ...(sourceUrl ? { sourceUrl } : {}),
  };
}

export function listIncidents({ state = 'unreviewed', cursor = null, limit = 20 } = {}) {
  if (!['unreviewed', 'archived'].includes(state)) throw new Error('Incident state must be unreviewed or archived');
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new Error('Incident page size must be an integer from 1 to 100');
  const after = cursor ? decodeIncidentCursor(cursor) : null;
  const records = listPluginStates(readableIncidentDirectory(), 'operator-alerts')
    .map(item => item?.value)
    .filter(value => value && incidentIdPattern.test(value.id) && typeof value.createdAt === 'string' &&
      Number.isFinite(Date.parse(value.createdAt)) &&
      (state === 'archived'
        ? Number.isFinite(Date.parse(value.reviewedAt))
        : !Number.isFinite(Date.parse(value.reviewedAt))))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
  const filtered = after ? records.filter(value => value.createdAt < after.createdAt ||
    (value.createdAt === after.createdAt && value.id < after.id)) : records;
  const page = filtered.slice(0, limit);
  const last = page.at(-1);
  const hasMore = filtered.length > page.length;
  return {
    ok: true, state, incidents: page.map(safeIncidentSummary),
    nextCursor: hasMore && last ? encodeIncidentCursor(last) : null,
  };
}

const encodeIncidentCursor = incident => Buffer.from(JSON.stringify({ createdAt: incident.createdAt, id: incident.id })).toString('base64url');
function decodeIncidentCursor(cursor) {
  if (typeof cursor !== 'string' || cursor.length > 512 || !/^[A-Za-z0-9_-]+$/.test(cursor)) throw new Error('Invalid incident cursor');
  let parsed;
  try { parsed = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')); } catch { throw new Error('Invalid incident cursor'); }
  if (!parsed || typeof parsed.createdAt !== 'string' || !Number.isFinite(Date.parse(parsed.createdAt)) ||
      typeof parsed.id !== 'string' || !incidentIdPattern.test(parsed.id)) throw new Error('Invalid incident cursor');
  return { createdAt: new Date(parsed.createdAt).toISOString(), id: parsed.id };
}

export function getIncident(id) {
  if (typeof id !== 'string' || !incidentIdPattern.test(id)) throw new Error('Unknown incident.');
  const value = incidentStore(id, readableIncidentDirectory()).read(null);
  if (!value || value.id !== id) throw new Error('Unknown incident.');
  return { ok: true, incident: safeIncidentSummary(value) };
}

export async function reviewIncident(id) {
  if (typeof id !== 'string' || !incidentIdPattern.test(id)) throw new Error('Unknown incident.');
  for (let attempt = 0; attempt < 8; attempt++) {
    const store = incidentStore(id, readableIncidentDirectory());
    const current = store.read(null);
    if (!current || current.id !== id) throw new Error('Unknown incident.');
    if (Number.isFinite(Date.parse(current.reviewedAt))) return { ok: true, incident: safeIncidentSummary(current) };
    const updated = { ...current, reviewedAt: new Date().toISOString() };
    try { await store.writeInProcess(updated); return { ok: true, incident: safeIncidentSummary(updated) }; }
    catch (error) {
      if (!String(error.message).includes('version conflict') || attempt === 7) throw error;
    }
  }
  throw new Error('Could not record incident review.');
}

function isUsageSignal(source, eventId, title) {
  return (source === 'meta-harness' && /^meta-harness-(runaway|usage|wall)-/.test(eventId || '')) ||
    (source === 'ai-models' && /^Ecosystem Spend\/Velocity Alert\b/.test(title));
}
function validateSettings(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Notification configuration must be an object');
  for (const [channel, cfg] of Object.entries(value)) {
    if (!ownerId(channel) || !cfg || typeof cfg !== 'object' || Array.isArray(cfg)) throw new Error('Invalid notification channel configuration');
    if (channel === 'webpush' && Object.keys(cfg).some(key => !['endpoint_origins', 'navigate'].includes(key))) {
      throw new Error('Web Push configuration accepts only endpoint_origins and navigate. Store credentials in Auth.');
    }
    for (const [key, item] of Object.entries(cfg)) {
      if (['key', 'token', 'password', 'api_key', 'url'].includes(key)) throw new Error('Store credentials and private webhook URLs through auth and reference their secret names');
      if (key.endsWith('_secret') && !isAuthReference(item)) throw new Error('Invalid auth credential reference');
      if (typeof item === 'string' && item.startsWith('secret:') && !isAuthReference(item.slice(7))) throw new Error('Invalid auth credential reference');
    }
  }
  return value;
}
export async function setNotificationChannel(channel, config) {
  if (!Object.hasOwn(ADAPTERS, channel)) throw new Error('Notification channel is unavailable');
  validateSettings({ [channel]: config });
  if (Object.keys(config).some(field => !CONFIG_FIELDS[channel].includes(field))) throw new Error('Unsupported notification setting');
  if (channel === 'webpush') pushSettings(config);
  for (let attempt = 0; ; attempt++) {
    const store = new PluginStateStore(settings.file, 'operator-alerts');
    const updated = validateSettings({ ...store.read({}), [channel]: config });
    try { await store.writeInProcess(updated); return updated; }
    catch (error) { if (attempt === 7 || !error.message.includes('version conflict')) throw error; }
  }
}

function readJson(file, { optional = false } = {}) {
  try {
    return validateSettings(JSON.parse(fs.readFileSync(file, 'utf8')));
  } catch (error) {
    if (optional && error.code === 'ENOENT') return {};
    throw new Error(`Notification configuration is unreadable: ${file}`, { cause: error });
  }
}

export function loadConfig(cwd = process.cwd(), explicit = null) {
  const layers = [
    validateSettings(settings.read({})),
    readJson(path.join(cwd, '.agent', 'notify.json'), { optional: true }),
    explicit ? readJson(explicit) : {},
  ];
  const out = {};
  for (const layer of layers) {
    for (const [k, v] of Object.entries(layer)) out[k] = { ...(out[k] || {}), ...v };
  }
  return out;
}

function credentialReader(cwd) {
  const readSecret = process.env.TR_PACKAGE_ROOT ? readHostedAuthSecret : readAuthSecret;
  const resolved = new Map();
  return async name => {
    if (!name) return null;
    if (!isAuthReference(name)) throw new Error('Invalid Auth credential reference');
    if (!resolved.has(name)) resolved.set(name, Promise.resolve().then(() => readSecret(name, { cwd })));
    try { return await resolved.get(name); }
    catch { throw new Error('Auth credential read failed'); }
  };
}

/** A recipient is a literal (contains @ or starts with +) or `secret:NAME`. */
async function recipient(spec, secret) {
  if (!spec) return null;
  if (typeof spec !== 'string') throw new Error('Notification destination must be a string');
  if (spec.startsWith('secret:')) return secret(spec.slice(7));
  return spec;
}

async function need(cfg, field, secret, channel) {
  const v = field.endsWith('_secret') ? await secret(cfg[field]) : await recipient(cfg[field], secret);
  if (typeof v !== 'string' || !v.trim()) throw new Error(`${channel}: missing ${field}`);
  if (/[\x00-\x1f\x7f]/.test(v)) throw new Error(`${channel}: invalid ${field}`);
  return v;
}

const CONFIG_FIELDS = {
  os: [], email: ['to', 'from', 'key_secret'], sms: ['to', 'from', 'key_secret', 'messaging_profile_id'],
  slack: ['url_secret'], discord: ['url_secret'], webhook: ['url_secret'],
  telegram: ['to', 'key_secret', 'silent', 'parse_mode'], github: ['repo', 'key_secret', 'labels'],
  webpush: ['endpoint_origins', 'navigate'],
};
const emailAddress = /^[^\s<>@,]+@[^\s<>@,]+$/;
function validMailbox(value) {
  const displayAddress = /^[^<>,]+ <([^<>]+)>$/.exec(value);
  return emailAddress.test(displayAddress?.[1] ?? value);
}
const phoneNumber = /^(?:\+[1-9]\d{1,14}|\d{3,8})$/;
const telegramChat = /^(?:-?[1-9]\d{0,15}|@[a-zA-Z][a-zA-Z0-9_]{4,31})$/;
const validProviderId = value => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,256}$/.test(value);
const validRequestId = value => typeof value === 'string' && /^[a-zA-Z0-9_:-]{1,256}$/.test(value);
const positiveInteger = value => Number.isSafeInteger(value) && value > 0;
const definiteHttpRejection = status => status >= 400 && status < 500 && ![408, 409].includes(status);
function rejectSubmission(ctx, message) {
  ctx.rejected = true;
  throw new Error(message);
}

async function webhookDestination(channel, cfg, secret) {
  const value = await need(cfg, 'url_secret', secret, channel);
  try {
    const url = new URL(value);
    if (!/^https:\/\/[^/\\?#\s]/i.test(value) || url.username || url.password || url.hash || value.includes('\\')) throw new Error();
    if (channel === 'slack' && (!['https://hooks.slack.com', 'https://hooks.slack-gov.com'].includes(url.origin) ||
        !/^\/services\/[\w-]+\/[\w-]+\/[\w-]+$/.test(url.pathname))) throw new Error();
    if (channel === 'discord' && (!['https://discord.com', 'https://discordapp.com'].includes(url.origin) ||
        !/^\/api\/(?:v\d+\/)?webhooks\/\d+\/[\w-]+$/.test(url.pathname))) throw new Error();
    return url;
  } catch { throw new Error(`${channel}: invalid HTTPS webhook destination`); }
}

async function telegramToken(cfg, secret) {
  const token = await need(cfg, 'key_secret', secret, 'telegram');
  if (!/^\d+:[a-zA-Z0-9_-]+$/.test(token)) throw new Error('Telegram: invalid Auth bot credential');
  return token;
}

async function post(url, body, headers, ctx) {
  ctx.attempted = true;
  const res = await fetch(String(url), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
    redirect: 'error',
  }).catch(() => { throw new Error('Notification endpoint did not confirm the request'); });
  const requestId = res.headers.get('x-github-request-id') || res.headers.get('x-request-id');
  if (validRequestId(requestId)) ctx.requestId = requestId;
  if (!res.ok) {
    await res.body?.cancel().catch(() => {});
    if (definiteHttpRejection(res.status)) rejectSubmission(ctx, `Notification endpoint rejected the request (HTTP ${res.status})`);
    throw new Error(`Notification endpoint did not confirm the request (HTTP ${res.status})`);
  }
  return res;
}

async function providerJson(response) {
  try { return await response.json(); }
  catch { throw new Error('Notification endpoint returned an invalid acknowledgement'); }
}

export async function pollTelegramReplies({ config = loadConfig(), now = Date.now(), respond } = {}) {
  if (!config.telegram) return { ok: true, status: 'unconfigured' };
  const secret = credentialReader(process.cwd());
  const chat = await need(config.telegram, 'to', secret, 'telegram');
  if (!privateTelegramId(chat)) throw new Error('Telegram decisions require a configured private operator chat');
  const initial = decisionStore(chat).read(emptyDecisions());
  if (!Object.values(initial.messages).some(item => item.expiresAt > now) && !Object.keys(initial.pending).length) {
    return { ok: true, status: 'idle' };
  }
  const token = await telegramToken(config.telegram, secret);
  const response = await providerJson(await post(`https://api.telegram.org/bot${token}/getUpdates`,
    { offset: initial.offset, timeout: 0, allowed_updates: ['message'], limit: 25 }, {}, {}));
  if (response?.ok !== true || !Array.isArray(response.result)) throw new Error('Telegram reply intake could not be verified');
  const received = await updateDecisions(chat, state => {
    for (const [id, item] of Object.entries(state.messages)) if (item.expiresAt <= now) delete state.messages[id];
    let accepted = 0;
    for (const update of [...response.result].sort((a, b) => a.update_id - b.update_id)) {
      const id = update.update_id;
      if (!Number.isSafeInteger(id) || id < state.offset) continue;
      state.offset = id + 1;
      const reply = update.message;
      if (reply?.chat?.type !== 'private' || String(reply.chat.id) !== chat ||
        String(reply.from?.id) !== chat || reply.from?.is_bot || typeof reply.text !== 'string' || !reply.text.trim()) continue;
      const original = reply.reply_to_message;
      const incident = state.messages[original?.message_id];
      if (!incident || String(original.from?.id) !== incident.botId || original.from?.is_bot !== true) continue;
      state.pending[id] = { ...incident, operatorReply: { updateId: id, text: reply.text.trim().slice(0, 4000) } };
      accepted++;
    }
    return accepted;
  });
  const pending = Object.entries(decisionStore(chat).read(emptyDecisions()).pending).find(([, item]) => !item.retryAt || item.retryAt <= now);
  if (!pending) return { ok: true, status: 'idle', received };
  const [id, incident] = pending;
  respond ??= (await import('./responder.mjs')).respondToAlert;
  const handoff = await respond(incident);
  if (handoff.status === 'dispatched' || handoff.terminal) {
    await updateDecisions(chat, state => { delete state.pending[id]; });
    return { ok: !handoff.terminal, status: handoff.terminal ? 'failed' : 'routed', received };
  }
  await updateDecisions(chat, state => {
    if (state.pending[id]) state.pending[id].retryAt = handoff.retryAt || now + 60_000;
  });
  return { ok: true, status: 'queued', received, reason: handoff.status };
}

function terminalNotifierCandidates() {
  const paths = (process.env.PATH || '').split(path.delimiter).filter(Boolean).map(dir => path.join(dir, 'terminal-notifier'));
  return [...new Set([...paths, '/opt/homebrew/bin/terminal-notifier', '/usr/local/bin/terminal-notifier'])];
}

async function resolveTerminalNotifier() {
  let found = false;
  for (const candidate of terminalNotifierCandidates()) {
    try { fs.accessSync(candidate, fs.constants.X_OK); } catch { continue; }
    found = true;
    try {
      const version = await run(candidate, ['-version']);
      const output = `${version.stdout || ''} ${version.stderr || ''}`;
      const major = output.match(/\bterminal-notifier\s+(\d+)\.\d+\b/i)?.[1];
      if (Number(major) >= 3) return candidate;
    } catch { /* Try the next supported PATH or Homebrew location. */ }
  }
  if (!found) throw new Error('macOS notification sender is unavailable');
  throw new Error('macOS notification sender must be terminal-notifier 3 or later');
}

const ADAPTERS = {
  async os({ title, message, incidentId }, cfg, ctx) {
    if (process.platform === 'darwin') {
      const binary = await resolveTerminalNotifier();
      if (ctx.dry) {
        try { await run(binary, ['-diagnose'], { timeout: 10000 }); }
        catch { throw new Error('Desktop notification authorization could not be verified'); }
        return { dry: true };
      }
      const incidentUrl = macIncidentUrl(incidentId);
      ctx.attempted = true;
      try { await run(binary, ['-title', title, '-message', message, '-open', incidentUrl, '-group', `operator-alert-${incidentId}`]); }
      catch (error) {
        if ([2, 3, 5].includes(Number(error.code))) rejectSubmission(ctx, 'The desktop sender rejected the notification');
        throw new Error('The desktop sender did not confirm the notification');
      }
    } else if (process.platform === 'linux') {
      const sender = (process.env.PATH || '').split(path.delimiter).filter(Boolean).map(dir => path.join(dir, 'notify-send')).find(binary => {
        try { fs.accessSync(binary, fs.constants.X_OK); return true; } catch { return false; }
      });
      if (!sender) throw new Error('Desktop notification sender is unavailable');
      if (ctx.dry) return { dry: true };
      ctx.attempted = true;
      await run(sender, ['--', title, message]).catch(() => { throw new Error('The desktop sender did not confirm the notification'); });
    } else throw new Error('Desktop notifications are unavailable on this platform');
    return { accepted: true };
  },

  // SMTP2GO
  async email({ title, message }, cfg, ctx) {
    const to = await need(cfg, 'to', ctx.secret, 'email');
    const sender = await need(cfg, 'from', ctx.secret, 'email');
    if (!validMailbox(to) || !validMailbox(sender)) throw new Error('email: invalid sender or recipient address');
    const key = await need(cfg, 'key_secret', ctx.secret, 'email');
    if (ctx.dry) return { dry: true, to, sender };
    const response = await post('https://api.smtp2go.com/v3/email/send', {
      to: [to], sender, subject: title, text_body: message,
    }, { 'X-Smtp2go-Api-Key': key }, ctx);
    const r = await providerJson(response);
    if (validRequestId(r?.request_id)) ctx.requestId = r.request_id;
    if (r?.data?.succeeded === 0 && r.data.failed === 1 && !r.data.email_id) rejectSubmission(ctx, 'Email provider rejected the request');
    if (response.status !== 200 || r?.data?.succeeded !== 1 || (r.data.failed !== undefined && r.data.failed !== 0) ||
        r.data.error || r.error ||
        (r.data.failures !== undefined && (!Array.isArray(r.data.failures) || r.data.failures.length)) ||
        !validProviderId(r.data.email_id)) throw new Error('Email acceptance could not be verified');
    return { accepted: true, provider_id: r.data.email_id };
  },

  // Telnyx Messaging
  async sms({ title, message }, cfg, ctx) {
    const to = await need(cfg, 'to', ctx.secret, 'sms');
    const from = cfg.from === undefined ? null : await need(cfg, 'from', ctx.secret, 'sms');
    const profile = cfg.messaging_profile_id;
    if (!from && !profile) throw new Error('sms: missing from or messaging_profile_id');
    const profileValid = typeof profile === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(profile);
    if (!phoneNumber.test(to) || (profile !== undefined && !profileValid) ||
        (from && !phoneNumber.test(from) && !(profileValid && /^(?=.*[A-Za-z])[A-Za-z0-9 ]{1,11}$/.test(from)))) {
      throw new Error('sms: invalid sender, recipient or messaging profile');
    }
    const key = await need(cfg, 'key_secret', ctx.secret, 'sms');
    if (ctx.dry) return { dry: true, to, from };
    const r = await providerJson(await post('https://api.telnyx.com/v2/messages',
      { ...(from ? { from } : {}), ...(profile ? { messaging_profile_id: profile } : {}), to, text: `${title}\n${message}` },
      { Authorization: `Bearer ${key}` }, ctx));
    if (!validProviderId(r?.data?.id) || r.errors?.length) throw new Error('SMS acceptance could not be verified');
    return { accepted: true, provider_id: r.data.id };
  },

  // Slack incoming webhook
  async slack({ title, message, eventId, severity, source }, cfg, ctx) {
    const url = await webhookDestination('slack', cfg, ctx.secret);
    if (ctx.dry) return { dry: true };
    const blocks = [
      { type: 'header', text: { type: 'plain_text', text: title } },
      { type: 'section', text: { type: 'mrkdwn', text: message } },
    ];
    if (severity || source) {
      blocks.push({ type: 'context', elements: [{ type: 'mrkdwn', text: `*${severity || 'info'}* · ${source || 'alert'}` }] });
    }
    const result = await post(url, { text: `${title}\n${message}`, blocks, attachments: [{ color: severity === 'critical' ? 'danger' : severity === 'high' ? 'warning' : 'good' }] }, {}, ctx);
    if (result.status !== 200 || (await result.text()).trim() !== 'ok') throw new Error('Slack acceptance could not be verified');
    return { accepted: true };
  },

  // Discord webhook
  async discord({ title, message, eventId, severity, source }, cfg, ctx) {
    const target = await webhookDestination('discord', cfg, ctx.secret);
    if (ctx.dry) return { dry: true };
    const color = severity === 'critical' ? 0xe74c3c : severity === 'high' ? 0xe67e22 : 0x3498db;
    const embed = { title, description: message, color, timestamp: new Date().toISOString(), footer: { text: `${severity || 'info'} · ${source || 'alert'}` } };
    target.searchParams.set('wait', 'true');
    const receipt = await providerJson(await post(target, { content: `**${title}**`, embeds: [embed], allowed_mentions: { parse: [] } }, {}, ctx));
    if (typeof receipt?.id !== 'string' || !/^[1-9]\d{0,19}$/.test(receipt.id)) throw new Error('Discord acceptance could not be verified');
    return { accepted: true, provider_id: receipt.id };
  },

  // Telegram Bot API. Recipients and credentials come from config exactly like the other
  // adapters (key_secret TELEGRAM_BOT_TOKEN, to secret:TELEGRAM_ALLOWED_USERS); nothing is hardcoded.
  async telegram({ title, message, eventId, severity, source, decision }, cfg, ctx) {
    const chat = await need(cfg, 'to', ctx.secret, 'telegram');
    if (!telegramChat.test(chat)) throw new Error('Telegram: invalid chat destination');
    if (decision && !privateTelegramId(chat)) throw new Error('Telegram decisions require a private operator chat');
    if (cfg.parse_mode !== undefined && !['HTML', 'Markdown', 'MarkdownV2'].includes(cfg.parse_mode)) throw new Error('Telegram: invalid parse_mode');
    if (cfg.silent !== undefined && typeof cfg.silent !== 'boolean') throw new Error('Telegram: invalid silent setting');
    const token = await telegramToken(cfg, ctx.secret);
    if (ctx.dry) return { dry: true, to: chat };
    const text = `${title}\n\n${message}${severity || source ? `\n\n(${severity || 'info'} · ${source || 'alert'})` : ''}`;
    const body = { chat_id: chat, text, disable_notification: cfg.silent === true };
    if (decision) body.reply_markup = { force_reply: true };
    // HTML is used by the callers that send links; plain text parses fine either way, so it is only
    // set when the config asks for it.
    if (cfg.parse_mode) body.parse_mode = cfg.parse_mode;
    const r = await providerJson(await post(`https://api.telegram.org/bot${token}/sendMessage`, body, {}, ctx));
    if (r?.ok === false && definiteHttpRejection(r.error_code)) rejectSubmission(ctx, 'Telegram rejected the request');
    const replyChat = r?.result?.chat;
    const matchesDestination = chat.startsWith('@')
      ? typeof replyChat?.username === 'string' && `@${replyChat.username.toLowerCase()}` === chat.toLowerCase()
      : Number.isSafeInteger(replyChat?.id) && String(replyChat.id) === chat;
    if (r?.ok !== true || !positiveInteger(r.result?.message_id) || !matchesDestination) throw new Error('Telegram acceptance could not be verified');
    const receipt = { accepted: true, provider_id: r.result.message_id };
    if (decision) {
      const botId = String(r.result.from?.id);
      try {
        if (!privateTelegramId(botId)) throw new Error('Invalid bot ID');
        await updateDecisions(chat, state => {
          state.messages[r.result.message_id] = { title, message: message.slice(0, 4500), source, eventId, cwd: ctx.cwd,
            severity, botId, workspace: ctx.cwd, expiresAt: Date.now() + DECISION_TTL_MS };
        });
      } catch { return { ...receipt, persistence: 'unverified', error: 'Telegram decision reply tracking could not be recorded' }; }
    }
    return receipt;
  },

  async webpush(alert, cfg, ctx) {
    const { sendWebPush } = await import('./webpush.mjs');
    return sendWebPush(alert, cfg, ctx);
  },

  async webhook({ title, message, eventId, severity, source }, cfg, ctx) {
    const url = await webhookDestination('webhook', cfg, ctx.secret);
    if (ctx.dry) return { dry: true };
    const response = await post(url, { title, message, event_id: eventId, severity, source }, {}, ctx);
    await response.body?.cancel().catch(() => {});
    return { accepted: true };
  },

  async github({ title, message }, cfg, ctx) {
    const repo = cfg.repo;
    if (typeof repo !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9-]*\/[\w.-]+$/.test(repo) ||
        /\/\.{1,2}$/.test(repo)) throw new Error('github: expected repo (owner/name)');
    if (cfg.labels !== undefined && (!Array.isArray(cfg.labels) || cfg.labels.some(label => typeof label !== 'string'))) throw new Error('github: invalid labels');
    const token = await need(cfg, 'key_secret', ctx.secret, 'github');
    if (ctx.dry) return { dry: true, repo };
    const response = await post(`https://api.github.com/repos/${repo}/issues`, { title, body: message, labels: cfg.labels || [] }, {
      Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json',
    }, ctx);
    const r = await providerJson(response);
    if (response.status !== 201 || !positiveInteger(r?.number) || !positiveInteger(r?.id)) throw new Error('Issue creation could not be verified');
    return { accepted: true, provider_id: r.number, provider_resource_id: r.id };
  },
};

function inQuietHours(spec, now = new Date()) {
  const m = /^(\d{1,2})-(\d{1,2})$/.exec(spec || '');
  if (!m) return false;
  const [s, e, h] = [Number(m[1]), Number(m[2]), now.getHours()];
  return s <= e ? h >= s && h < e : h >= s || h < e;
}

const stableKeyPart = value => typeof value === 'string' && value.length <= 1024 && !/[\x00-\x1f\x7f]/.test(value);
export async function reconcileNotification({ eventId, channel, source = '', outcome, evidence, providerId }) {
  if (!eventId || !stableKeyPart(eventId) || !stableKeyPart(source) || !Object.hasOwn(ADAPTERS, channel)) {
    throw new Error('A stable event ID and supported channel are required.');
  }
  if (outcome === undefined) {
    if (evidence !== undefined || providerId !== undefined) throw new Error('Provide an outcome with the evidence reference.');
  } else if (!['accepted', 'rejected'].includes(outcome) || !validProviderId(evidence) ||
      (providerId !== undefined && (outcome !== 'accepted' || !validProviderId(providerId)))) {
    throw new Error('Provide accepted or rejected and an opaque evidence reference. A provider ID is optional for acceptance.');
  }
  return journal.reconcile({ event_id: eventId, channel, source }, { outcome, evidence, providerId });
}

function logMarkdown(title, message, results, severity, source) {
  return history.appendInProcess({ timestamp: new Date().toISOString(), title, message, results, severity, source });
}

export async function sendNotification(opts) {
  const {
    title, message, channels = null, eventId = null, incidentUrl: suppliedIncidentUrl = null, severity = 'info', source = '',
    dry = false, quietHours = null, cwd = process.cwd(), config = null, respond = true, decision = null, requireConfigured = false,
  } = opts;
  if ((eventId !== null && (!eventId || !stableKeyPart(eventId))) || !stableKeyPart(source)) {
    throw new Error('Invalid alert event ID or source');
  }
  if (decision !== null && (typeof decision !== 'string' || !decision.trim() || decision.length > 500 || !eventId || !source)) {
    throw new Error('A decision alert requires a question of at most 500 characters, a stable event ID and an owner source');
  }
  const scheduled = source === 'automations'
    ? (await import('./responder.mjs')).scheduledFailure({ source, eventId, title })
    : null;
  const owner = ownerId(scheduled?.id || source);
  if (isUsageSignal(source, eventId, title) && !decision) {
    const row = { channel: 'internal', event_id: eventId, source, at: new Date().toISOString(),
      status: 'suppressed', reason: 'no-operator-decision' };
    if (!dry) {
      const recorded = eventId && readNotificationLedger().some(entry =>
        entry.channel === 'internal' && entry.event_id === eventId && entry.source === source);
      if (!recorded) await ledger.appendInProcess({ ...row, owner, title, message, severity });
    }
    return [{ ...row, ...(dry ? { dry: true } : {}) }];
  }
  const cfg = config ? validateSettings(config) : loadConfig(cwd);
  const configured = Object.keys(cfg);
  const resolvedChannels = channels === null ? (configured.length || requireConfigured ? configured : ['os']) : channels;
  if (!Array.isArray(resolvedChannels) || !resolvedChannels.length) throw new Error('Select at least one notification channel');
  const sourceUrl = producerUrl(suppliedIncidentUrl);
  const fullMessage = decision ? `${message}\n\nDecision needed: ${decision}` : message;
  const priorRows = dry ? [] : readNotificationLedger();
  if (!dry) history.read([]); // Resolve persistence before any external submission.
  let incident = null;
  let incidentId = null;
  if (!dry) {
    incidentId = incidentIdentity(source, eventId);
    incident = await persistIncident({
      id: incidentId, title, message: fullMessage, source: ownerId(source) || '', severity,
      createdAt: new Date().toISOString(), reviewedAt: null, sourceUrl,
    });
  }
  const dispatchTitle = incident?.title || title;
  const dispatchMessage = incident?.message || fullMessage;
  const dispatchSeverity = incident?.severity || severity;
  const critical = dispatchSeverity === 'critical' || dispatchSeverity === 'high';
  const quiet = !critical && inQuietHours(quietHours);
  const results = [];
  const secret = credentialReader(cwd);
  for (const channel of new Set(resolvedChannels)) {
    const base = { channel, event_id: eventId, ...(incidentId ? { incident_id: incidentId } : {}), source, at: new Date().toISOString() };
    if (!Object.hasOwn(ADAPTERS, channel)) {
      results.push({ ...base, status: 'failed', reason: 'unsupported', error: 'Notification channel is unavailable' }); continue;
    }
    if (!Object.hasOwn(cfg, channel) && (channel !== 'os' || requireConfigured)) {
      results.push({ ...base, status: 'failed', reason: 'unconfigured', error: 'Notification channel is not configured' }); continue;
    }
    if (quiet && channel !== 'os') { results.push({ ...base, status: 'suppressed', reason: 'quiet-hours' }); continue; }
    if (eventId && priorRows.some(row => row.channel === channel && row.status === 'accepted' &&
        (row.incident_id ? row.incident_id === incidentId : row.event_id === eventId &&
          (row.source === source || (row.source == null && (row.owner === owner || (!row.owner && !owner))))))) {
      results.push({ ...base, status: 'duplicate' });
      continue;
    }
    let reservation;
    if (!dry && eventId) {
      try { reservation = await journal.reserve({ ...base, owner }); }
      catch {
        results.push({ ...base, status: 'failed', persistence: 'unverified', error: 'Could not verify the dispatch reservation' });
        continue;
      }
    }
    if (reservation?.status) { results.push({ ...base, ...reservation }); continue; }
    const ctx = { dry, cwd, source, secret, attempted: false };
    let row;
    try {
      const r = await ADAPTERS[channel]({ title: dispatchTitle, message: dispatchMessage,
        eventId, severity: dispatchSeverity, source, decision, incidentId }, cfg[channel] || {}, ctx);
      if ((dry && r.dry !== true) || (!dry && r.accepted !== true && r.status !== 'failed')) {
        throw new Error('Notification adapter did not confirm the outcome');
      }
      row = { ...base, status: dry ? 'dry-run' : 'accepted', ...r };
    } catch (e) {
      row = { ...base, status: 'failed', error: String(e.message || e) };
      if (ctx.rejected) row.outcome = 'rejected';
      else if (ctx.attempted) row.outcome = 'unknown';
    }
    if (ctx.requestId) row.provider_request_id = ctx.requestId;
    results.push(row);
    if (!dry) {
      try {
        if (reservation) {
          const status = row.status === 'accepted' ? 'accepted'
            : ['unknown', 'partial'].includes(row.outcome) ? 'unknown' : 'retryable';
          await reservation.finish({ ...row, owner }, status);
        } else await ledger.appendInProcess({ ...row, owner });
      } catch {
        row.persistence = 'unverified';
      }
    }
  }
  if (!dry && results.some(row => row.status === 'accepted')) {
    try { await logMarkdown(dispatchTitle, dispatchMessage, results, dispatchSeverity, source); }
    catch { for (const row of results.filter(item => item.accepted)) row.persistence = 'unverified'; }
  }
  // Keep failure response active when an alert delivery channel fails. Duplicate
  // attempts still use the responder's condition key and cooldown.
  if (respond && !decision && results.some(row => row.status !== 'duplicate')) {
    const { respondToAlert } = await import('./responder.mjs');
    const response = await respondToAlert({ title: dispatchTitle, message: dispatchMessage, eventId, severity: dispatchSeverity, source, cwd }, { dry });
    Object.defineProperty(results, 'response', { value: response, enumerable: false });
  }
  return results;
}

const receiptStates = new Set(['accepted', 'failed', 'pending', 'duplicate', 'suppressed']);
const isDeliveryReceipt = row => row && Object.hasOwn(ADAPTERS, row.channel) &&
  receiptStates.has(row.status) && typeof row.at === 'string' && Number.isFinite(Date.parse(row.at));
// Ledger positions are stable across appends and distinguish receipts with identical public evidence.
const receiptReference = (row, index) => crypto.createHash('sha256')
  .update(JSON.stringify([index, row.channel, row.status, row.at, row.outcome === 'unknown']))
  .digest('hex');
const acknowledgementStore = receipt => new PluginStateStore(
  path.join(HOME_DIR, `acknowledgements/${receipt}.json`), 'operator-alerts',
);

export async function acknowledgeReceipt(receipt) {
  if (typeof receipt !== 'string' || !/^[a-f0-9]{64}$/.test(receipt) ||
      !readNotificationLedger().findLast((row, index) => isDeliveryReceipt(row) && receiptReference(row, index) === receipt)) {
    throw new Error('Unknown alert receipt.');
  }
  const store = acknowledgementStore(receipt);
  const existing = store.read(null);
  if (existing) return existing;
  const result = { receipt, acknowledgedAt: new Date().toISOString() };
  try {
    await store.writeInProcess(result);
    return result;
  } catch (error) {
    if (!error.message.includes('version conflict')) throw error;
    const concurrent = store.read(null);
    if (!concurrent) throw error;
    return concurrent;
  }
}

/** Browser-safe evidence from the same configuration, ledger and dry-run path as the CLI. */
export async function notificationStatus(config, { check = false, plugin, watch = false } = {}) {
  if (plugin !== undefined && !ownerId(plugin)) throw new Error('Invalid plugin identifier.');
  const configuredChannels = Object.keys(config).sort();
  const attributedOwner = row => ownerId(row?.owner || row?.source);
  const receipts = readNotificationLedger();
  const indexed = receipts.map((row, index) => ({ row, index }));
  if (watch) {
    indexed.push(...journal.unprojected(receipts).map(row => ({ row, index: null })));
    indexed.sort((a, b) => Date.parse(a.row?.at) - Date.parse(b.row?.at));
  }
  const matching = indexed
    .filter(({ row }) => (!plugin || attributedOwner(row) === plugin) && (!watch || isDeliveryReceipt(row)));
  const recentReceipts = matching.slice(-12).reverse().flatMap(({ row, index }) => {
    if (!row || typeof row.channel !== 'string' || (row.channel !== 'internal' && !Object.hasOwn(ADAPTERS, row.channel)) ||
        !receiptStates.has(row.status) || typeof row.at !== 'string') return [];
    const timestamp = Date.parse(row.at);
    if (!Number.isFinite(timestamp)) return [];
    const receipt = watch && index !== null ? receiptReference(row, index) : null;
    return [{
      channel: row.channel,
      status: row.status,
      at: new Date(timestamp).toISOString(),
      ...(attributedOwner(row) ? { owner: attributedOwner(row) } : {}),
      ...(['unknown', 'rejected', 'partial'].includes(row.outcome) ? { outcome: row.outcome } : {}),
      ...(row.persistence === 'unverified' || watch && index === null && row.status !== 'pending'
        ? { persistence: 'unverified' } : {}),
      ...(watch ? { receipt, acknowledgedAt: receipt ? acknowledgementStore(receipt).read(null)?.acknowledgedAt ?? null : null } : {}),
    }];
  });
  const result = { ok: true, authOwner: 'auth', configuredChannels, recentReceipts,
    ...(plugin ? { plugin, coverage: recentReceipts.length ? 'observed' : 'unobserved' } : {}) };
  if (check) {
    const checks = configuredChannels.length ? await sendNotification({
      title: 'Route readiness', message: 'Local dry run', channels: configuredChannels, config, dry: true, respond: false, requireConfigured: true,
    }) : [];
    result.channelChecks = checks.map(({ channel, status, reason }) => ({ channel, status, ...(reason ? { reason } : {}) }));
  }
  return result;
}
