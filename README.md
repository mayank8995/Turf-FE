# Turf: book sports turfs, with a rain check

A small platform where players find sports turfs, see which hourly slots are free, check the chance of
rain for each slot, and book with a fair refund if rain spoils the game.

**Live app:** https://turf-fe.vercel.app/

**Demo login**

| Email | Password |
| --- | --- |
| `owner1@turf.test` | `Password@123` |

This account owns several turfs, so you can try both sides: editing your turfs, and booking or cancelling slots.

> The backend runs on Render's free tier and goes to sleep when idle. The first request after a quiet
> spell can take up to a minute while it wakes up.

## Features

1. **Turf listing:** add a turf (name, sports, address, city, price per hour, opening and closing time).
   The address is converted to map coordinates when you save. Only the person who added a turf can edit it.
2. **Weather on slots:** every hourly slot shows its chance of rain. Above 60% you're warned before booking.
   If the weather service is slow or down, slots still load and booking still works.
3. **Slots & booking:** pick a turf and a date to see every hourly slot between opening and closing, marked
   free, booked, yours, or passed. Logged-in users can book a free slot. Two people can't book the same slot,
   even if they click "Book" at the same moment.
4. **Cancellation & rain-check refunds:** cancel your own booking and see the refund before confirming:
   - 24+ hours before the slot: 100%
   - under 24 hours: 50%, **or 100% if there's over a 60% chance of rain** (the "rain check")
   - a slot that has already started can't be cancelled

   Refunds are simulated; no real payment is taken or returned.

## Tech stack

- **Frontend (this repo):** React 19, Vite, React Router, axios. Plain CSS, no UI library.
- **Backend:** [Turf-BE](https://github.com/mayank8995/Turf-BE): Node.js, Express, MongoDB (Mongoose), JWT auth.
- **External services:** OpenStreetMap Nominatim for geocoding addresses and Open-Meteo for hourly rain
  forecasts. Both are free and need no API key, and both are called only by the backend.

## Run locally

You need **Node.js 20+**, **MongoDB** (local or Atlas), and both repos.

### 1. Backend (Turf-BE)

```bash
git clone https://github.com/mayank8995/Turf-BE.git
cd Turf-BE
npm install
cp .env.example .env      # set MONGO_URI and JWT_SECRET at minimum
npm run seed              # demo users, turfs and bookings (password: Password@123)
npm run dev               # http://localhost:5000
```

Check it's up: http://localhost:5000/api/v1/health should return `{"status":"ok","db":"connected",...}`.

### 2. Frontend (this repo)

```bash
git clone https://github.com/mayank8995/Turf-FE.git
cd Turf-FE
npm install
cp .env.example .env      # defaults point at http://localhost:5000/api/v1
npm run dev               # http://localhost:5173
```

### Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_API_URL` | `http://localhost:5000/api/v1` | Turf-BE base URL. On Vercel, set it to your Render URL + `/api/v1`. |
| `VITE_APP_TIMEZONE` | `Asia/Kolkata` | Must match Turf-BE's `APP_TIMEZONE`. Decides "today" and which slots have started. |
| `VITE_FULL_REFUND_HOURS`, `VITE_LATE_CANCEL_REFUND_PERCENT`, `VITE_RAIN_REFUND_THRESHOLD`, `VITE_RAIN_WARNING_THRESHOLD` | `24`, `50`, `60`, `60` | Only needed if you changed these in Turf-BE. Used for wording only; refund amounts always come from the API. |

`VITE_` variables are baked in at build time, so restart `npm run dev` (or redeploy) after changing them.

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Lint with oxlint |

## Project structure

```
src/
  api/          axios client + one module per resource (auth, turfs, slots, bookings, health)
  components/   TurfCard, TurfForm, BookingDialog, CancelDialog, RainChip, Layout, RequireAuth
  pages/        Turfs, TurfDetail (slots + booking), MyBookings, MyTurfs, Add/EditTurf, Auth
  lib/          auth context, date/price formatting, rain helpers
  config.js     values mirrored from Turf-BE (timezone, refund rules)
```

## Data model

Stored in MongoDB by Turf-BE:

- **User**: `name`, `email` (unique), `phone`, `password` (bcrypt hash, never returned), `role`
  (`user` / `owner` / `admin`).
- **Turf**: `owner` (User, can't be changed), `name`, `sports[]` (football, cricket, badminton, tennis,
  basketball, volleyball, pickleball), `address`, `city`, `location` (GeoJSON point from geocoding,
  sent to the client as `{ lat, lng }`), `pricePerHour`, `openingTime` / `closingTime` (`"HH:mm"`),
  `isActive`.
- **Booking**: `turf`, `user`, `date` (`YYYY-MM-DD`), `startTime` / `endTime` (`"HH:mm"`), `amount`
  (price at booking time), `status` (`pending` / `confirmed` / `cancelled` / `completed`),
  `weatherAtBooking.rainChance`, `rainRiskAcknowledged`, and after cancelling, `cancelledAt` and
  `refund { percent, amount, reason, rainChance }`.

**Slots aren't stored.** They're generated on request as 1-hour blocks between a turf's opening and
closing time, then matched against that day's bookings.

**No double booking:** a unique index on `(turf, date, startTime)`, limited to active bookings, lets
MongoDB accept only one booking per slot, even for simultaneous requests. Cancelled bookings fall outside
the index, so a cancelled slot can be booked again.

## Limitations

- **No real payments.** Bookings are confirmed immediately and refunds are only recorded.
- **Weather can be unavailable in production.** Open-Meteo's free tier limits requests per IP address,
  and Render's free instances share outgoing IPs. The app then shows "rain forecast unavailable".
  Booking still works, and the rain-check refund falls back to the forecast saved when the slot was booked.
- **Forecasts only cover 16 days**, so the date picker shows the next 14.
- **"Near me" is by city and search, not distance.** There's no location-based sorting yet, although the
  backend stores turf locations with a geo index.
- **One timezone for all turfs** (`Asia/Kolkata`). Slot times and "today" assume every turf is in it.
- **Hourly slots only**, and the latest closing time is 11 PM (no slot that ends at midnight).
- **Some lists are filtered in the browser.** Text search and "My turfs" filter the full turf list, because
  the API has no search or "my turfs" endpoint. This is fine for a small catalogue but won't scale.
- **Addresses depend on OpenStreetMap.** Very specific addresses (shop or plot numbers) sometimes can't be
  found; adding the area and city helps.
- **Sessions** are a 7-day JWT in `localStorage` with no refresh token, and the API has no "who am I"
  endpoint, so the user's details are cached in the browser at login.
- **No way to reschedule or delete through the UI** (no booking reschedule, no turf deletion screen yet).
