/** Resolve credentials through the Auth owner. */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
function invoke(args, { env = process.env, run = spawnSync, input, cwd } = {}) {
  const binary = env.TOTAL_RECALL_BIN || 'total-recall';
  const script = binary.endsWith('.mjs');
  const result = run(script ? process.execPath : binary, [...(script ? [binary] : []), 'auth', 'secret', ...args], {
    env, input, cwd, encoding: 'utf8', timeout: 30000, maxBuffer: 1024 * 1024,
  });
  if (result.error || result.status !== 0) throw new Error('Auth credential operation failed; unlock and check the selected auth store');
  return result.stdout;
}
export function readAuthSecret(key, options = {}) {
  if (!isAuthReference(key)) throw new Error('Invalid credential reference');
  let result;
  try { result = JSON.parse(invoke(['get', key, '--json'], options)); }
  catch (error) { throw new Error('Auth credential read failed', { cause: error }); }
  if (result?.found === false) return '';
  if (result?.found !== true || typeof result.value !== 'string') throw new Error('Invalid auth credential response');
  return result.value;
}
export const isAuthReference = key => typeof key === 'string' && /^[A-Z][A-Z0-9_]*$/.test(key);

export async function readHostedAuthSecret(key, { cwd = process.cwd() } = {}) {
  if (!isAuthReference(key)) throw new Error('Invalid credential reference');
  const { nativeHostRoot } = await import('./ssss-store.mjs');
  const hostModule = relative => import(pathToFileURL(path.join(nativeHostRoot, relative)));
  const [{ loadPluginModule }, { detectProjectBrain }, { ensureProjectId }] = await Promise.all([
    hostModule('src/core/plugin-runtime.mjs'),
    hostModule('src/cli/agent-dir.mjs'),
    hostModule('src/core/project-id.mjs'),
  ]);
  const options = { activeRequired: true, projectRoot: cwd };
  const [{ getSecret, resolveSecretKey }, { hostSecretsBrainDir }] = await Promise.all([
    loadPluginModule('auth', 'secrets-store', options),
    loadPluginModule('auth', 'host-secrets-store', options),
  ]);
  const project = detectProjectBrain(cwd);
  const repo = project ? path.basename(project.projectRoot || path.dirname(path.dirname(project.agentDir))) : null;
  const projectId = project ? ensureProjectId(project.brainDir).project_id : null;
  const brain = hostSecretsBrainDir();
  const resolved = await resolveSecretKey(brain, key, repo);
  const result = await getSecret(brain, resolved, {
    action: 'get', actor: 'operator-alerts', project_id: projectId, requireReady: true,
  });
  if (result?.found === false) return '';
  if (result?.found !== true || typeof result.value !== 'string') throw new Error('Invalid auth credential response');
  return result.value;
}

export function writeAuthSecret(key, value, options = {}) {
  if (!isAuthReference(key) || typeof value !== 'string' || !value) throw new Error('Credential reference and value required');
  invoke(['set', key, '--stdin'], { ...options, input: value });
  if (readAuthSecret(key, options) !== value) throw new Error('Auth credential readback failed');
  return { saved: true, secretKey: key };
}
