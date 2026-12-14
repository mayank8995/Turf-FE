import { http, unwrap } from './client.js';

/** Backend users have Mongo `_id`; the app uses `id`. */
export function normalizeUser(u) {
  if (!u) return null;
  return { id: String(u._id ?? u.id), name: u.name, email: u.email, phone: u.phone ?? '', role: u.role ?? 'user' };
}

function toSession(res) {
  const { user, token } = unwrap(res) ?? {};
  return { token, user: normalizeUser(user) };
}

/** POST /auth/login → { token, user } */
export async function login({ email, password }) {
  return toSession(await http.post('/auth/login', { email, password }));
}

/** POST /auth/register → { token, user }. Password must be at least 8 characters. */
export async function register({ name, email, phone, password }) {
  try {
    return toSession(await http.post('/auth/register', { name, email, phone: phone || undefined, password }));
  } catch (err) {
    // Turf-BE turns Mongo's duplicate-key error into 409 "Duplicate value for: email".
    if (err.status === 409) err.message = 'An account with this email already exists. Try logging in.';
    throw err;
  }
}
