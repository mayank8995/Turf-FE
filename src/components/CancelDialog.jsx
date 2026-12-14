import { useCallback, useEffect, useRef, useState } from 'react';
import { cancelBooking, getRefundQuote } from '../api';
import { formatDateLong, formatPrice, formatTimeRange } from '../lib/format.js';
import { REFUND_POLICY } from '../config.js';

const { fullRefundHours: H, lateCancelPercent: LATE, rainThreshold: RAIN } = REFUND_POLICY;

function reasonText(q) {
  switch (q.reason) {
    case 'EARLY_CANCELLATION':
      return `You're cancelling ${H}+ hours before the slot, so you get a full refund.`;
    case 'RAIN_CHECK':
      return `Rain check: there's a ${q.rainChance}% chance of rain, so you get a full refund even though it's under ${H} hours to go.`;
    default:
      return q.rainChance == null
        ? `Under ${H} hours to go, so the refund is ${q.refundPercent}%. We couldn't check the rain forecast; if rain turns out to be likely, try again for a full refund.`
        : `Under ${H} hours to go and the chance of rain is ${q.rainChance}% (a full rain-check refund needs over ${RAIN}%), so the refund is ${q.refundPercent}%.`;
  }
}

/**
 * Shows exactly what the player gets back before they cancel.
 * The server recomputes the refund on confirm; if it changed, we show the new amount
 * and ask again rather than refunding something different from what was shown.
 */
export default function CancelDialog({ booking, turfName, onCancelled, onClose }) {
  const ref = useRef(null);
  const [quote, setQuote] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const fetchQuote = useCallback(
    () =>
      getRefundQuote(booking.id)
        .then((q) => {
          setQuote(q);
          setLoadError('');
        })
        .catch((err) => setLoadError(err.message)),
    [booking.id],
  );

  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    fetchQuote();
    return () => dialog.close();
  }, [fetchQuote]);

  function recheck() {
    setRefreshing(true);
    fetchQuote().finally(() => setRefreshing(false));
  }

  async function confirm() {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const { booking: updated } = await cancelBooking(booking.id, quote.refundAmount);
      onCancelled(updated);
    } catch (err) {
      if (err.code === 'REFUND_CHANGED' && err.details) {
        setQuote(err.details);
        setNotice('Your refund amount has changed since you opened this. Please check the new amount.');
      } else {
        setError(err.message);
      }
      setBusy(false);
    }
  }

  const rainUnknownLate = quote?.reason === 'LATE_CANCELLATION' && quote.rainChance == null;

  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-labelledby="cancel-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
    >
      <h2 id="cancel-title">Cancel booking?</h2>

      <dl className="summary">
        <div>
          <dt>Turf</dt>
          <dd>{turfName}</dd>
        </div>
        <div>
          <dt>When</dt>
          <dd>
            {formatDateLong(booking.date)}, {formatTimeRange(booking.startTime, booking.endTime)}
          </dd>
        </div>
        <div>
          <dt>You paid</dt>
          <dd>{formatPrice(booking.amount)}</dd>
        </div>
      </dl>

      {!quote && !loadError && <p className="rain-note muted">Working out your refund…</p>}
      {loadError && <div className="alert alert-error">{loadError}</div>}

      {quote && (
        <div className={`refund-box refund-${quote.refundPercent === 100 ? 'full' : 'partial'}`}>
          <div className="refund-head">
            <span>You'll get back</span>
            {quote.reason === 'RAIN_CHECK' && <span className="rain-check-badge">☔ Rain check</span>}
          </div>
          <div className="refund-amount">
            {formatPrice(quote.refundAmount)} <span>({quote.refundPercent}%)</span>
          </div>
          <p className="refund-reason">{reasonText(quote)}</p>
          {quote.rainSource === 'forecast_at_booking' && (
            <p className="refund-reason muted">
              The live forecast isn't available right now, so we used the forecast from when you booked.
            </p>
          )}
          {rainUnknownLate && (
            <button className="link-btn small" onClick={recheck} disabled={refreshing}>
              {refreshing ? 'Checking…' : 'Check the forecast again'}
            </button>
          )}
        </div>
      )}

      {notice && (
        <div className="alert alert-warn" role="alert">
          {notice}
        </div>
      )}
      {error && <div className="alert alert-error">{error}</div>}

      <details className="policy small">
        <summary>Refund policy</summary>
        <ul>
          <li>Cancel {H} hours or more before your slot: 100% refund.</li>
          <li>
            Cancel less than {H} hours before: {LATE}% refund.
          </li>
          <li>
            <strong>Rain check:</strong> if there's over a {RAIN}% chance of rain for your slot, you get 100% back
            even within {H} hours.
          </li>
          <li>Slots that have already started can't be cancelled.</li>
        </ul>
        <p className="muted">Demo: no real payment is taken or refunded.</p>
      </details>

      <div className="dialog-actions">
        <button className="btn btn-ghost" onClick={onClose} disabled={busy}>
          Keep booking
        </button>
        {quote && (
          <button className="btn btn-danger" onClick={confirm} disabled={busy || refreshing}>
            {busy ? 'Cancelling…' : `Cancel & refund ${formatPrice(quote.refundAmount)}`}
          </button>
        )}
      </div>
    </dialog>
  );
}
