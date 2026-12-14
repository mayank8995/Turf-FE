import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { tokenStore } from '../api/client.js';
import * as authApi from '../api/auth.js';

const AuthContext = createContext(null);
const USER_KEY = 'turf.user';

/** True if the JWT's `exp` is in the past (or the token can't be read). */
function isExpired(token) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}

/**
 * The backend has no "who am I" endpoint, so the user returned at login is kept in
 * localStorage next to the token and restored on page load (until the token expires).
 */
function restoreSession() {
  const token = tokenStore.get();
  const saved = localStorage.getItem(USER_KEY);
  if (!token || !saved || isExpired(token)) {
    tokenStore.clear();
    localStorage.removeItem(USER_KEY);
    return null;
  }
  try {
    return JSON.parse(saved);
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(restoreSession);

  const startSession = useCallback(({ token, user }) => {
    tokenStore.set(token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    setUser(user);
  }, []);

  const value = useMemo(
    () => ({
      user,
      checking: false,
      login: async (input) => startSession(await authApi.login(input)),
      register: async (input) => startSession(await authApi.register(input)),
      logout: () => {
        tokenStore.clear();
        localStorage.removeItem(USER_KEY);
        setUser(null);
      },
    }),
    [user, startSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
