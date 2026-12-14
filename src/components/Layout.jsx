import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext.jsx';

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <>
      <header className="topbar">
        <div className="container topbar-inner">
          <Link to="/" className="brand">
            <img src="/favicon.svg" alt="" width="28" height="28" />
            Turf
          </Link>
          <nav className="nav">
            <NavLink to="/" end>
              Find turfs
            </NavLink>
            {user && <NavLink to="/my-bookings">My bookings</NavLink>}
            {user && <NavLink to="/my-turfs">My turfs</NavLink>}
            {user ? (
              <>
                <Link to="/turfs/new" className="btn btn-primary btn-sm">
                  + Add turf
                </Link>
                <span className="nav-user" title={user.email}>
                  {user.name}
                </span>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    logout();
                    navigate('/');
                  }}
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <NavLink to="/login">Log in</NavLink>
                <Link to="/register" className="btn btn-primary btn-sm">
                  Sign up
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>
      <main className="container page">
        <Outlet />
      </main>
    </>
  );
}
