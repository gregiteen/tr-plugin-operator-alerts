import { test } from 'vitest';
import assert from 'node:assert/strict';
import { readAuthSecret, writeAuthSecret } from './auth-client.mjs';
test('credentials come only from auth, with explicit command and structured missing response', () => {
  const env = { TOTAL_RECALL_BIN: '/fixture/total-recall.mjs', PROVIDER_API_KEY: 'ambient-must-not-be-used' };
  const calls = [];
  const run = (binary, args, options) => { calls.push({ binary, args, options }); return { status: 0, stdout: JSON.stringify({ found: false }) }; };
  assert.equal(readAuthSecret('PROVIDER_API_KEY', { env, run }), '');
  assert.deepEqual(calls[0].args, ['/fixture/total-recall.mjs', 'auth', 'secret', 'get', 'PROVIDER_API_KEY', '--json']);
});
test('auth failure and malformed response propagate without alternate credentials', () => {
  for (const response of [{ status: 1, stdout: '' }, { status: 0, stdout: 'not-json' }, { status: 0, stdout: '{}' }]) {
    assert.throws(() => readAuthSecret('PROVIDER_API_KEY', { env: { PROVIDER_API_KEY: 'ambient' }, run: () => response }));
  }
});
test('writes use stdin and require exact auth readback', () => {
  const calls = [];
  const run = (_binary, args, options) => { calls.push({ args, options }); return { status: 0, stdout: args.includes('get') ? JSON.stringify({ found: true, value: 'fixture-secret' }) : '' }; };
  assert.equal(writeAuthSecret('PROVIDER_API_KEY', 'fixture-secret', { run }).saved, true);
  assert.equal(calls[0].options.input, 'fixture-secret');
  assert.equal(calls[0].args.includes('fixture-secret'), false);
  assert.throws(() => writeAuthSecret('PROVIDER_API_KEY', 'fixture-secret', { run: () => ({ status: 0, stdout: '{"found":false}' }) }));
});
