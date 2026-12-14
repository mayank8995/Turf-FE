import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listTurfs, SPORTS, sportLabel } from '../api';
import { useAuth } from '../lib/AuthContext.jsx';
import TurfCard from '../components/TurfCard.jsx';

function matches(turf, q) {
  if (!q) return true;
  const hay = `${turf.name} ${turf.address} ${turf.city}`.toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .every((word) => hay.includes(word));
}

export default function TurfsPage() {
  const { user } = useAuth();
  const [sport, setSport] = useState('');
  const [search, setSearch] = useState('');
  // `key` records which sport the current results belong to, so "loading" can be derived.
  const [state, setState] = useState({ key: null, turfs: [], error: '' });

  useEffect(() => {
    let cancelled = false;
    listTurfs({ sport })
      .then((turfs) => !cancelled && setState({ key: sport, turfs, error: '' }))
      .catch((err) => !cancelled && setState({ key: sport, turfs: [], error: err.message }));
    return () => {
      cancelled = true;
    };
  }, [sport]);

  const loading = state.key !== sport;
  const query = search.trim();
  const shown = state.turfs.filter((t) => matches(t, query));
  const filtered = Boolean(sport || query);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Find a turf</h1>
          <p className="muted">Browse turfs, check their hours and prices, and book a slot.</p>
        </div>
      </div>

      <div className="filters">
        <input
          type="search"
          placeholder="Search by name, area or city…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="chips" role="group" aria-label="Filter by sport">
          <button className={`chip${sport === '' ? ' active' : ''}`} onClick={() => setSport('')}>
            All sports
          </button>
          {SPORTS.map((s) => (
            <button key={s} className={`chip${sport === s ? ' active' : ''}`} onClick={() => setSport(s)}>
              {sportLabel(s)}
            </button>
          ))}
        </div>
      </div>

      {state.error && <div className="alert alert-error">{state.error}</div>}

      {loading && state.turfs.length === 0 ? (
        <p className="muted">Loading turfs…</p>
      ) : shown.length === 0 && !state.error ? (
        <div className="empty">
          {filtered ? (
            <p>No turfs match your search.</p>
          ) : (
            <>
              <p>No turfs listed yet.</p>
              <Link to={user ? '/turfs/new' : '/register'} className="btn btn-primary">
                List the first turf
              </Link>
            </>
          )}
        </div>
      ) : (
        <div className={`grid${loading ? ' is-loading' : ''}`}>
          {shown.map((t) => (
            <TurfCard key={t.id} turf={t} canEdit={user?.id === t.ownerId} />
          ))}
        </div>
      )}
    </>
  );
}
