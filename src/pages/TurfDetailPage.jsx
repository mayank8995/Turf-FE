import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ACTIVE_STATUSES, bookSlot, getSlots, getTurf, listMyBookings } from '../api';
import { useAuth } from '../lib/AuthContext.jsx';
import {
  formatDateLong,
  formatPrice,
  formatTimeRange,
  mapLink,
  parseDate,
  toDateStr,
  LOCALE,
  nowInTimezone,
} from '../lib/format.js';
import { BOOKABLE_DAYS } from '../config.js';
import { rainLevel, weatherReasonText, RAIN_WARN_THRESHOLD } from '../lib/weather.js';
import RainChip from '../components/RainChip.jsx';
import BookingDialog from '../components/BookingDialog.jsx';
import { SportBadges } from '../components/TurfCard.jsx';

const STATUS_LABEL = { free: 'Available', booked: 'Booked', mine: 'Your booking', past: 'Passed' };

function buildDates(today) {
  const start = parseDate(today);
  return Array.from({ length: BOOKABLE_DAYS }, (_, i) => {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    return {
      value: toDateStr(d),
      top: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.toLocaleDateString(LOCALE, { weekday: 'short' }),
      bottom: d.toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' }),
    };
  });
}

export default function TurfDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // "Today" in the turfs' timezone (Turf-BE APP_TIMEZONE), not the browser's.
  const [today] = useState(() => nowInTimezone().date);
  const [turf, setTurf] = useState({ loading: true, data: null, error: '' });
  const [date, setDate] = useState(today);
  const [reload, setReload] = useState(0);
  const [day, setDay] = useState({ key: null, data: null, mine: new Set(), error: '' });
  const [picked, setPicked] = useState(null); // slot being booked
  const [flash, setFlash] = useState(null); // { type: 'success' | 'error', text }

  useEffect(() => {
    getTurf(id)
      .then((data) => setTurf({ loading: false, data, error: '' }))
      .catch((err) => setTurf({ loading: false, data: null, error: err.message }));
  }, [id]);

  // Slots (with rain chance) for the chosen day, plus which of them are the player's own.
  const dayKey = `${date}|${reload}|${user?.id ?? ''}`;
  useEffect(() => {
    let cancelled = false;
    const mineRequest = user
      ? listMyBookings().catch(() => []) // "your booking" labels are a nice-to-have
      : Promise.resolve([]);
    Promise.all([getSlots(id, date), mineRequest])
      .then(([data, bookings]) => {
        if (cancelled) return;
        const mine = new Set(
          bookings
            .filter((b) => b.turfId === id && b.date === date && ACTIVE_STATUSES.includes(b.status))
            .map((b) => b.startTime),
        );
        setDay({ key: dayKey, data, mine, error: '' });
      })
      .catch((err) => !cancelled && setDay({ key: dayKey, data: null, mine: new Set(), error: err.message }));
    return () => {
      cancelled = true;
    };
  }, [id, date, dayKey, user]);

  // Others may book while this tab sits in the background: refresh when the player comes back.
  useEffect(() => {
    const onVisible = () => document.visibilityState === 'visible' && setReload((r) => r + 1);
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  const dates = useMemo(() => buildDates(today), [today]);

  if (turf.loading) return <p className="muted">Loading…</p>;
  if (turf.error) {
    return (
      <div className="empty">
        <p>{turf.error}</p>
        <Link to="/">Back to all turfs</Link>
      </div>
    );
  }

  const t = turf.data;
  const loading = day.key !== dayKey;
  const threshold = day.data?.rainWarningThreshold ?? RAIN_WARN_THRESHOLD;
  const weather = day.data?.weather ?? { available: false };
  const slots = (day.data?.slots ?? []).map((s) =>
    s.status === 'booked' && day.mine.has(s.startTime) ? { ...s, status: 'mine' } : s,
  );
  const freeCount = slots.filter((s) => s.status === 'free').length;

  function pickSlot(slot) {
    if (slot.status !== 'free') return;
    if (!user) {
      navigate('/login', { state: { from: location.pathname } });
      return;
    }
    setFlash(null);
    setPicked(slot);
  }

  async function confirmBooking(acknowledgeRainRisk) {
    try {
      await bookSlot(t.id, { date, startTime: picked.startTime, acknowledgeRainRisk });
    } catch (err) {
      if (err.code === 'SLOT_TAKEN') {
        // Lost the race: another player got this slot a moment earlier.
        setPicked(null);
        setFlash({
          type: 'error',
          text: `Sorry, ${formatTimeRange(picked.startTime, picked.endTime)} was just booked by someone else. Please pick another slot.`,
        });
        setReload((r) => r + 1);
        return;
      }
      throw err; // the dialog shows it (or switches to the rain warning)
    }
    setFlash({
      type: 'success',
      text: `Booked! ${formatTimeRange(picked.startTime, picked.endTime)} on ${formatDateLong(date)}.`,
    });
    setPicked(null);
    setReload((r) => r + 1);
  }

  return (
    <>
      <Link to="/" className="back-link">
        ← All turfs
      </Link>

      <section className="card turf-hero">
        <div className="turf-card-head">
          <div>
            <h1>{t.name}</h1>
            <p className="turf-address">
              {t.address}
              {t.city && !t.address.toLowerCase().includes(t.city.toLowerCase()) && `, ${t.city}`}
            </p>
          </div>
          <SportBadges sports={t.sports} />
        </div>
        <div className="hero-facts">
          <span>
            <strong>{formatPrice(t.pricePerHour)}</strong> <span className="muted">/ hour</span>
          </span>
          <span>
            Open <strong>{formatTimeRange(t.openingTime, t.closingTime)}</strong>
          </span>
          {t.lat != null && (
            <a href={mapLink(t.lat, t.lng)} target="_blank" rel="noreferrer">
              View on map ↗
            </a>
          )}
          {user?.id === t.ownerId && (
            <span className="push-right row-tight">
              <Link to={`/turfs/${t.id}/promote`} className="btn btn-fb btn-sm">
                <span aria-hidden="true">📣</span> Promote on Facebook
              </Link>
              <Link to={`/turfs/${t.id}/edit`} className="btn btn-secondary btn-sm">
                Edit turf
              </Link>
            </span>
          )}
        </div>
      </section>

      <h2 className="section-title">Book a slot</h2>

      <div className="date-strip" role="tablist" aria-label="Choose a date">
        {dates.map((d) => (
          <button
            key={d.value}
            role="tab"
            aria-selected={d.value === date}
            className={`date-chip${d.value === date ? ' active' : ''}`}
            onClick={() => {
              setDate(d.value);
              setFlash(null);
            }}
          >
            <span>{d.top}</span>
            <strong>{d.bottom}</strong>
          </button>
        ))}
      </div>

      {flash && (
        <div className={`alert alert-${flash.type}`} role={flash.type === 'error' ? 'alert' : 'status'}>
          {flash.text} {flash.type === 'success' && <Link to="/my-bookings">See my bookings</Link>}
        </div>
      )}

      <div className="slots-meta">
        <span className="muted small">
          {loading && !day.data ? 'Loading slots…' : `${freeCount} of ${slots.length} slots available`}
        </span>
        {day.data &&
          (weather.available ? (
            <span className="muted small">Rain forecast by Open-Meteo</span>
          ) : (
            <span className="weather-off small">
              {weatherReasonText(weather.reason)} You can still book.{' '}
              <button className="link-btn" onClick={() => setReload((r) => r + 1)}>
                Try again
              </button>
            </span>
          ))}
      </div>

      {day.error && <div className="alert alert-error">{day.error}</div>}

      <div className={`slot-grid${loading ? ' is-loading' : ''}`}>
        {slots.map((slot) => {
          const risky = slot.status === 'free' && rainLevel(slot.rainChance, threshold) === 'high';
          return (
            <button
              key={slot.startTime}
              className={`slot slot-${slot.status}${risky ? ' slot-risky' : ''}`}
              disabled={slot.status !== 'free'}
              onClick={() => pickSlot(slot)}
              aria-label={`${formatTimeRange(slot.startTime, slot.endTime)}, ${STATUS_LABEL[slot.status]}${
                slot.rainChance != null ? `, ${slot.rainChance}% chance of rain` : ''
              }`}
            >
              <span className="slot-time">{formatTimeRange(slot.startTime, slot.endTime)}</span>
              <span className="slot-status">{STATUS_LABEL[slot.status]}</span>
              <RainChip pct={slot.rainChance} threshold={threshold} />
            </button>
          );
        })}
      </div>

      {!loading && slots.length > 0 && (
        <p className="legend muted small">
          Rain chance per hour: <span className="rain rain-low">low</span>{' '}
          <span className="rain rain-medium">30–{threshold}%</span>{' '}
          <span className="rain rain-high">over {threshold}%</span>
          {!user && (
            <>
              {' '}
              · <Link to="/login" state={{ from: location.pathname }}>Log in</Link> to book.
            </>
          )}
        </p>
      )}

      {picked && (
        <BookingDialog
          turf={t}
          date={date}
          slot={picked}
          threshold={threshold}
          weather={weather}
          onConfirm={confirmBooking}
          onClose={() => setPicked(null)}
        />
      )}
    </>
  );
}
