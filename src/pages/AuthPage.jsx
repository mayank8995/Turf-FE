import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext.jsx';

/** Login and sign-up share one page; `mode` picks which. */
export default function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from || '/';

  const [values, setValues] = useState({ name: '', email: '', phone: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={redirectTo} replace />;

  const set = (field) => (e) => setValues((v) => ({ ...v, [field]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await (isRegister ? register(values) : login(values));
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="narrow auth">
      <h1>{isRegister ? 'Create your account' : 'Log in'}</h1>
      <p className="muted">
        {isRegister ? 'Sign up to list your turf or book slots.' : 'Welcome back.'}
      </p>

      <form className="card form" onSubmit={handleSubmit}>
        {error && <div className="alert alert-error">{error}</div>}

        {isRegister && (
          <label className="field">
            <span className="field-label">Name</span>
            <input value={values.name} onChange={set('name')} autoComplete="name" required autoFocus />
          </label>
        )}
        {isRegister && (
          <label className="field">
            <span className="field-label">
              Phone <span className="muted">(optional)</span>
            </span>
            <input type="tel" value={values.phone} onChange={set('phone')} autoComplete="tel" />
          </label>
        )}
        <label className="field">
          <span className="field-label">Email</span>
          <input
            type="email"
            value={values.email}
            onChange={set('email')}
            autoComplete="email"
            required
            autoFocus={!isRegister}
          />
        </label>
        <label className="field">
          <span className="field-label">Password</span>
          <input
            type="password"
            value={values.password}
            onChange={set('password')}
            autoComplete={isRegister ? 'new-password' : 'current-password'}
            minLength={isRegister ? 8 : undefined}
            required
          />
          {isRegister && <span className="field-help">At least 8 characters.</span>}
        </label>

        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? 'Please wait…' : isRegister ? 'Sign up' : 'Log in'}
        </button>
      </form>

      <p className="muted center">
        {isRegister ? (
          <>
            Already have an account?{' '}
            <Link to="/login" state={location.state}>
              Log in
            </Link>
          </>
        ) : (
          <>
            New here?{' '}
            <Link to="/register" state={location.state}>
              Create an account
            </Link>
          </>
        )}
      </p>
    </div>
  );
}
