import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { listMyTurfs } from '../api';
import { useAuth } from '../lib/AuthContext.jsx';
import TurfCard from '../components/TurfCard.jsx';

export default function MyTurfsPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [flash] = useState(location.state?.flash ?? '');
  const [state, setState] = useState({ loading: true, turfs: [], error: '' });

  // Clear the flash from history so it doesn't come back on refresh.
  useEffect(() => {
    if (location.state?.flash) navigate(location.pathname, { replace: true, state: null });
  }, [location, navigate]);

  useEffect(() => {
    listMyTurfs(user.id)
      .then((turfs) => setState({ loading: false, turfs, error: '' }))
      .catch((err) => setState({ loading: false, turfs: [], error: err.message }));
  }, [user.id]);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>My turfs</h1>
          <p className="muted">The turfs you've listed. Only you can edit them.</p>
        </div>
        <Link to="/turfs/new" className="btn btn-primary">
          + Add turf
        </Link>
      </div>

      {flash && <div className="alert alert-success">{flash}</div>}
      {state.error && <div className="alert alert-error">{state.error}</div>}

      {state.loading ? (
        <p className="muted">Loading…</p>
      ) : state.turfs.length === 0 && !state.error ? (
        <div className="empty">
          <p>You haven't listed any turfs yet.</p>
          <Link to="/turfs/new" className="btn btn-primary">
            Add your first turf
          </Link>
        </div>
      ) : (
        <div className="grid">
          {state.turfs.map((t) => (
            <TurfCard key={t.id} turf={t} canEdit />
          ))}
        </div>
      )}
    </>
  );
}
