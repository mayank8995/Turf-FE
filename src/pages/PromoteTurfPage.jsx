import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { API_BASE_URL, getTurf, listPromotions, previewPromotion, publishPromotion } from '../api';
import { useAuth } from '../lib/AuthContext.jsx';
import { LOCALE, formatDateLong, formatTimeRange, nowInTimezone, parseDate, toDateStr } from '../lib/format.js';
import RainChip from '../components/RainChip.jsx';

// Turf-BE accepts today up to 6 days ahead (rain forecasts get vague beyond that).
const PROMOTE_DAYS = 7;

function buildDates(today) {
  const start = parseDate(today);
  return Array.from({ length: PROMOTE_DAYS }, (_, i) => {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    return {
      value: toDateStr(d),
      top: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.toLocaleDateString(LOCALE, { weekday: 'short' }),
      bottom: d.toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' }),
    };
  });
}

/** Backend error code → what the owner should know. */
function publishErrorText(err) {
  switch (err.code) {
    case 'META_AUTH_ERROR':
      return "The connection to the Facebook Page has expired. The platform admin needs to reconnect it.";
    case 'META_PERMISSION_ERROR':
      return 'The app is missing a Facebook permission needed to post. The platform admin needs to fix the connection.';
    case 'META_RATE_LIMITED':
      return 'Facebook is limiting how often we can post. Please try again in a few minutes.';
    case 'META_NOT_CONFIGURED':
      return 'Facebook posting is not set up on this server yet.';
    default:
      return err.message;
  }
}

