import { Link } from 'react-router-dom';
import { sportLabel } from '../api';
import { formatPrice, formatTimeRange, mapLink } from '../lib/format.js';

export function SportBadges({ sports }) {
  return (
    <span className="badges">
      {sports.map((s) => (
        <span key={s} className={`badge sport-${s}`}>
          {sportLabel(s)}
        </span>
      ))}
    </span>
  );
}

export default function TurfCard({ turf, canEdit }) {
  return (
    <article className="card turf-card">
      <div className="turf-card-head">
        <h3>
          <Link to={`/turfs/${turf.id}`} className="card-title-link">
            {turf.name}
          </Link>
        </h3>
        <SportBadges sports={turf.sports} />
      </div>

      <p className="turf-address">
        {turf.address}
        {turf.city && !turf.address.toLowerCase().includes(turf.city.toLowerCase()) && `, ${turf.city}`}
      </p>

      <dl className="turf-facts">
        <div>
          <dt>Price</dt>
          <dd>
            {formatPrice(turf.pricePerHour)}
            <span className="muted"> / hour</span>
          </dd>
        </div>
        <div>
          <dt>Open</dt>
          <dd>{formatTimeRange(turf.openingTime, turf.closingTime)}</dd>
        </div>
      </dl>

      <div className="turf-card-foot">
        {turf.lat != null && (
          <a href={mapLink(turf.lat, turf.lng)} target="_blank" rel="noreferrer">
            View on map ↗
          </a>
        )}
        <span className="push-right row-tight">
          {canEdit && (
            <Link to={`/turfs/${turf.id}/edit`} className="btn btn-ghost btn-sm">
              Edit
            </Link>
          )}
          {canEdit && turf.isActive && (
            <Link to={`/turfs/${turf.id}/promote`} className="btn btn-fb btn-sm" title="Post free slots to Facebook">
              <span aria-hidden="true">📣</span> Promote
            </Link>
          )}
          <Link to={`/turfs/${turf.id}`} className="btn btn-primary btn-sm">
            See slots
          </Link>
        </span>
      </div>
    </article>
  );
}
