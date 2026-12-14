import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ACTIVE_STATUSES, listMyBookings, listTurfs } from '../api';
import { formatDateLong, formatPrice, formatTimeRange, hasStarted, nowInTimezone } from '../lib/format.js';
import RainChip from '../components/RainChip.jsx';
import CancelDialog from '../components/CancelDialog.jsx';

const REASON_LABEL = {
  EARLY_CANCELLATION: 'cancelled 24h+ ahead',
  LATE_CANCELLATION: 'cancelled under 24h ahead',
  RAIN_CHECK: 'rain check',
};

export default function MyBookingsPage() {
  // Same clock and timezone Turf-BE uses to decide whether a slot has started.
  const [now] = useState(() => nowInTimezone());
  const [state, setState] = useState({ loading: true, bookings: [], turfs: new Map(), error: '' });
  const [cancelling, setCancelling] = useState(null); // booking being cancelled
  const [flash, setFlash] = useState('');

  useEffect(() => {
    // Bookings only carry a turf id, so load turfs alongside for names and addresses.
    Promise.all([listMyBookings(), listTurfs().catch(() => [])])
      .then(([bookings, turfs]) =>
        setState({ loading: false, bookings, turfs: new Map(turfs.map((t) => [t.id, t])), error: '' }),
      )
      .catch((err) => setState({ loading: false, bookings: [], turfs: new Map(), error: err.message }));
  }, []);

  const started = (b) => hasStarted(b.date, b.startTime, now);
  const active = state.bookings.filter((b) => ACTIVE_STATUSES.includes(b.status));
  const upcoming = active.filter((b) => !started(b)).reverse(); // soonest first
  const past = [
    ...active.filter(started),
    ...state.bookings.filter((b) => b.status === 'completed'),
  ];
  const cancelled = state.bookings.filter((b) => b.status === 'cancelled');

  const turfName = (b) => state.turfs.get(b.turfId)?.name ?? 'Turf (no longer listed)';

  function handleCancelled(updated) {
    setState((s) => ({ ...s, bookings: s.bookings.map((b) => (b.id === updated.id ? updated : b)) }));
    setCancelling(null);
    setFlash(
      `Booking cancelled. ${formatPrice(updated.refund?.amount)} (${updated.refund?.percent}%) will be refunded. (Demo: no real payment.)`,
    );
  }

  const listProps = { turfs: state.turfs, turfName };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>My bookings</h1>
          <p className="muted">Slots you've booked.</p>
        </div>
      </div>

      {flash && (
        <div className="alert alert-success" role="status">
          {flash}
        </div>
      )}
      {state.error && <div className="alert alert-error">{state.error}</div>}

      {state.loading ? (
        <p className="muted">Loading…</p>
      ) : state.bookings.length === 0 && !state.error ? (
        <div className="empty">
          <p>You haven't booked any slots yet.</p>
          <Link to="/" className="btn btn-primary">
            Find a turf
          </Link>
        </div>
      ) : (
        <>
          <BookingList
            {...listProps}
            title="Upcoming"
            bookings={upcoming}
            onCancel={(b) => {
              setFlash('');
              setCancelling(b);
            }}
            empty="No upcoming bookings."
          />
          <BookingList {...listProps} title="Past" bookings={past} />
          <BookingList {...listProps} title="Cancelled" bookings={cancelled} />
        </>
      )}

      {cancelling && (
        <CancelDialog
          booking={cancelling}
          turfName={turfName(cancelling)}
          onCancelled={handleCancelled}
          onClose={() => setCancelling(null)}
        />
      )}
    </>
  );
}

function BookingList({ title, bookings, onCancel, empty, turfs, turfName }) {
  if (bookings.length === 0 && !empty) return null;
  return (
    <section className="booking-section">
      <h2 className="section-title">{title}</h2>
      {bookings.length === 0 ? (
        <p className="muted">{empty}</p>
      ) : (
        <ul className="booking-list">
          {bookings.map((b) => {
            const turf = turfs.get(b.turfId);
            return (
              <li key={b.id} className={`card booking-row${b.status === 'cancelled' ? ' is-cancelled' : ''}`}>
                <div>
                  {turf ? (
                    <Link to={`/turfs/${b.turfId}`} className="booking-turf">
                      {turf.name}
                    </Link>
                  ) : (
                    <span className="booking-turf">{turfName(b)}</span>
                  )}
                  {turf && <div className="muted small">{turf.address}</div>}
                </div>
                <div>
                  <strong>{formatDateLong(b.date)}</strong>
                  <div className="muted small">{formatTimeRange(b.startTime, b.endTime)}</div>
                </div>
                <div className="booking-right">
                  {b.status === 'cancelled' ? (
                    <>
                      <span className="status-pill">Cancelled</span>
                      {b.refund && (
                        <>
                          <span className="small">
                            Refunded <strong>{formatPrice(b.refund.amount)}</strong> of {formatPrice(b.amount)}
                          </span>
                          <span className="small muted">
                            {b.refund.percent}% · {REASON_LABEL[b.refund.reason] ?? ''}
                            {b.refund.reason === 'RAIN_CHECK' &&
                              b.refund.rainChance != null &&
                              ` (${b.refund.rainChance}% rain)`}
                          </span>
                        </>
                      )}
                    </>
                  ) : (
                    <>
                      <strong>{formatPrice(b.amount)}</strong>
                      {b.rainAtBooking != null && (
                        <span className="small muted">
                          Forecast when booked <RainChip pct={b.rainAtBooking} />
                        </span>
                      )}
                      {onCancel && (
                        <button className="btn btn-ghost btn-sm danger-text" onClick={() => onCancel(b)}>
                          Cancel booking
                        </button>
                      )}
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
