import { useState } from 'react';
import { SPORTS, sportLabel } from '../api';
import { formatTime, mapEmbedUrl, mapLink } from '../lib/format.js';

const pad = (n) => String(n).padStart(2, '0');
// Slots are hourly, so offer whole hours. The backend needs 24h "HH:mm" with closing ≤ 23:59.
const OPEN_TIMES = Array.from({ length: 23 }, (_, h) => `${pad(h)}:00`); // 00:00 … 22:00
const CLOSE_TIMES = Array.from({ length: 23 }, (_, h) => `${pad(h + 1)}:00`); // 01:00 … 23:00

const EMPTY = {
  name: '',
  sports: [],
  address: '',
  city: '',
  pricePerHour: '',
  openingTime: '06:00',
  closingTime: '23:00',
};

/** Keeps an existing non-hourly value (e.g. "22:30") selectable when editing. */
function withValue(options, value) {
  return value && !options.includes(value) ? [...options, value].sort() : options;
}

function validate(v) {
  const e = {};
  if (!v.name.trim()) e.name = 'Name is required.';
  if (v.sports.length === 0) e.sports = 'Pick at least one sport.';
  if (v.address.trim().length < 5) e.address = 'Enter the full address.';
  const price = Number(v.pricePerHour);
  if (v.pricePerHour === '' || !Number.isFinite(price) || price <= 0) e.pricePerHour = 'Enter a price greater than 0.';
  if (v.closingTime <= v.openingTime) e.closingTime = 'Closing time must be after opening time.';
  return e;
}

/**
 * Add/edit form. `initial` is an existing turf when editing.
 * `onSubmit(values)` should call the API and resolve once saved.
 */
export default function TurfForm({ initial, submitLabel, onSubmit, onCancel }) {
  const [values, setValues] = useState(() =>
    initial
      ? {
          name: initial.name,
          sports: initial.sports,
          address: initial.address,
          city: initial.city,
          pricePerHour: String(initial.pricePerHour),
          openingTime: initial.openingTime,
          closingTime: initial.closingTime,
        }
      : EMPTY,
  );
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // Show where the turf is pinned while editing, until the address is changed.
  const locationUnchanged =
    initial?.lat != null && values.address.trim() === initial.address && values.city.trim() === initial.city;

  function set(field) {
    return (e) => {
      setValues((v) => ({ ...v, [field]: e.target.value }));
      setErrors((errs) => ({ ...errs, [field]: undefined }));
    };
  }

  function toggleSport(sport) {
    setValues((v) => ({
      ...v,
      sports: v.sports.includes(sport) ? v.sports.filter((s) => s !== sport) : [...v.sports, sport],
    }));
    setErrors((errs) => ({ ...errs, sports: undefined }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError('');
    const clientErrors = validate(values);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length) return;

    setSaving(true);
    try {
      await onSubmit({
        name: values.name.trim(),
        sports: values.sports,
        address: values.address.trim(),
        city: values.city.trim(),
        pricePerHour: Number(values.pricePerHour),
        openingTime: values.openingTime,
        closingTime: values.closingTime,
      });
    } catch (err) {
      // Turf-BE geocoding errors: 422 = address not found, 502/504 = geocoder down or slow.
      if (err.status === 422) {
        setErrors({ address: "We couldn't find this address on the map. Check the spelling, or add the area and city." });
      } else if (err.status === 502 || err.status === 504) {
        setFormError("The map service isn't responding, so we couldn't locate the address. Please try again in a minute.");
      } else {
        setFormError(err.message);
      }
      setSaving(false);
    }
  }

  return (
    <form className="card form" onSubmit={handleSubmit} noValidate>
      {formError && <div className="alert alert-error">{formError}</div>}

      <Field label="Turf name" error={errors.name}>
        <input
          value={values.name}
          onChange={set('name')}
          placeholder="e.g. Green Arena 5-a-side"
          maxLength={100}
          autoFocus
        />
      </Field>

      <div className={`field${errors.sports ? ' has-error' : ''}`}>
        <span className="field-label" id="sports-label">
          Sports
        </span>
        <div className="chips" role="group" aria-labelledby="sports-label">
          {SPORTS.map((s) => (
            <button
              type="button"
              key={s}
              className={`chip${values.sports.includes(s) ? ' active' : ''}`}
              aria-pressed={values.sports.includes(s)}
              onClick={() => toggleSport(s)}
            >
              {sportLabel(s)}
            </button>
          ))}
        </div>
        {errors.sports ? (
          <span className="field-error">{errors.sports}</span>
        ) : (
          <span className="field-help">Pick every sport that can be played here.</span>
        )}
      </div>

      <Field
        label="Address"
        error={errors.address}
        help="Street and area. We pin it on the map so players can find you."
      >
        <textarea
          rows={2}
          value={values.address}
          onChange={set('address')}
          placeholder="e.g. Plot 12, Sector 18"
        />
      </Field>

      <Field label="City" help="Optional, but it helps us find the right location.">
        <input value={values.city} onChange={set('city')} placeholder="e.g. Noida" />
      </Field>

      {locationUnchanged && (
        <div className="location-preview">
          <iframe title="Turf location" src={mapEmbedUrl(initial.lat, initial.lng)} loading="lazy" />
          <div className="location-meta">
            <div className="muted small">
              Currently pinned at {initial.lat.toFixed(5)}, {initial.lng.toFixed(5)} ·{' '}
              <a href={mapLink(initial.lat, initial.lng)} target="_blank" rel="noreferrer">
                Open map ↗
              </a>
            </div>
            <div className="muted small">Change the address or city to move the pin.</div>
          </div>
        </div>
      )}

      <Field label="Price per hour" error={errors.pricePerHour}>
        <input
          type="number"
          inputMode="decimal"
          min="1"
          step="any"
          value={values.pricePerHour}
          onChange={set('pricePerHour')}
          placeholder="e.g. 1200"
        />
      </Field>

      <div className="grid-2">
        <Field label="Opens at" error={errors.openingTime}>
          <select value={values.openingTime} onChange={set('openingTime')}>
            {withValue(OPEN_TIMES, initial?.openingTime).map((t) => (
              <option key={t} value={t}>
                {formatTime(t)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Closes at" error={errors.closingTime}>
          <select value={values.closingTime} onChange={set('closingTime')}>
            {withValue(CLOSE_TIMES, initial?.closingTime).map((t) => (
              <option key={t} value={t}>
                {formatTime(t)}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <p className="muted small">Players book in 1-hour slots between these times.</p>

      <div className="form-actions">
        {onCancel && (
          <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={saving}>
            Cancel
          </button>
        )}
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Saving… (finding the address)' : submitLabel}
        </button>
      </div>
    </form>
  );
}

function Field({ label, error, help, children }) {
  return (
    <label className={`field${error ? ' has-error' : ''}`}>
      <span className="field-label">{label}</span>
      {children}
      {error ? <span className="field-error">{error}</span> : help && <span className="field-help">{help}</span>}
    </label>
  );
}
