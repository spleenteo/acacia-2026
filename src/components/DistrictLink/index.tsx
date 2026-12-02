'use client';

import type { Locale } from '@/i18n/config';
import { modelPath } from '@/i18n/paths';
import { useTranslations } from 'next-intl';
import type { FragmentOf } from '@/lib/datocms/graphql';
import type { ResponsiveImageFragment } from '@/components/ResponsiveImage';
import ResponsiveImage from '@/components/ResponsiveImage';
import HtmlContent from '@/components/HtmlContent';
import Link from 'next/link';
import { readFragment } from '@/lib/datocms/graphql';
import { PoiCardFragment } from '@/components/PoiCard/fragment';
import { PoiNoteTile } from '@/components/PoiCard';

type Props = {
  name: string;
  slug: string;
  locale: Locale;
  abstract?: string | null;
  description?: string | null;
  image?: FragmentOf<typeof ResponsiveImageFragment> | null;
  /** POIs linked to this district (nearby places). */
  pois?: FragmentOf<typeof PoiCardFragment>[];
};

export default function DistrictLink({
  name,
  slug,
  locale,
  abstract,
  description,
  image,
  pois = [],
}: Props) {
  const t = useTranslations('listing');
  const href = modelPath('district', slug, locale)!;
  // Up to four places, those with a photo first; a place without one (some
  // never get one) shows a note tile in the photo slot instead.
  const places = pois
    .map((p) => ({ raw: p, place: readFragment(PoiCardFragment, p) }))
    .sort(
      (a, b) =>
        Number(!!b.place.featuredImage?.responsiveImage) -
        Number(!!a.place.featuredImage?.responsiveImage),
    );

  return (
    <div className="py-20 lg:py-28 bg-surface-alt">
      <div className="mx-auto max-w-7xl px-5 md:px-8">
        {/* The district photo is the cover, with the name set on it. */}
        {image ? (
          <div className="district-cover relative aspect-video overflow-hidden rounded-card-xl lg:aspect-[21/9]">
            <ResponsiveImage data={image} />
            <h2 className="district-cover-title absolute inset-x-6 bottom-5 z-10 font-heading italic text-white md:left-10 md:bottom-8">
              <Link href={href} className="hover:underline decoration-1 underline-offset-[0.12em]">
                {name}
              </Link>
            </h2>
          </div>
        ) : (
          <h2 className="font-heading italic text-h1 text-dark">
            <Link href={href} className="hover:text-primary transition-colors duration-300">
              {name}
            </Link>
          </h2>
        )}

        {/* Abstract as a serif lead; the long description is a teaser that
            fades out and sends the reader to the district page. */}
        {(abstract || description) && (
          <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-x-16">
            {abstract && <HtmlContent html={abstract} className="district-lead prose-acacia" />}
            {description && (
              <div>
                <HtmlContent
                  html={description}
                  className="district-teaser font-body text-body text-muted leading-relaxed prose-acacia"
                />
                <Link
                  href={href}
                  className="mt-3 inline-block font-body text-caption font-medium text-primary uppercase tracking-wider hover:text-primary-hover transition-colors"
                >
                  {t('continueReading')} &rarr;
                </Link>
              </div>
            )}
          </div>
        )}

        {/* POIs that link to this district; only those with a photo make a card. */}
        {places.length > 0 && (
          <div className="mt-14">
            <div className="mb-5 flex items-baseline justify-between gap-4">
              <h3 className="font-heading italic text-h3 text-dark">{t('placesNearby')}</h3>
              <Link
                href={href}
                className="shrink-0 font-body text-caption font-medium text-primary uppercase tracking-wider hover:text-primary-hover transition-colors"
              >
                {t('allPlaces', { count: places.length })} &rarr;
              </Link>
            </div>
            <ul className="grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-6">
              {places.slice(0, 4).map(({ raw, place }) => (
                <li key={place.id} className="flex flex-col">
                  {/* Name and category head the place, then its photo or, when
                      it has none, a note tile: read the same way either way. */}
                  <p className="font-heading text-h4 leading-snug text-dark">{place.name}</p>
                  <p className="mb-3 font-body text-caption text-muted">
                    {place.category[0]?.name ?? '\u00a0'}
                  </p>
                  {place.featuredImage?.responsiveImage ? (
                    <div className="district-place-photo relative mt-auto aspect-[4/5] overflow-hidden rounded-card-lg">
                      <ResponsiveImage data={place.featuredImage.responsiveImage} />
                    </div>
                  ) : (
                    <PoiNoteTile data={raw} className="mt-auto aspect-[4/5] overflow-hidden" />
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
