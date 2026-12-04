import { sendNotification, loadConfig, readNotificationLedger, setNotificationChannel, notificationStatus, acknowledgeReceipt,
  listIncidents, getIncident, reviewIncident, pollTelegramReplies, reconcileNotification } from './notify-core.mjs';
import { readResponderConfig, writeResponderConfig, readResponderLog, RESPONDER_SOURCE } from './responder.mjs';
import { runPushCommand } from './push-cli.mjs';

const USAGE = `usage:
  total-recall alerts send --title T --message M [--channels os,email,sms,slack,discord,telegram,webhook,github,webpush] [--event-id ID]
                                  [--incident-url HTTPS_URL]
                                  [--decision-question QUESTION]
                                  [--severity info|high|critical] [--source S] [--failure] [--quiet-hours 22-7] [--config file] [--dry-run] [--no-respond] [--json]
  total-recall alerts responder [status|enable|disable|log [--limit N]]   agent started for each delivered alert
  total-recall alerts responder set <JSON>      workspace, max_per_hour, cooldown_hours, skip_sources, max_turns, max_budget_usd, allow_verified_deploys
  total-recall alerts test [--channels ...]     dry-run every configured channel
  total-recall alerts config [--config file] [--json]    show the merged configuration
  total-recall alerts config-set <channel> <JSON>        persist channel settings through SSSS
  total-recall alerts log [--limit N] [--json]  recent submissions from the ledger
  total-recall alerts reconcile --event-id ID --channel ROUTE [--source S] [--json]
                                [--outcome accepted|rejected --evidence REF [--provider-id ID]]
  total-recall alerts status [--plugin ID] [--watch] [--check] [--json]  redacted route and ledger summary; optional local dry run
  total-recall alerts acknowledge --receipt ID [--json]  mark a recorded delivery receipt reviewed
  total-recall alerts incidents --state unreviewed|archived [--cursor CURSOR] [--limit N] [--json]
  total-recall alerts incident --id OPAQUE_ID [--json]  read exact safe details for one incident
  total-recall alerts review-incident --id OPAQUE_ID [--json]  mark an incident reviewed
  total-recall alerts telegram-replies [--json]  route authenticated decision replies
  total-recall alerts push-key --server ORIGIN --credential AUTH_NAME [--json]
  total-recall alerts push-subscribe --server ORIGIN --credential AUTH_NAME [--json]  read subscription JSON from stdin
  total-recall alerts push-unsubscribe --server ORIGIN --credential AUTH_NAME --id ID [--json]`;

function flags(args) {
  const a = { _: [] };
  for (let i = 0; i < args.length; i++) {
    const t = args[i];
    if (t === '--dry-run') a.dry = true;
    else if (t === '--json') a.json = true;
    else if (t === '--check') a.check = true;
    else if (t === '--watch') a.watch = true;
    else if (t === '--no-respond') a.noRespond = true;
    else if (t === '--respond') a.respond = true;
    else if (t === '--failure') a.failure = true;
    else if (t.startsWith('--')) a[t.slice(2)] = args[++i];
    else a._.push(t);
  }
  return a;
}

function validateOptions(args, withValue, switches = []) {
  const seen = new Set();
  for (let i = 0; i < args.length; i++) {
    const flag = args[i];
    if (seen.has(flag)) throw new Error('Duplicate alerts option');
    seen.add(flag);
    if (flag === '--json' || switches.includes(flag)) continue;
    if (!withValue.includes(flag) || !args[i + 1] || args[i + 1].startsWith('--')) throw new Error('Unexpected or incomplete alerts arguments');
    i++;
  }
}

