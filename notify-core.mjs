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
import { readAuthSecret } from './auth-client.mjs';
import { PluginStateStore } from './ssss-store.mjs';

const run = promisify(execFile);
const HOME_DIR = process.env.TR_NOTIFY_HOME || path.join(os.homedir(), '.total-recall', 'notifications');
const LEDGER = path.join(HOME_DIR, 'sent.jsonl');
const ledger = new PluginStateStore(LEDGER, 'operator-alerts');
const settings = new PluginStateStore(path.join(HOME_DIR, 'config.json'), 'operator-alerts');
const history = new PluginStateStore(path.join(HOME_DIR, 'notification-history.jsonl'), 'operator-alerts');
const LOG = history.documentPath;
export function readNotificationLedger() { const rows = ledger.read([]); if (!Array.isArray(rows)) throw new Error('Invalid notification ledger'); return rows; }
function validateSettings(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Notification configuration must be an object');
  for (const [channel, cfg] of Object.entries(value)) {
    if (!Object.hasOwn(ADAPTERS, channel) || !cfg || typeof cfg !== 'object' || Array.isArray(cfg)) throw new Error('Invalid notification channel configuration');
    for (const [key, item] of Object.entries(cfg)) {
      if (['key', 'token', 'password', 'api_key', 'url'].includes(key)) throw new Error('Store credentials and private webhook URLs through auth and reference their secret names');
      if (key.endsWith('_secret') && (typeof item !== 'string' || !/^[A-Z][A-Z0-9_]*$/.test(item))) throw new Error('Invalid auth credential reference');
    }
  }
  return value;
}
export function setNotificationChannel(channel, config) {
  const current = settings.read({});
  const updated = validateSettings({ ...current, [channel]: config });
  settings.write(updated); return updated;
}

function readJson(p) {
  try { return validateSettings(JSON.parse(fs.readFileSync(p, 'utf8'))); }
  catch (error) { if (error.code === 'ENOENT') return {}; throw new Error(`Notification configuration is unreadable: ${p}`, { cause: error }); }
}

export function loadConfig(cwd = process.cwd(), explicit = null) {
  const layers = [
    validateSettings(settings.read({})),
    readJson(path.join(cwd, '.agent', 'notify.json')),
    explicit ? readJson(explicit) : {},
  ];
  const out = {};
  for (const layer of layers) {
    for (const [k, v] of Object.entries(layer)) out[k] = { ...(out[k] || {}), ...v };
  }
  return out;
}

async function secret(name, cwd) {
  if (!name) return null;
  return readAuthSecret(name);
}

/** A recipient is a literal (contains @ or starts with +) or `secret:NAME`. */
async function recipient(spec, cwd) {
  if (!spec) return null;
  if (spec.startsWith('secret:')) return secret(spec.slice(7), cwd);
  return spec;
}

async function need(cfg, field, cwd, channel) {
  const v = field.endsWith('_secret') ? await secret(cfg[field], cwd) : await recipient(cfg[field], cwd);
  if (!v) throw new Error(`${channel}: missing ${field} (set it in notify.json or via flags)`);
  return v;
}

