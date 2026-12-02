import { ExternalLink, Moon, Sun } from 'lucide-react';
import { stripStega } from 'react-datocms/stega';
import type { AcaciaMapPlace } from './index';

export type PlaceCardLabels = { day: string; night: string; dayAndNight: string; maps: string };

/**
 * The card a marker opens on the Acacia Map: photo when there is one, name,
 * categories with their colour, the time of day, the crew's note, Instagram and
 * a Google Maps link. Rendered into the MapLibre popup by its own React root,
 * outside the next-intl provider, so its strings come in as props.
 */
export default function PlaceCard({
  place,
  labels,
}: {
  place: AcaciaMapPlace;
  labels: PlaceCardLabels;
}) {
  const name = stripStega(place.name);
  const moment =
    place.moment === 'day'
      ? labels.day
      : place.moment === 'night'
        ? labels.night
        : labels.dayAndNight;
  const MomentIcon = place.moment === 'night' ? Moon : Sun;
  // Search by name in Florence: Google then opens the place's own listing
  // (hours, reviews, directions) rather than a bare pin.
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${name}, Firenze`)}`;
  const handle = place.instagram ? stripStega(place.instagram).replace(/^@/, '').trim() : null;

  return (
    <article className="w-[18.5rem] max-w-[calc(100vw-3rem)] font-body">
      {place.image && (
        // eslint-disable-next-line @next/next/no-img-element -- imgix-sized, inside a map popup
        <img
          src={place.image.url}
          alt={place.image.alt ?? ''}
          width={640}
          height={360}
          className="aspect-video w-full object-cover"
        />
      )}
      <div className="px-5 pb-4 pt-4">
        <h3 className="font-heading text-h4 font-medium leading-tight text-dark">{place.name}</h3>
        <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-caption text-muted">
          {place.categories.map((c) => (
            <li key={c.id} className="flex items-center gap-1.5">
              <span
                className="size-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: c.color }}
                aria-hidden
              />
              {c.name}
            </li>
          ))}
          <li className="flex items-center gap-1.5">
            <MomentIcon size={13} strokeWidth={2} aria-hidden />
            {moment}
          </li>
        </ul>
        {place.description && (
          <p className="mt-3 line-clamp-4 text-body-sm leading-normal text-body sm:line-clamp-6">
            {place.description}
          </p>
        )}
        <div className="mt-4 flex items-center justify-between gap-3 border-t border-border-light pt-3 text-caption">
          {handle ? (
            <a
              href={`https://www.instagram.com/${encodeURIComponent(handle)}/`}
              target="_blank"
              rel="noopener noreferrer"
              className="truncate text-muted transition-colors hover:text-dark"
            >
              @{handle}
            </a>
          ) : (
            <span />
          )}
          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex shrink-0 items-center gap-1.5 font-semibold text-primary transition-colors hover:text-primary-hover"
          >
            {labels.maps}
            <ExternalLink size={14} strokeWidth={2} aria-hidden />
          </a>
        </div>
      </div>
    </article>
  );
}
