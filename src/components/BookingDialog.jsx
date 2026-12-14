import { useEffect, useRef, useState } from 'react';
import { formatDateLong, formatPrice, formatTimeRange } from '../lib/format.js';
import { weatherReasonText } from '../lib/weather.js';

/**
 * Confirms a booking. Shows the slot's rain chance, warns when it's above the threshold,
 * and still lets the player book when the forecast is unavailable.
 *
 * `onConfirm(acknowledgeRainRisk)` books the slot. If the server says the rain risk
 * wasn't acknowledged (forecast changed since the grid loaded), we switch to the
 * warning with the server's number and ask again.
 */
export default function BookingDialog({ turf, date, slot, threshold, weather, onConfirm, onClose }) {
  const ref = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [serverRain, setServerRain] = useState(null);

  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const pct = serverRain ?? slot.rainChance;
  const highRain = pct != null && pct > threshold;

  async function confirm() {
    setBusy(true);
    setError('');
    try {
      await onConfirm(highRain);
    } catch (err) {
      if (err.code === 'RAIN_RISK_UNACKNOWLEDGED') {
        setServerRain(err.details?.rainChance ?? threshold + 1);
      } else {
        setError(err.message);
      }
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-labelledby="booking-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
    >
      <h2 id="booking-title">{highRain ? 'Rain is likely for this slot' : 'Confirm booking'}</h2>

      <dl className="summary">
        <div>
          <dt>Turf</dt>
          <dd>{turf.name}</dd>
        </div>
        <div>
          <dt>Date</dt>
          <dd>{formatDateLong(date)}</dd>
        </div>
        <div>
          <dt>Time</dt>
          <dd>{formatTimeRange(slot.startTime, slot.endTime)}</dd>
        </div>
        <div>
          <dt>Price</dt>
          <dd>{formatPrice(slot.price ?? turf.pricePerHour)}</dd>
        </div>
      </dl>

      {pct == null && (
        <div className="alert alert-info">
          {weather.available ? "There's no rain forecast for this hour." : weatherReasonText(weather.reason)} You can
          still book this slot.
        </div>
      )}
      {pct != null &&
        (highRain ? (
          <div className="alert alert-warn" role="alert">
            <strong>{pct}% chance of rain</strong> during this hour. Your game may be rained out. You might want
            to pick a drier slot, or book anyway if you're happy to take the chance.
          </div>
        ) : (
          <p className="rain-note">
            Chance of rain: <strong>{pct}%</strong>
          </p>
        ))}

      {error && <div className="alert alert-error">{error}</div>}

      <div className="dialog-actions">
        <button className="btn btn-ghost" onClick={onClose} disabled={busy}>
          {highRain ? 'Pick another slot' : 'Cancel'}
        </button>
        <button className={`btn ${highRain ? 'btn-warn' : 'btn-primary'}`} onClick={confirm} disabled={busy}>
          {busy ? 'Booking…' : highRain ? 'Book anyway' : 'Confirm booking'}
        </button>
      </div>
    </dialog>
  );
}
