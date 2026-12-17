import { http, unwrap } from './client.js';

/**
 * Facebook Page promotion (Turf-BE → Meta Graph API). Turf owner only.
 *
 * POST /turfs/:id/promote { date?, dryRun?, force? }
 *   dryRun: true  → { dryRun, date, freeSlots, message, link } (nothing is published)
 *   otherwise     → the saved promotion, with facebook.postId / facebook.permalinkUrl
 * Errors (ApiError.code):
 *   NO_FREE_SLOTS (409)     nothing left to promote on that date
 *   ALREADY_PROMOTED (409)  posted in the last 30 min; details.permalinkUrl. Retry with force: true
 *   META_AUTH_ERROR / META_PERMISSION_ERROR (503), META_RATE_LIMITED (429), META_API_ERROR (502)
 */
export async function previewPromotion(turfId, date) {
  return unwrap(await http.post(`/turfs/${turfId}/promote`, { date, dryRun: true }));
}

export async function publishPromotion(turfId, date, { force = false } = {}) {
  return normalizePromotion(unwrap(await http.post(`/turfs/${turfId}/promote`, { date, force })));
}

/**
 * GET /turfs/:id/promotions: newest first, each with live stats from Facebook
 * (stats is null when Facebook couldn't be reached for that post).
 */
export async function listPromotions(turfId) {
  const res = await http.get(`/turfs/${turfId}/promotions`);
  return {
    promotions: (res.data?.data ?? []).map(normalizePromotion),
    totals: res.data?.totals ?? { reactions: 0, comments: 0, shares: 0, views: 0 },
    warning: res.data?.warning ?? null,
  };
}

function normalizePromotion(p) {
  return {
    id: String(p._id),
    date: p.date,
    slots: p.slots ?? [],
    message: p.message,
    createdAt: p.createdAt,
    postId: p.facebook?.postId,
    // The backend edits the post as slots get booked or freed (Turf-BE promotionSync.service.js).
    soldOut: Boolean(p.soldOut),
    lastEditedAt: p.facebook?.lastEditedAt ?? null,
    permalinkUrl: p.stats?.permalinkUrl ?? p.facebook?.permalinkUrl ?? null,
    stats: p.stats ?? null,
  };
}
