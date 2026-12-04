import { createHash, randomUUID } from 'node:crypto';
import path from 'node:path';
import { PluginStateStore, listPluginStates } from './ssss-store.mjs';

const plugin = 'operator-alerts';
const key = parts => createHash('sha256').update(JSON.stringify(parts)).digest('hex');
const conflict = error => error.message.includes('version conflict');

function ownerIsAlive(pid) {
  if (!Number.isSafeInteger(pid) || pid < 1) return false;
  try { process.kill(pid, 0); return true; }
  catch (error) { if (error.code === 'ESRCH') return false; if (error.code === 'EPERM') return true; throw error; }
}

export function dispatchJournal(home, ledger, readRows) {
  const directory = path.join(home, 'reservations');
  const open = hash => new PluginStateStore(path.join(directory, hash + '.json'), plugin);
  const current = ({ source, event_id, channel }) => open(key([source, event_id, channel]));
  const legacy = ({ event_id, channel }) => open(key([event_id, channel]));

  async function project(row) {
    if (row && !readRows().some(entry => entry.attempt_id === row.attempt_id)) {
      await ledger.appendInProcess(row, { idempotencyKey: row.attempt_id });
    }
  }

  function pending(record) {
    const interrupted = record.status !== 'reserved' || !ownerIsAlive(record.pid);
    return interrupted
      ? { status: 'pending', outcome: 'unknown', error: 'Prior submission requires reconciliation' }
      : { status: 'pending', error: 'Another submission reserved this event' };
  }

  return {
    async reserve(base) {
      const store = current(base);
      const existing = store.read(null);
      const previous = existing || legacy(base).read(null);
      if (previous) {
        await project(previous.receipt);
        if (previous.status === 'accepted') return { status: 'duplicate' };
        if (previous.status !== 'retryable') return pending(previous);
      }
      const attempt = { ...base, status: 'reserved', attempt_id: randomUUID(), pid: process.pid };
      try { await store.writeInProcess(attempt); }
      catch (error) {
        if (conflict(error)) return { status: 'pending', error: 'Another submission reserved this event' };
        throw error;
      }
      return {
        async finish(row, status) {
          const receipt = { ...row, attempt_id: attempt.attempt_id };
          await store.writeInProcess({ ...attempt, status, receipt });
          await project(receipt);
        },
      };
    },
    async reconcile(base, { outcome, evidence, providerId } = {}) {
      let store = current(base);
      let record = store.read(null);
      // Earlier versions used a source-less key. Only its recorded source, or the
      // source-less caller when provenance is absent, can resolve a legacy entry.
      if (!record) {
        store = legacy(base);
        record = store.read(null);
        if (record && (record.source ?? '') !== base.source) record = null;
      }
      if (!record) throw new Error('Unknown dispatch reservation.');
      await project(record.receipt);
      if (!outcome) {
        const state = record.status === 'reserved' ? pending(record) : { status: record.status };
        return { ...base, ...state, ...(record.receipt ? { receipt: record.receipt } : {}) };
      }
      if (record.resolution) {
        if (record.resolution.outcome === outcome && record.resolution.evidence === evidence &&
            record.resolution.providerId === providerId) return record.receipt;
        throw new Error('This submission already has a recorded resolution.');
      }
      if (record.status === 'reserved' && ownerIsAlive(record.pid)) throw new Error('The submission is still in progress.');
      if (!['reserved', 'unknown'].includes(record.status)) throw new Error('This submission has a definitive outcome.');
      if (outcome === 'rejected' && record.receipt?.accepted) throw new Error('This submission has evidence of partial acceptance.');
      const receipt = {
        ...base, ...(record.incident_id ? { incident_id: record.incident_id } : {}),
        owner: record.owner ?? null, at: new Date().toISOString(), attempt_id: randomUUID(),
        status: outcome === 'accepted' ? 'accepted' : 'failed', outcome, accepted: outcome === 'accepted',
        ...(providerId ? { provider_id: providerId } : {}),
        reconciles_attempt: record.attempt_id ?? null, evidence,
      };
      try {
        await store.writeInProcess({ ...record, status: outcome === 'accepted' ? 'accepted' : 'retryable',
          receipt, resolution: { outcome, evidence, providerId } });
      } catch (error) {
        if (!conflict(error)) throw error;
        throw new Error('The dispatch reservation changed. Read it before reconciling again.');
      }
      await project(receipt);
      return receipt;
    },
    unprojected(rows) {
      const ids = new Set(rows.map(row => row.attempt_id).filter(Boolean));
      return listPluginStates(directory, plugin).flatMap(({ value: record }) => {
        if (!record?.attempt_id) return [];
        if (record.receipt) return ids.has(record.receipt.attempt_id) ? [] : [record.receipt];
        const { channel, source, owner, at } = record;
        return record.status === 'reserved' ? [{ channel, source, owner, at, ...pending(record) }] : [];
      });
    },
  };
}
