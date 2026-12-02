'use client';

import type { FragmentOf } from '@/lib/datocms/graphql';
import type { Locale } from '@/i18n/config';
import { useTranslations } from 'next-intl';
import InViewSection from '@/components/InViewSection';
import ApartmentCard from '@/components/ApartmentCard';
import { type ApartmentCardFragment } from '@/components/ApartmentCard/fragment';
import { MoodCardFragment } from '@/components/MoodCard';
import { readFragment } from '@/lib/datocms/graphql';
import { modelPath } from '@/i18n/paths';
import ResponsiveImage from '@/components/ResponsiveImage';
import Link from 'next/link';

type Props = {
  apartments: FragmentOf<typeof ApartmentCardFragment>[];
  moods: FragmentOf<typeof MoodCardFragment>[];
  locale: Locale;
  /** Rendered in the moods copy ("Agave is a good fit for…"). */
  apartmentName?: string;
};

export default function RelatedContent({ apartments, moods, locale, apartmentName = '' }: Props) {
  const t = useTranslations('apartment');

  if (apartments.length === 0 && moods.length === 0) return null;
  const moodItems = moods.map((m) => readFragment(MoodCardFragment, m));

  return (
    <section className="py-20 lg:py-28 bg-surface">
      <div className="mx-auto max-w-7xl px-5 md:px-8">
        {/* Similar apartments */}
        {apartments.length > 0 && (
          <div className={moods.length > 0 ? 'mb-20' : ''}>
            <InViewSection className="mb-10">
              <p className="font-body text-label uppercase tracking-[0.22em] text-primary font-medium mb-2">
                {t('similarLabel')}
              </p>
              <h2 className="font-heading text-h2 text-dark">
                <em>{t('similarTitle')}</em>
              </h2>
            </InViewSection>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
              {apartments.map((apt, i) => (
                <ApartmentCard key={i} data={apt} locale={locale} />
              ))}
            </div>
          </div>
        )}

        {/* Moods this home suits: secondary information, so a compact band
            rather than a full card grid (live review, density 1.25). */}
        {moodItems.length > 0 && (
          <div className="grid gap-7 rounded-card-xl bg-surface-alt px-7.5 py-10 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:items-center lg:gap-x-14 lg:px-15 lg:py-14">
            <div>
              <h2 className="font-heading italic text-h3 text-dark text-balance">
                {t('moodsFitTitle')}
              </h2>
              <p className="mt-3 font-body text-body text-muted">
                {t('moodsFitBody', { name: apartmentName })}
              </p>
            </div>
            <ul className="grid gap-4 sm:grid-cols-2">
              {moodItems.map((mood) => (
                <li key={mood.id}>
                  <Link
                    href={modelPath('mood', mood.slug, locale)!}
                    className="flex items-center gap-4 rounded-card-lg bg-card p-3 transition-shadow duration-300 hover:shadow-card-hover"
                  >
                    {mood.image?.responsiveImage && (
                      <span className="mood-fit-thumb relative size-18 flex-none overflow-hidden rounded-card">
                        <ResponsiveImage data={mood.image.responsiveImage} />
                      </span>
                    )}
                    <span className="min-w-0">
                      <span className="block font-heading italic text-h4 text-dark">
                        {mood.name}
                      </span>
                      {mood.claim && (
                        <span className="block font-body text-body-sm text-muted line-clamp-2">
                          {mood.claim}
                        </span>
                      )}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
