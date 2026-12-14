// Values that must match the Turf-BE backend (D:/Personal/Turf-BE, see its .env / src/config/env.js).
// The backend doesn't expose these over the API, so if you change one there, change it here too
// (or set the VITE_ variable in frontend/.env).

/** Turf-BE APP_TIMEZONE: "today", slot times and "has this slot started" are all in this zone. */
export const APP_TIMEZONE = import.meta.env.VITE_APP_TIMEZONE || 'Asia/Kolkata';

/** Turf-BE refund settings. Used only for explanatory text; refund amounts always come from the backend. */
export const REFUND_POLICY = {
  fullRefundHours: Number(import.meta.env.VITE_FULL_REFUND_HOURS ?? 24), // FULL_REFUND_HOURS
  lateCancelPercent: Number(import.meta.env.VITE_LATE_CANCEL_REFUND_PERCENT ?? 50), // LATE_CANCEL_REFUND_PERCENT
  rainThreshold: Number(import.meta.env.VITE_RAIN_REFUND_THRESHOLD ?? 60), // RAIN_REFUND_THRESHOLD
};

/**
 * Turf-BE RAIN_WARNING_THRESHOLD. Fallback only: the slots response includes the real value
 * (rainWarningThreshold), which always wins.
 */
export const RAIN_WARNING_THRESHOLD = Number(import.meta.env.VITE_RAIN_WARNING_THRESHOLD ?? 60);

/** Turf-BE weather.forecastDays (Open-Meteo horizon). We show 14 days so each has a forecast. */
export const BOOKABLE_DAYS = 14;
