'use client';

import { type FragmentOf, readFragment } from '@/lib/datocms/graphql';
import { stripStega } from 'react-datocms/stega';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowRight, MapPin, Moon, Sun } from 'lucide-react';
import { PlaceGlyph } from '@/components/PoiMap/core';
import { localizedPath } from '@/i18n/paths';
import type { Locale } from '@/i18n/config';
import ResponsiveImage from '@/components/ResponsiveImage';
import { PoiCardFragment } from './fragment';

type Props = {
  data: FragmentOf<typeof PoiCardFragment>;
};

/** On the crew's board: held by a magnet, tilted by its position. */
type PinProps = { pinned?: boolean; index?: number };

type IconProps = { className?: string };

/** Location pin — precedes the "Acacia map for …" label. */
function PinIcon({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
    >
      <path d="M21 10c0 6-9 12-9 12s-9-6-9-12a9 9 0 0 1 18 0z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  );
}

function SunIcon({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  );
}

function MoonIcon({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
    >
      <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
    </svg>
  );
}

/** Instagram glyph — a visual cue next to the handle (no external link). */
function InstagramIcon({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
    >
      <rect x="2" y="2" width="20" height="20" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

// night_day drives the box tint (neutral / warm day / cool night). The moon+sun
// pair is always shown; the irrelevant one is dimmed.
const BOX: Record<string, string> = {
  anytime: 'bg-surface-alt',
  day: 'bg-surface-warm',
  night: 'bg-slate/20',
};

/**
 * POI card — a place the crew suggests, shown among a district's or mood's
 * content. Two chips open it: the category with its CMS icon (the same glyph as
 * on the Acacia Map) and the moment of the day, tinted golden for day, navy for
 * night, split for both. Below, the name and the description as the crew's
 * note, signed; at the foot, the way to the Acacia Map. With `pinned` it is a
 * note held on the crew's board by a magnet, slightly askew. Only name +
 * category are guaranteed; thumbnail, description and Instagram are optional.
 */
export default function PoiCard({ data, pinned = false, index = 0 }: Props & PinProps) {
  const t = useTranslations('poi');
  const locale = useLocale() as Locale;
  const poi = readFragment(PoiCardFragment, data);
  const image = poi.featuredImage;
  const thumb = image?.responsiveImage;
  const focal = image?.focalPoint;
  const objectPosition = focal ? `${focal.x * 100}% ${focal.y * 100}%` : undefined;
  // `category` is a multi-link: a POI can sit in several categories. Their
  // names are joined; the first one's icon stands for the place.
  const categoryNames = (poi.category ?? []).map((c) => c.name).filter(Boolean);
  const category = categoryNames.length > 0 ? categoryNames.join(', ') : undefined;
  const icon = poi.category?.[0]?.icon ?? null;
  const moment = stripStega(poi.nightDay ?? 'anytime');
  const sunActive = moment === 'day' || moment === 'anytime';
  const moonActive = moment === 'night' || moment === 'anytime';
  const momentLabel =
    moment === 'day' ? t('dayTime') : moment === 'night' ? t('nightTime') : t('nightAndDay');
  const mapHref = `/${locale}${localizedPath(locale, '/map')}`;
  const tilt = pinned ? (index % 2 === 0 ? 'rotate-[0.6deg]' : '-rotate-[0.6deg]') : '';

  return (
    <article
      className={`poi-note @container relative rounded-card bg-card p-5 ring-1 ring-border-light ${
        pinned ? `poi-note--pinned ${tilt}` : ''
      }`}
    >
      <div className="flex flex-wrap items-center gap-2">
        {category && (
          <span className="inline-flex min-w-0 items-center gap-1.5 rounded-pill bg-primary-pale py-1 pl-1 pr-3 font-body text-caption font-medium text-primary">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary text-white">
              <PlaceGlyph icon={icon} size={13} />
            </span>
            {category}
          </span>
        )}
        <span
          className="poi-moment inline-flex items-center gap-1.5 rounded-pill px-2.5 py-1 font-body text-caption font-medium"
          data-moment={moment}
        >
          {moonActive && <Moon size={14} strokeWidth={2} aria-hidden />}
          {sunActive && <Sun size={14} strokeWidth={2} aria-hidden />}
          {momentLabel}
        </span>
      </div>
      <div className="mt-4 flex flex-col gap-4 @[24rem]:flex-row">
        {thumb && (
          <div className="relative h-32 w-full shrink-0 overflow-hidden rounded-sm @[24rem]:h-auto @[24rem]:w-20 @[24rem]:self-stretch">
            <ResponsiveImage
              data={thumb}
              pictureStyle={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
              imgStyle={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition }}
            />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <h3 className="font-heading text-h3 font-normal italic leading-tight text-dark">
            {poi.name}
          </h3>
          {poi.description && (
            <p className="mt-3 border-l-2 border-gold-soft pl-3 font-body text-body-sm text-dark [text-wrap:pretty]">
              {poi.description}
            </p>
          )}
          <p className="mt-3 font-heading text-body-sm italic text-primary">— {t('crewSign')}</p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-border-light pt-3 font-body text-caption">
        <a
          href={mapHref}
          className="group/map inline-flex items-center gap-1.5 font-medium text-primary"
        >
          <MapPin size={15} strokeWidth={2} aria-hidden />
          {t('openMap')}
          <ArrowRight
            size={14}
            strokeWidth={2}
            aria-hidden
            className="transition-transform group-hover/map:translate-x-0.5"
          />
        </a>
        {poi.instagram && (
          <span className="inline-flex items-center gap-1.5 text-muted">
            <InstagramIcon className="h-3.5 w-3.5 shrink-0" />
            {poi.instagram}
          </span>
        )}
      </div>
    </article>
  );
}

/**
 * Stand-in for a POI photo where the place has none (some never will): the
 * same day/night tint as PoiCard, with the moment, the description and the
 * Instagram handle. Fills whatever box it is given (e.g. a 4:5 photo slot);
 * name and category are left to the caller, which shows them under every
 * place alike. "Anytime" goes white rather than sage: the tile usually sits on
 * a sage band, where the PoiCard tint would vanish.
 */
const TILE: Record<string, string> = { ...BOX, anytime: 'bg-card' };

export function PoiNoteTile({ data, className = '' }: Props & { className?: string }) {
  const t = useTranslations('poi');
  const poi = readFragment(PoiCardFragment, data);
  const moment = stripStega(poi.nightDay ?? 'anytime');
  const sunActive = moment === 'day' || moment === 'anytime';
  const moonActive = moment === 'night' || moment === 'anytime';
  const momentLabel =
    moment === 'day' ? t('dayTime') : moment === 'night' ? t('nightTime') : t('nightAndDay');

  return (
    <div
      className={`flex flex-col rounded-card-lg p-4 sm:p-5 ${TILE[moment] ?? TILE.anytime} ${className}`}
    >
      <div className="flex items-center gap-2">
        <MoonIcon className={`h-4 w-4 ${moonActive ? 'text-dark' : 'text-dark/20'}`} />
        <SunIcon className={`h-4 w-4 ${sunActive ? 'text-dark' : 'text-dark/20'}`} />
        <span className="sr-only sm:not-sr-only font-body text-caption text-muted">
          {momentLabel}
        </span>
      </div>
      {poi.description && (
        <p className="mt-3 line-clamp-4 font-body text-caption text-dark sm:mt-4 sm:line-clamp-6 sm:text-body-sm">
          {poi.description}
        </p>
      )}
      {poi.instagram && (
        <p className="mt-auto flex min-w-0 items-center gap-1.5 pt-3 font-body text-caption text-muted">
          <InstagramIcon className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{poi.instagram}</span>
        </p>
      )}
    </div>
  );
}