function hostOf(url) {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

/**
 * Facebook's share window: the owner posts it themselves, so the app needs no permissions.
 * It shares the backend's preview link, which shows Facebook the turf name and free slots
 * and sends people on to the booking page (this React app alone shows Facebook a blank card).
 */
function facebookShareUrl(turfId, date) {
  const link = `${API_BASE_URL}/share/turfs/${encodeURIComponent(turfId)}?date=${date}`;
  return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`;
}

/**
 * Copy text right away (synchronously) with a hidden text box. Returns false if the browser
 * refuses. Unlike navigator.clipboard, this is done before a popup can take focus.
 */
function copyTextNow(text) {
  const box = document.createElement('textarea');
  box.value = text;
  box.setAttribute('readonly', '');
  box.style.position = 'fixed';
  box.style.top = '-1000px';
  box.style.opacity = '0';
  document.body.appendChild(box);
  const active = document.activeElement;
  box.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  box.remove();
  if (active instanceof HTMLElement) active.focus({ preventScroll: true });
  return ok;
}

/** Open the share window as a popup; if the browser blocks it, the link opens in a new tab instead. */
function openSharePopup(event) {
  const popup = window.open(event.currentTarget.href, 'fb-share', 'width=600,height=640');
  if (popup) {
    popup.opener = null;
    event.preventDefault();
  }
}

/**
 * A small notice at the top right of the screen. If the page is in the background (behind the
 * Facebook popup), it waits until the user comes back, then hides after a few seconds, so
 * it is never missed.
 */
function Toast({ message, onClose }) {
  useEffect(() => {
    let timer;
    const startTimer = () => {
      clearTimeout(timer);
      timer = setTimeout(onClose, 4000);
    };
    if (document.hasFocus()) startTimer();
    window.addEventListener('focus', startTimer);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('focus', startTimer);
    };
  }, [message, onClose]);

  return (
    <div className="toast" role="status" aria-live="polite">
      <span>{message}</span>
      <button type="button" className="toast-close" onClick={onClose} aria-label="Dismiss">
        ×
      </button>
    </div>
  );
}

/** Looks like a Facebook Page post, so the owner sees what players will see. */
function PostPreview({ message, link }) {
  return (
    <article className="fb-post" aria-label="Post preview">
      <header className="fb-post-head">
        <span className="fb-avatar" aria-hidden="true">
          S
        </span>
        <div>
          <strong>Sports Turf</strong>
          <span className="muted small">Facebook Page · Just now</span>
        </div>
      </header>
      <p className="fb-post-text">{message}</p>
      {link && (
        <div className="fb-link-card">
          <span className="small muted">{hostOf(link).toUpperCase()}</span>
          <strong>Book a turf slot</strong>
        </div>
      )}
    </article>
  );
}

function Stat({ icon, label, value }) {
  return (
    <span className="fb-stat" title={label}>
      <span aria-hidden="true">{icon}</span> {value ?? '–'}
      <span className="visually-hidden"> {label}</span>
    </span>
  );
}

function StatsRow({ stats }) {
  if (!stats) return <span className="small weather-off">Live stats unavailable right now</span>;
  return (
    <span className="fb-stats">
      <Stat icon="👍" label="reactions" value={stats.reactions} />
      <Stat icon="💬" label="comments" value={stats.comments} />
      <Stat icon="↗" label="shares" value={stats.shares} />
      <Stat icon="👁" label="views" value={stats.views} />
    </span>
  );
}

export default function PromoteTurfPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [today] = useState(() => nowInTimezone().date);
  const [dates] = useState(() => buildDates(today));
  const [date, setDate] = useState(today);

  const [turf, setTurf] = useState({ loading: true, data: null, error: '' });
  const [preview, setPreview] = useState({ key: null, data: null, error: null });
  const [publish, setPublish] = useState({ busy: false, done: null, error: '', conflict: null });
  const [history, setHistory] = useState({ loading: true, promotions: [], totals: null, warning: null, error: '' });
  const [refreshing, setRefreshing] = useState(false);
  // 'manual' when the post text couldn't be copied for "Share on my own Page" (a successful
  // copy shows a toast instead).
  const [shareCopy, setShareCopy] = useState(null);
  const [toast, setToast] = useState(null);
  const closeToast = useCallback(() => setToast(null), []);
  const copiedToast = 'Post text copied. Paste it into the Facebook window, then click Post.';

  useEffect(() => {
    getTurf(id)
      .then((data) => setTurf({ loading: false, data, error: '' }))
      .catch((err) => setTurf({ loading: false, data: null, error: err.message }));
  }, [id]);

  const isOwner = turf.data && user?.id === turf.data.ownerId;

  // Post preview for the chosen date (dry run: nothing is published).
  useEffect(() => {
    if (!isOwner) return;
    let cancelled = false;
    previewPromotion(id, date)
      .then((data) => !cancelled && setPreview({ key: date, data, error: null }))
      .catch((err) => !cancelled && setPreview({ key: date, data: null, error: err }));
    return () => {
      cancelled = true;
    };
  }, [id, date, isOwner]);

  const loadHistory = useCallback(
    () =>
      listPromotions(id)
        .then((h) => setHistory({ loading: false, ...h, error: '' }))
        .catch((err) => setHistory((s) => ({ ...s, loading: false, error: err.message }))),
    [id],
  );

  useEffect(() => {
    if (isOwner) loadHistory();
  }, [isOwner, loadHistory]);

  function pickDate(value) {
    setDate(value);
    setPublish({ busy: false, done: null, error: '', conflict: null });
    setShareCopy(null);
  }

  // Copy the post text, then open Facebook's share window in the same click (so it isn't
  // blocked as a popup). The copy must finish before the popup opens: once the popup takes
  // focus, the browser refuses clipboard writes from this page.
  function shareOnOwnPage(event) {
    const text = preview.data.message;
    const copied = () => {
      setShareCopy(null);
      setToast({ id: Date.now(), message: copiedToast });
    };
    if (copyTextNow(text)) {
      copied();
    } else if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(copied, () => setShareCopy('manual'));
    } else {
      setShareCopy('manual');
    }
    openSharePopup(event);
  }

  async function doPublish(force = false) {
    setPublish({ busy: true, done: null, error: '', conflict: null });
    try {
      const promotion = await publishPromotion(id, date, { force });
      setPublish({ busy: false, done: promotion, error: '', conflict: null });
      loadHistory();
    } catch (err) {
      if (err.code === 'ALREADY_PROMOTED') {
        setPublish({ busy: false, done: null, error: '', conflict: err.details ?? {} });
      } else {
        setPublish({ busy: false, done: null, error: publishErrorText(err), conflict: null });
      }
    }
  }

  async function refreshStats() {
    setRefreshing(true);
    await loadHistory();
    setRefreshing(false);
  }

  if (turf.loading) return <p className="muted">Loading…</p>;
  if (turf.error) return <div className="alert alert-error">{turf.error}</div>;
  if (!isOwner) {
    return (
      <div className="empty">
        <p>Only the owner of this turf can promote it.</p>
        <Link to={`/turfs/${id}`}>Back to the turf</Link>
      </div>
    );
  }

  const t = turf.data;
  const loadingPreview = preview.key !== date;
  const noFreeSlots = preview.error?.code === 'NO_FREE_SLOTS';

  return (
    <>
      <Link to="/my-turfs" className="back-link">
        ← My turfs
      </Link>

      <div className="page-head">
        <div>
          <h1>Promote {t.name}</h1>
          <p className="muted">
            Post your free slots, with the chance of rain for each, to our Facebook Page so players can find them.
          </p>
        </div>
      </div>

      <h2 className="section-title">1. Pick a day</h2>
      <div className="date-strip" role="tablist" aria-label="Choose a date to promote">
        {dates.map((d) => (
          <button
            key={d.value}
            role="tab"
            aria-selected={d.value === date}
            className={`date-chip${d.value === date ? ' active' : ''}`}
            onClick={() => pickDate(d.value)}
          >
            <span>{d.top}</span>
            <strong>{d.bottom}</strong>
          </button>
        ))}
      </div>

      <h2 className="section-title">2. Check the post</h2>
      {loadingPreview ? (
        <p className="muted">Building the post for {formatDateLong(date)}…</p>
      ) : noFreeSlots ? (
        <div className="alert alert-info">
          Every slot on {formatDateLong(date)} is booked or has passed, so there's nothing to promote. Try another
          day.
        </div>
      ) : preview.error ? (
        <div className="alert alert-error">{preview.error.message}</div>
      ) : (
        <div className="promote-layout">
          <PostPreview message={preview.data.message} link={preview.data.link} />

          <aside className="card promote-side">
            <h3>
              {preview.data.freeSlots.length} free slot{preview.data.freeSlots.length === 1 ? '' : 's'}
            </h3>
            <p className="muted small">{formatDateLong(date)}. Booked and past slots are left out.</p>
            <ul className="promo-slots">
              {preview.data.freeSlots.map((s) => (
                <li key={s.startTime}>
                  <span>{formatTimeRange(s.startTime, s.endTime)}</span>
                  <RainChip pct={s.rainChance} />
                </li>
              ))}
            </ul>

            {publish.done ? (
              <div className="alert alert-success" role="status">
                Posted to Facebook.{' '}
                {publish.done.permalinkUrl && (
                  <a href={publish.done.permalinkUrl} target="_blank" rel="noreferrer">
                    View post ↗
                  </a>
                )}
              </div>
            ) : publish.conflict ? (
              <div className="alert alert-warn" role="alert">
                <p>
                  You already posted this day in the last 30 minutes.{' '}
                  {publish.conflict.permalinkUrl && (
                    <a href={publish.conflict.permalinkUrl} target="_blank" rel="noreferrer">
                      See that post ↗
                    </a>
                  )}
                </p>
                <div className="row-tight">
                  <button className="btn btn-warn btn-sm" onClick={() => doPublish(true)} disabled={publish.busy}>
                    Post again anyway
                  </button>
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => setPublish((s) => ({ ...s, conflict: null }))}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <>
                {publish.error && (
                  <div className="alert alert-error" role="alert">
                    {publish.error}
                  </div>
                )}
                <button className="btn btn-fb btn-block" onClick={() => doPublish(false)} disabled={publish.busy}>
                  {publish.busy ? 'Posting…' : 'Publish to Facebook'}
                </button>
                <p className="muted small center">The post goes live on the Page straight away.</p>
              </>
            )}

            {preview.data.link && (
              <>
                <a
                  href={facebookShareUrl(id, date)}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-secondary btn-block"
                  onClick={shareOnOwnPage}
                >
                  Share on my own Page
                </a>
                {shareCopy === 'manual' ? (
                  <div className="alert alert-warn" role="status">
                    <p>Couldn't copy automatically. Select the text below, copy it, and paste it into Facebook.</p>
                    <textarea
                      className="share-copy-text"
                      readOnly
                      rows={8}
                      value={preview.data.message}
                      onFocus={(e) => e.target.select()}
                    />
                  </div>
                ) : (
                  <p className="muted small center">
                    Copies the post text and opens Facebook, so you can post it on your own Page.
                  </p>
                )}
              </>
            )}
          </aside>
        </div>
      )}

      <div className="slots-meta promo-history-head">
        <h2 className="section-title">Your posts</h2>
        {history.promotions.length > 0 && (
          <button className="btn btn-ghost btn-sm" onClick={refreshStats} disabled={refreshing}>
            {refreshing ? 'Refreshing…' : '↻ Refresh stats'}
          </button>
        )}
      </div>

      {history.error && <div className="alert alert-error">{history.error}</div>}
      {history.warning && <div className="alert alert-warn">{history.warning}. Showing what we have.</div>}

      {history.loading ? (
        <p className="muted">Loading your posts…</p>
      ) : history.promotions.length === 0 ? (
        <div className="empty">
          <p>No posts yet. Publish one above and its likes, comments and views will show up here.</p>
        </div>
      ) : (
        <>
          <div className="card promo-totals">
            <span className="muted small">
              All {history.promotions.length} post{history.promotions.length === 1 ? '' : 's'}, live from Facebook
            </span>
            <StatsRow stats={history.totals} />
          </div>
          <ul className="booking-list">
            {history.promotions.map((p) => (
              <li key={p.id} className="card booking-row promo-row">
                <div>
                  <strong>{formatDateLong(p.date)}</strong>
                  {p.soldOut && <span className="status-pill sold-out-pill">Sold out</span>}
                  <div className="muted small">
                    {p.slots.length} free slot{p.slots.length === 1 ? '' : 's'} · posted{' '}
                    {new Date(p.createdAt).toLocaleString(LOCALE, { dateStyle: 'medium', timeStyle: 'short' })}
                  </div>
                  {p.lastEditedAt && (
                    <div className="muted small" title="The post is edited automatically as slots get booked or freed">
                      🔄 Auto-updated{' '}
                      {new Date(p.lastEditedAt).toLocaleString(LOCALE, { dateStyle: 'medium', timeStyle: 'short' })}
                    </div>
                  )}
                </div>
                <StatsRow stats={p.stats} />
                <div className="booking-right">
                  {p.permalinkUrl && (
                    <a href={p.permalinkUrl} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">
                      Open on Facebook ↗
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {toast && <Toast key={toast.id} message={toast.message} onClose={closeToast} />}
    </>
  );
}
