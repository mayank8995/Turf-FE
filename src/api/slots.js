import { http, unwrap } from "./client.js";
import { normalizeBooking } from "./bookings.js";

/**
 * GET /turfs/:id/slots?date=YYYY-MM-DD
 * Slots come with their rain chance. If the weather API is slow or down the backend
 * still answers (after a short timeout) with weather.available = false and rainChance = null.
 *
 * @returns {Promise<{
 *   date: string, timezone: string, rainWarningThreshold: number,
 *   weather: { available: boolean, reason?: string },
 *   slots: Array<{ startTime: string, endTime: string, status: 'free'|'booked'|'past',
 *                  price: number, rainChance: number|null, rainWarning: boolean }>
 * }>}
 */
export async function getSlots(turfId, date, { signal } = {}) {
  const d = unwrap(
    await http.get(`/turfs/${turfId}/slots`, { params: { date }, signal }),
  );
  return {
    date: d.date,
    timezone: d.timezone,
    rainWarningThreshold: d.rainWarningThreshold ?? 60,
    weather: d.weather ?? { available: false },
    slots: (d.slots ?? []).map((s) => ({
      startTime: s.startTime,
      endTime: s.endTime,
      status: s.status,
      price: s.price,
      rainChance: s.rainChance ?? null,
      rainWarning: Boolean(s.rainWarning),
    })),
  };
}

/**
 * POST /turfs/:id/bookings
 * Errors (ApiError.code):
 *  - SLOT_TAKEN (409): someone else booked it first
 *  - RAIN_RISK_UNACKNOWLEDGED (409): rain chance is above the threshold; details.rainChance has it.
 *    Retry with acknowledgeRainRisk: true once the user has seen the warning.
 */
export async function bookSlot(
  turfId,
  { date, startTime, acknowledgeRainRisk = false },
) {
  const res = await http.post(`/turfs/${turfId}/bookings`, {
    date,
    startTime,
    acknowledgeRainRisk,
  });
  return {
    booking: normalizeBooking(unwrap(res)),
    warning: res.data?.warning ?? null,
  };
}
