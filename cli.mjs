import { sendNotification, loadConfig, readNotificationLedger, setNotificationChannel } from './notify-core.mjs';

const USAGE = `usage:
  total-recall alerts send --title T --message M [--channels os,email,sms,webhook,github] [--event-id ID]
                                  [--severity info|high|critical] [--source S] [--quiet-hours 22-7] [--config file] [--dry-run]
  total-recall alerts test [--channels ...]     dry-run every configured channel
  total-recall alerts config                    show the merged config (secret names only)
  total-recall alerts config set <channel> <JSON>    persist channel settings through SSSS
  total-recall alerts log [--limit N]           recent sends from the ledger`;

function flags(args) {
  const a = { _: [] };
  for (let i = 0; i < args.length; i++) {
    const t = args[i];
    if (t === '--dry-run') a.dry = true;
    else if (t.startsWith('--')) a[t.slice(2)] = args[++i];
    else a._.push(t);
  }
  return a;
}

export async function run(argv = []) {
  const args = Array.isArray(argv) ? argv.slice(3) : [];
  const sub = args[0] || 'help';
  const a = flags(args.slice(1));
  if (sub === 'config' && a._[0] === 'set') { console.log(JSON.stringify(setNotificationChannel(a._[1], JSON.parse(a._[2])))); return; }
  const config = loadConfig(process.cwd(), a.config || null);

  if (sub === 'config') {
    console.log(JSON.stringify(config, null, 2));
    return;
  }
  if (sub === 'log') {
    console.log(readNotificationLedger().slice(-Number(a.limit || 20)).map(row => JSON.stringify(row)).join('\n'));
    return;
  }
  if (sub === 'send' || sub === 'test') {
    const test = sub === 'test';
    if (!test && (!a.title || !a.message)) { console.error(USAGE); process.exitCode = 2; return; }
    const channels = (a.channels || (test ? Object.keys(config).join(',') : 'os')).split(',').filter(Boolean);
    const results = await sendNotification({
      title: a.title || 'Notification test', message: a.message || 'Dry run of every configured channel.',
      channels, eventId: a['event-id'], severity: a.severity, source: a.source,
      dry: test || a.dry, quietHours: a['quiet-hours'], config,
    });
    console.log(JSON.stringify(results, null, 2));
    if (results.some((r) => r.status === 'failed')) process.exitCode = 1;
    return;
  }
  console.log(USAGE);
  if (sub !== 'help') process.exitCode = 2;
}

export default run;
