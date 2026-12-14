import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getTurf, updateTurf } from '../api';
import { useAuth } from '../lib/AuthContext.jsx';
import TurfForm from '../components/TurfForm.jsx';

export default function EditTurfPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [state, setState] = useState({ loading: true, turf: null, error: '' });

  useEffect(() => {
    getTurf(id)
      .then((turf) => setState({ loading: false, turf, error: '' }))
      .catch((err) => setState({ loading: false, turf: null, error: err.message }));
  }, [id]);

  if (state.loading) return <p className="muted">Loading…</p>;

  if (state.error) {
    return (
      <div className="narrow">
        <div className="alert alert-error">{state.error}</div>
        <Link to="/my-turfs">Back to my turfs</Link>
      </div>
    );
  }

  if (state.turf.ownerId !== user.id) {
    return (
      <div className="narrow">
        <div className="alert alert-error">Only the person who added this turf can edit it.</div>
        <Link to="/">Back to all turfs</Link>
      </div>
    );
  }

  return (
    <div className="narrow">
      <h1>Edit turf</h1>
      <p className="muted">If you change the address, we'll pin the new location on the map.</p>
      <TurfForm
        initial={state.turf}
        submitLabel="Save changes"
        onCancel={() => navigate(-1)}
        onSubmit={async (values) => {
          const turf = await updateTurf(id, values);
          navigate('/my-turfs', { state: { flash: `“${turf.name}” has been updated.` } });
        }}
      />
    </div>
  );
}
