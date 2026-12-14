import { APP_TIMEZONE } from '../config.js';

// Change these two to match where the platform runs.
export const CURRENCY = 'INR';
export const LOCALE = 'en-IN';

const money = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: CURRENCY,
  minimumFractionDigits: 0,
  maximumFractionDigits: 2, // refunds can have paise, e.g. 50% of 999
});

export function formatPrice(amount) {
  return money.format(amount ?? 0);
}

/** "06:00" → "6 AM", "18:30" → "6:30 PM", "00:00" → "12 AM". */
export function formatTime(hhmm) {
  if (!hhmm) return '';
  const [h, m] = hhmm.split(':').map(Number);
  const suffix = h < 12 ? 'AM' : 'PM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m ? `${h12}:${String(m).padStart(2, '0')} ${suffix}` : `${h12} ${suffix}`;
}

/** ("06:00", "07:00") → "6 – 7 AM"; ("11:00", "12:00") → "11 AM – 12 PM". */
export function formatTimeRange(start, end) {
  const a = formatTime(start);
  const b = formatTime(end);
  const [aNum, aSuf] = a.split(' ');
  const [bNum, bSuf] = b.split(' ');
  return aSuf === bSuf ? `${aNum} – ${bNum} ${bSuf}` : `${a} – ${b}`;
}

/** Parses "YYYY-MM-DD" as a local date (not UTC). */
export function parseDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function toDateStr(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * Current date ("YYYY-MM-DD") and minutes since midnight in the turfs' timezone.
 * Same logic as Turf-BE's nowInTimezone, so "today" and "started" agree with the server.
 */
export function nowInTimezone(timeZone = APP_TIMEZONE, now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
  };
}

/** True once a slot's start time has passed in the turfs' timezone (matches Turf-BE). */
export function hasStarted(dateStr, startTime, now = nowInTimezone()) {
  const [h, m] = startTime.split(':').map(Number);
  return dateStr < now.date || (dateStr === now.date && h * 60 + m <= now.minutes);
}

export function formatDateLong(dateStr) {
  return parseDate(dateStr).toLocaleDateString(LOCALE, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

export function mapLink(lat, lng) {
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}`;
}

export function mapEmbedUrl(lat, lng) {
  const d = 0.006;
  const bbox = [lng - d, lat - d / 2, lng + d, lat + d / 2].join(',');
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lng}`;
}