async function execute(argv = []) {
  const args = Array.isArray(argv) ? argv.slice(3) : [];
  const sub = args[0] || 'help';
  const a = flags(args.slice(1));
  if (['help', '--help', '-h'].includes(sub) || args.includes('--help')) {
    console.log(USAGE);
    return;
  }
  if (['push-key', 'push-subscribe', 'push-unsubscribe'].includes(sub)) {
    console.log(JSON.stringify(await runPushCommand(sub, args.slice(1))));
    return;
  }
  if (sub === 'status') {
    const options = args.slice(1);
    if (options.some((arg, i) => !['--check', '--watch', '--json', '--plugin'].includes(arg) && options[i - 1] !== '--plugin')
        || (options.includes('--plugin') && !a.plugin)) throw new Error('Unexpected status arguments');
    console.log(JSON.stringify(await notificationStatus(loadConfig(), { check: a.check, plugin: a.plugin, watch: a.watch })));
    return;
  }
  if (sub === 'acknowledge') {
    const options = args.slice(1).filter(arg => arg !== '--json');
    if (options.length !== 2 || options[0] !== '--receipt') throw new Error('A receipt reference is required.');
    console.log(JSON.stringify({ ok: true, ...await acknowledgeReceipt(options[1]) }));
    return;
  }
  if (sub === 'incidents') {
    const options = args.slice(1).filter(arg => arg !== '--json');
    if (options.some((arg, i) => !['--state', '--cursor', '--limit'].includes(arg) && !['--state', '--cursor', '--limit'].includes(options[i - 1]))) {
      throw new Error('Unexpected incident list arguments');
    }
    const state = a.state || 'unreviewed';
    const limit = Number(a.limit ?? 20);
    console.log(JSON.stringify(listIncidents({ state, cursor: a.cursor ?? null, limit })));
    return;
  }
  if (sub === 'incident') {
    const options = args.slice(1).filter(arg => arg !== '--json');
    if (options.length !== 2 || options[0] !== '--id') throw new Error('An opaque incident ID is required.');
    console.log(JSON.stringify(getIncident(options[1])));
    return;
  }
  if (sub === 'review-incident') {
    const options = args.slice(1).filter(arg => arg !== '--json');
    if (options.length !== 2 || options[0] !== '--id') throw new Error('An opaque incident ID is required.');
    console.log(JSON.stringify(await reviewIncident(options[1])));
    return;
  }
  if (sub === 'telegram-replies') {
    if (args.slice(1).some(arg => arg !== '--json')) throw new Error('Unexpected Telegram reply arguments');
    const result = await pollTelegramReplies();
    console.log(JSON.stringify(result));
    if (!result.ok) process.exitCode = 1;
    return;
  }
  if (sub === 'responder') {
    const action = a._[0] || 'status';
    if (action === 'enable' || action === 'disable') { console.log(JSON.stringify(await writeResponderConfig({ enabled: action === 'enable' }))); return; }
    if (action === 'set') { console.log(JSON.stringify(await writeResponderConfig(JSON.parse(a._[1])))); return; }
    if (action === 'log') {
      const limit = Number(a.limit ?? 20);
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > 1000) throw new Error('Log limit must be an integer from 1 to 1000');
      console.log(JSON.stringify(readResponderLog().slice(-limit)));
      return;
    }
    if (action !== 'status') throw new Error('Use responder status, enable, disable, set <JSON> or log');
    console.log(JSON.stringify({ ok: true, config: readResponderConfig(), recent: readResponderLog().slice(-5).reverse() }));
    return;
  }
  if (sub === 'config-set') {
    if (a._.length !== 2 || args.slice(1).filter(arg => arg !== '--json').length !== 2) throw new Error('Use config-set <channel> <JSON>');
    let settings;
    try { settings = JSON.parse(a._[1]); } catch { throw new Error('Channel settings must be valid JSON'); }
    console.log(JSON.stringify(await setNotificationChannel(a._[0], settings)));
    return;
  }
  if (sub === 'config') {
    if (a._[0] === 'set') throw new Error('Use alerts config-set <channel> <JSON> to save channel settings');
    validateOptions(args.slice(1), ['--config']);
    console.log(JSON.stringify(loadConfig(process.cwd(), a.config || null), null, a.json ? 0 : 2));
    return;
  }
  if (sub === 'log') {
    validateOptions(args.slice(1), ['--limit']);
    const limit = Number(a.limit ?? 20);
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 1000) throw new Error('Log limit must be an integer from 1 to 1000');
    const rows = readNotificationLedger().slice(-limit);
    console.log(a.json ? JSON.stringify(rows) : rows.map(row => JSON.stringify(row)).join('\n'));
    return;
  }
  if (sub === 'reconcile') {
    validateOptions(args.slice(1), ['--event-id', '--channel', '--source', '--outcome', '--evidence', '--provider-id']);
    const result = await reconcileNotification({ eventId: a['event-id'], channel: a.channel, source: a.source,
      outcome: a.outcome, evidence: a.evidence, providerId: a['provider-id'] });
    console.log(JSON.stringify(result));
    if (['pending', 'unknown'].includes(result.status)) process.exitCode = 1;
    return;
  }
  if (sub === 'send' || sub === 'test') {
    const test = sub === 'test';
    if (test) validateOptions(args.slice(1), ['--channels', '--config']);
    else validateOptions(args.slice(1), ['--title', '--message', '--channels', '--config', '--event-id', '--incident-url',
      '--severity', '--source', '--decision-question', '--quiet-hours'], ['--dry-run', '--no-respond', '--respond', '--failure']);
    if (!test && (!a.title?.trim() || !a.message?.trim())) throw new Error('Alert title and message are required');
    const config = loadConfig(process.cwd(), a.config || null);
    const configured = Object.keys(config);
    if (test && a.channels === undefined && !configured.length) throw new Error('No configured notification routes to test');
    const channels = a.channels === undefined ? null : a.channels.split(',').map(s => s.trim()).filter(Boolean);
    const results = await sendNotification({
      title: a.title || 'Notification test', message: a.message || 'Dry run of every configured channel.',
      channels, eventId: a['event-id'], incidentUrl: a['incident-url'] ?? null, severity: a.severity, source: a.source,
      decision: a['decision-question'] ?? null,
      dry: test || a.dry, quietHours: a['quiet-hours'], config, requireConfigured: test,
      respond: !test && !a.noRespond && (a.respond === true || a.failure === true || a.source === 'automations'),
    });
    console.log(JSON.stringify(results, null, 2));
    // stderr keeps stdout the delivery rows that callers parse.
    const response = results.response;
    // The responder's own outcome alerts are never answered; saying so only reads like a delivery problem.
    if (response && response.status !== 'disabled' && !(response.status === 'skipped' && a.source === RESPONDER_SOURCE)) console.error(`responder: ${response.dry ? 'would be ' : ''}${response.status}${response.reason ? ` (${response.reason})` : ''}${response.error ? ` (${response.error})` : ''}`);
    if (results.some(r => ['failed', 'pending'].includes(r.status) || r.persistence === 'unverified')) process.exitCode = 1;
    return;
  }
  throw new Error('Unknown alerts command');
}

export async function run(argv = []) {
  try { await execute(argv); }
  catch (error) {
    const messages = { status: 'Could not read alert status.', acknowledge: 'Could not acknowledge the alert receipt.',
      incidents: 'Could not read incident inbox.', incident: 'Could not read incident details.',
      'review-incident': 'Could not mark the incident reviewed.' };
    const message = Object.hasOwn(messages, argv[3]) ? messages[argv[3]] : error.message;
    if (argv.includes('--json')) console.log(JSON.stringify({ ok: false, error: message }));
    else console.error(message);
    process.exitCode = 1;
  }
}

export default run;
