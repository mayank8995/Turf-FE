import { RAIN_WARNING_THRESHOLD } from '../config.js';

/** Fallback "high chance of rain" %; the slots response sends Turf-BE's actual value. */
export const RAIN_WARN_THRESHOLD = RAIN_WARNING_THRESHOLD;

export function rainLevel(pct, threshold = RAIN_WARN_THRESHOLD) {
  if (pct == null) return 'unknown';
  if (pct > threshold) return 'high';
  if (pct >= 30) return 'medium';
  return 'low';
}

/** Turf-BE `weather.reason` codes (see its weather.service.js) → words. */
export function weatherReasonText(reason) {
  switch (reason) {
    case 'outside_forecast_range':
      return "There's no forecast for this date yet.";
    case 'timeout':
      return 'The weather service is slow right now.';
    default:
      return 'The rain forecast is unavailable right now.';
  }
}
