const retryDelayMs = 5 * 60_000;

/** The send path owns this policy. Only explicit failure alerts replay uncertain deliveries. */
export function decideDeliveryReservation(existing, { retryFailure = false, now = Date.now(), recordedAt } = {}) {
  if (!existing || existing.status === 'retryable') return {};
  if (existing.status === 'accepted') {
    return { status: 'duplicate', reason: 'already-accepted',
      ...(existing.providerId ? { provider_id: existing.providerId } : {}) };
  }

  const priorAt = Number.isFinite(existing.updatedAt) ? existing.updatedAt : recordedAt;
  const retryAt = Number.isFinite(priorAt) ? priorAt + retryDelayMs : null;
  if (retryFailure && ['unknown', 'reserved'].includes(existing.status) && retryAt !== null && now >= retryAt) {
    return { retryingUncertainDelivery: true };
  }
  return { status: 'pending', reason: existing.status === 'reserved' ? 'reservation-active' : 'delivery-outcome-unknown',
    ...(retryFailure && retryAt !== null ? { retry_at: new Date(retryAt).toISOString() } : {}) };
}