async function post(url, body, headers = {}) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...headers },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${res.status} ${text.slice(0, 200)}`);
  try { return JSON.parse(text); } catch { return { raw: text }; }
}

const ADAPTERS = {
  async os({ title, message }, cfg, ctx) {
    if (ctx.dry) return { dry: true };
    try {
      await run('terminal-notifier', ['-title', title, '-message', message, '-open', `file://${LOG}`, '-group', `notify-${ctx.source || 'alert'}`]);
    } catch {
      if (process.platform === 'darwin') {
        const q = (s) => s.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
        await run('osascript', ['-e', `display notification "${q(message)}" with title "${q(title)}"`]);
      } else {
        await run('notify-send', [title, message]);
      }
    }
    return { accepted: true };
  },

  // SMTP2GO
  async email({ title, message }, cfg, ctx) {
    const to = await need(cfg, 'to', ctx.cwd, 'email');
    const sender = cfg.from;
    if (!sender) throw new Error('email: missing from (a verified SMTP2GO sender)');
    if (ctx.dry) return { dry: true, to, sender };
    const key = await need(cfg, 'key_secret', ctx.cwd, 'email');
    const r = await post('https://api.smtp2go.com/v3/email/send', {
      to: [to], sender, subject: title, text_body: message,
    }, { 'X-Smtp2go-Api-Key': key });
    if (r?.data?.succeeded < 1) throw new Error(`email: not accepted ${JSON.stringify(r.data)}`);
    return { accepted: true, provider_id: r?.data?.email_id };
  },

  // Telnyx Messaging
  async sms({ title, message }, cfg, ctx) {
    const to = await need(cfg, 'to', ctx.cwd, 'sms');
    const from = cfg.from;
    if (!from) throw new Error('sms: missing from (a Telnyx number or messaging profile sender)');
    if (ctx.dry) return { dry: true, to, from };
    const key = await need(cfg, 'key_secret', ctx.cwd, 'sms');
    const r = await post('https://api.telnyx.com/v2/messages', { from, to, text: `${title}\n${message}` }, { Authorization: `Bearer ${key}` });
    return { accepted: true, provider_id: r?.data?.id };
  },

  // Slack incoming webhook
  async slack({ title, message, eventId, severity, source }, cfg, ctx) {
    if (!cfg.url && !cfg.url_secret) return { stub: true, note: 'slack adapter needs url or url_secret in config' };
    if (ctx.dry) return { dry: true };
    const url = await need(cfg, 'url_secret', ctx.cwd, 'slack');
    const blocks = [
      { type: 'header', text: { type: 'plain_text', text: title } },
      { type: 'section', text: { type: 'mrkdwn', text: message } },
    ];
    if (severity || source) {
      blocks.push({ type: 'context', elements: [{ type: 'mrkdwn', text: `*${severity || 'info'}* · ${source || 'alert'}` }] });
    }
    await post(url, { text: `${title}\n${message}`, blocks, attachments: [{ color: severity === 'critical' ? 'danger' : severity === 'high' ? 'warning' : 'good' }] });
    return { accepted: true };
  },

  // Discord webhook
  async discord({ title, message, eventId, severity, source }, cfg, ctx) {
    if (!cfg.url && !cfg.url_secret) return { stub: true, note: 'discord adapter needs url or url_secret in config' };
    if (ctx.dry) return { dry: true };
    const url = await need(cfg, 'url_secret', ctx.cwd, 'discord');
    const color = severity === 'critical' ? 0xe74c3c : severity === 'high' ? 0xe67e22 : 0x3498db;
    const embed = { title, description: message, color, timestamp: new Date().toISOString(), footer: { text: `${severity || 'info'} · ${source || 'alert'}` } };
    await post(url, { content: `**${title}**`, embeds: [embed] });
    return { accepted: true };
  },
  // Telegram Bot API. This was a one-line stub, so the channel the config already declared
  // (key_secret TELEGRAM_BOT_TOKEN, to secret:TELEGRAM_ALLOWED_USERS) never sent anything and
  // every caller that wanted Greg on Telegram had to hand-roll its own sender. Recipients come
  // from config exactly like the other adapters; nothing is hardcoded here.
  async telegram({ title, message, eventId, severity, source }, cfg, ctx) {
    const token = await need(cfg, 'key_secret', ctx.cwd, 'telegram');
    const chat = await need(cfg, 'to', ctx.cwd, 'telegram');
    if (ctx.dry) return { dry: true, to: chat };
    const text = `${title}\n\n${message}${severity || source ? `\n\n(${severity || 'info'} · ${source || 'alert'})` : ''}`;
    const body = { chat_id: chat, text, disable_notification: cfg.silent === true };
    // HTML is used by the callers that send links; plain text parses fine either way, so it is only
    // set when the config asks for it.
    if (cfg.parse_mode) body.parse_mode = cfg.parse_mode;
    const r = await post(`https://api.telegram.org/bot${token}/sendMessage`, body);
    if (!r?.ok) throw new Error(`telegram: not accepted ${JSON.stringify(r).slice(0, 200)}`);
    return { accepted: true, provider_id: r?.result?.message_id };
  },
  async expo() { return { stub: true, note: 'expo adapter not implemented' }; },

  async webhook({ title, message, eventId, severity, source }, cfg, ctx) {
    if (ctx.dry) return { dry: true };
    const url = await need(cfg, 'url_secret', ctx.cwd, 'webhook');
    await post(url, { title, message, event_id: eventId, severity, source });
    return { accepted: true };
  },

  async github({ title, message }, cfg, ctx) {
    const repo = cfg.repo;
    if (!repo) throw new Error('github: missing repo (owner/name)');
    if (ctx.dry) return { dry: true, repo };
    const token = await need(cfg, 'key_secret', ctx.cwd, 'github');
    const r = await post(`https://api.github.com/repos/${repo}/issues`, { title, body: message, labels: cfg.labels || [] }, {
      Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json',
    });
    return { accepted: true, provider_id: r?.number };
  },
};

function inQuietHours(spec, now = new Date()) {
  const m = /^(\d{1,2})-(\d{1,2})$/.exec(spec || '');
  if (!m) return false;
  const [s, e, h] = [Number(m[1]), Number(m[2]), now.getHours()];
  return s <= e ? h >= s && h < e : h >= s || h < e;
}

function sentBefore(eventId, channel) {
  if (!eventId) return false;
  return readNotificationLedger().some(row => row.event_id === eventId && row.channel === channel && row.status === 'accepted');
}

function record(entry) {
  ledger.append(entry);
}

function logMarkdown(title, message, results, severity, source) {
  history.append({ timestamp: new Date().toISOString(), title, message, results, severity, source });
}

export async function sendNotification(opts) {
  const {
    title, message, channels = ['os'], eventId = null, severity = 'info', source = '',
    dry = false, quietHours = null, cwd = process.cwd(), config = null,
  } = opts;
  const cfg = config || loadConfig(cwd);
  if (!dry) { readNotificationLedger(); history.read([]); } // Resolve persistence before any external submission.
  const critical = severity === 'critical' || severity === 'high';
  const quiet = !critical && inQuietHours(quietHours);
  const results = [];
  for (const channel of channels) {
    const base = { channel, event_id: eventId, at: new Date().toISOString() };
    if (!ADAPTERS[channel]) { results.push({ ...base, status: 'failed', error: 'unknown channel' }); continue; }
    if (quiet && channel !== 'os') { results.push({ ...base, status: 'suppressed', reason: 'quiet-hours' }); continue; }
    if (!dry && sentBefore(eventId, channel)) { results.push({ ...base, status: 'duplicate' }); continue; }
    let row;
    try {
      const r = await ADAPTERS[channel]({ title, message, eventId, severity, source }, cfg[channel] || {}, { dry, cwd, source });
      row = { ...base, status: r.stub ? 'stub' : dry ? 'dry-run' : 'accepted', ...r };
    } catch (e) {
      row = { ...base, status: 'failed', error: String(e.message || e) };
    }
    results.push(row);
    if (!dry && row.status !== 'stub') record(row); // Persistence failures cannot relabel an accepted provider submission as failed.
  }
  if (!dry) logMarkdown(title, message, results, severity, source);
  return results;
}
