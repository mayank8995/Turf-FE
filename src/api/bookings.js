import { http, unwrap } from './client.js';

export const ACTIVE_STATUSES = ['pending', 'confirmed'];

export function normalizeBooking(b) {
  return {
    id: String(b._id),
    turfId: String(b.turf?._id ?? b.turf),
    date: b.date, // "YYYY-MM-DD", turf-local
    startTime: b.startTime, // "HH:mm"
    endTime: b.endTime,
    amount: b.amount,
    status: b.status, // pending | confirmed | cancelled | completed
    rainAtBooking: b.weatherAtBooking?.rainChance ?? null,
    cancelledAt: b.cancelledAt ?? null,
    refund: b.refund?.amount != null
      ? {
          percent: b.refund.percent,
          amount: b.refund.amount,
          reason: b.refund.reason, // EARLY_CANCELLATION | RAIN_CHECK | LATE_CANCELLATION
          rainChance: b.refund.rainChance ?? null,
        }
      : null,
    createdAt: b.createdAt,
  };
}

/** GET /bookings: the logged-in user's bookings, newest first. */
export async function listMyBookings({ status } = {}) {
  const params = status ? { status } : {};
  return (unwrap(await http.get('/bookings', { params })) ?? []).map(normalizeBooking);
}

/**
 * GET /bookings/:id/refund-quote: what the user gets back if they cancel now.
 * Errors: SLOT_STARTED (400), BOOKING_NOT_ACTIVE (409).
 *
 * @returns {Promise<{ amountPaid: number, refundPercent: number, refundAmount: number,
 *   reason: 'EARLY_CANCELLATION'|'RAIN_CHECK'|'LATE_CANCELLATION', message: string,
 *   hoursUntilStart: number, rainChance: number|null,
 *   rainSource: 'live_forecast'|'forecast_at_booking'|'unavailable'|'not_needed' }>}
 */
export async function getRefundQuote(bookingId) {
  return unwrap(await http.get(`/bookings/${bookingId}/refund-quote`));
}

/**
 * POST /bookings/:id/cancel: send back the refund amount the user was shown.
 * If it changed meanwhile: ApiError code REFUND_CHANGED (409) with the new quote in `details`.
 */
export async function cancelBooking(bookingId, expectedRefundAmount) {
  const res = await http.post(`/bookings/${bookingId}/cancel`, { expectedRefundAmount });
  return { booking: normalizeBooking(unwrap(res)), message: res.data?.message ?? '' };
}
