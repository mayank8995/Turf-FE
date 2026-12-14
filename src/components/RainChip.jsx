import { rainLevel } from '../lib/weather.js';

function Drop() {
  return (
    <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
      <path d="M8 1.5C8 1.5 3 7.2 3 10.2a5 5 0 0 0 10 0C13 7.2 8 1.5 8 1.5z" fill="currentColor" />
    </svg>
  );
}

/** Small rain-chance indicator. `pct` null = forecast unavailable. */
export default function RainChip({ pct, threshold }) {
  if (pct == null) {
    return (
      <span className="rain rain-unknown" title="Rain forecast unavailable">
        <Drop /> –
      </span>
    );
  }
  return (
    <span className={`rain rain-${rainLevel(pct, threshold)}`} title={`${pct}% chance of rain`}>
      <Drop /> {pct}%
    </span>
  );
}
