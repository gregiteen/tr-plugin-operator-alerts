import { describe, expect, it } from 'vitest';
import { decideDeliveryReservation } from './failure-reservation.mjs';

describe('failure alert reservations', () => {
  const delay = 5 * 60_000;
  const now = Date.parse('2026-12-04T05:00:00Z');

  it('retains the prior provider receipt for an accepted channel', () => {
    expect(decideDeliveryReservation({ status: 'accepted', providerId: 42 }, { retryFailure: true, now }))
      .toEqual({ status: 'duplicate', reason: 'already-accepted', provider_id: 42 });
  });

  it.each(['unknown', 'reserved'])('replays an expired %s only for a failure alert', status => {
    const existing = { status, updatedAt: now - delay };
    expect(decideDeliveryReservation(existing, { now })).toMatchObject({ status: 'pending' });
    expect(decideDeliveryReservation(existing, { retryFailure: true, now })).toEqual({ retryingUncertainDelivery: true });
  });

  it('exposes the next retry while an attempt is active', () => {
    expect(decideDeliveryReservation({ status: 'reserved', updatedAt: now }, { retryFailure: true, now }))
      .toEqual({ status: 'pending', reason: 'reservation-active', retry_at: new Date(now + delay).toISOString() });
  });

  it('uses the persisted timestamp for legacy reservations and does not assume an unknown age', () => {
    const existing = { status: 'reserved' };
    expect(decideDeliveryReservation(existing, { retryFailure: true, now })).toMatchObject({ status: 'pending' });
    expect(decideDeliveryReservation(existing, { retryFailure: true, now, recordedAt: now - delay }))
      .toEqual({ retryingUncertainDelivery: true });
  });

  it('allows an unsent or definitively retryable receipt to proceed', () => {
    expect(decideDeliveryReservation(null)).toEqual({});
    expect(decideDeliveryReservation({ status: 'retryable' })).toEqual({});
  });
});
