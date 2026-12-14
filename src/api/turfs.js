import { http, unwrap } from './client.js';

/** Must match SPORTS in the backend's turf model (stored lowercase). */
export const SPORTS = ['football', 'cricket', 'badminton', 'tennis', 'basketball', 'volleyball', 'pickleball'];

export const sportLabel = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** Backend turf → the shape the UI uses. */
export function normalizeTurf(t) {
  return {
    id: String(t._id),
    ownerId: String(t.owner?._id ?? t.owner),
    name: t.name,
    sports: t.sports ?? [],
    address: t.address,
    city: t.city ?? '',
    lat: t.location?.lat ?? null,
    lng: t.location?.lng ?? null,
    pricePerHour: t.pricePerHour,
    openingTime: t.openingTime, // "HH:mm"
    closingTime: t.closingTime,
    isActive: t.isActive !== false,
    createdAt: t.createdAt,
  };
}

/** Only the fields the backend lets clients set. */
function toPayload(input) {
  return {
    name: input.name,
    sports: input.sports,
    address: input.address,
    city: input.city || undefined,
    pricePerHour: input.pricePerHour,
    openingTime: input.openingTime,
    closingTime: input.closingTime,
  };
}

/** GET /turfs?sport=&city=: active turfs, newest first. */
export async function listTurfs({ sport, city } = {}) {
  const params = {};
  if (sport) params.sport = sport;
  if (city) params.city = city;
  return (unwrap(await http.get('/turfs', { params })) ?? []).map(normalizeTurf);
}

/** Turfs added by this user (the backend has no "mine" filter, so we filter the list). */
export async function listMyTurfs(userId) {
  return (await listTurfs()).filter((t) => t.ownerId === String(userId));
}

/** GET /turfs/:id */
export async function getTurf(id) {
  return normalizeTurf(unwrap(await http.get(`/turfs/${id}`)));
}

/** POST /turfs: the backend geocodes the address. */
export async function createTurf(input) {
  return normalizeTurf(unwrap(await http.post('/turfs', toPayload(input))));
}

/** PATCH /turfs/:id: owner only; re-geocodes if address/city changed. */
export async function updateTurf(id, input) {
  return normalizeTurf(unwrap(await http.patch(`/turfs/${id}`, toPayload(input))));
}

/** DELETE /turfs/:id: owner only. */
export async function deleteTurf(id) {
  await http.delete(`/turfs/${id}`);
}
