'use client';

import { type Locale } from '@/i18n/config';
import { useTranslations } from 'next-intl';
import { stripStega } from 'react-datocms/stega';
import EditorialHero from '@/components/EditorialHero';
import StructuredTextContent from '@/components/StructuredTextContent';
import BeddyBar from '@/components/BeddyBar';
import ApartmentCard from '@/components/ApartmentCard';
import ApartmentFinder, { type FacetOption, type FinderItem } from '@/components/ApartmentFinder';
import { toHeroTone } from '@/lib/heroTone';
import { readFragment } from '@/lib/datocms/graphql';
import { IndexPageHeroFragment } from '@/components/EditorialHero/indexPageFragment';
import type { ResultOf } from 'gql.tada';
import type { query } from './page';

export type AccommodationsProps = { locale: Locale };

/** Anchor of the hosts' letter, linked from the top of the list. */
const LETTER_ID = 'acacia-letter';
type AccommodationsData = ResultOf<typeof query>;

/** Options ordered by how many homes carry them, most first. */
function byCount(entries: Map<string, { label: string; n: number }>): FacetOption[] {
  return [...entries]
    .sort((a, b) => b[1].n - a[1].n || a[1].label.localeCompare(b[1].label))
    .map(([key, { label }]) => ({ key, label }));
}

export default function AccommodationsContent({
  locale,
  data,
}: AccommodationsProps & { data: AccommodationsData }) {
  const t = useTranslations('listing');
  const page = data.page ? readFragment(IndexPageHeroFragment, data.page) : null;
  const { allApartments, allMoods, homePage } = data;

  // Moods point at apartments; the finder needs it the other way round.
  const moodsOf = new Map<string, string[]>();
  const moods: FacetOption[] = [];
  for (const mood of allMoods) {
    const ids = mood.relatedContent.flatMap((r) => ('id' in r ? [r.id] : []));
    if (ids.length === 0) continue;
    moods.push({ key: mood.slug, label: stripStega(mood.name ?? '').trim() });
    for (const id of ids) moodsOf.set(id, [...(moodsOf.get(id) ?? []), mood.slug]);
  }

  const districts = new Map<string, { label: string; n: number }>();
  const amenities = new Map<string, { label: string; n: number }>();
  const items: FinderItem[] = allApartments.map((apt) => {
    if (apt.district) {
      const d = districts.get(apt.district.slug);
      districts.set(apt.district.slug, {
        label: stripStega(apt.district.name ?? '').trim(),
        n: (d?.n ?? 0) + 1,
      });
    }
    // Only the amenities the editors mark as filters, under their short label.
    const filterAmenities = apt.amenities.filter((a) => a.isFilter && a.filterName);
    for (const a of filterAmenities) {
      const e = amenities.get(a.id);
      amenities.set(a.id, { label: stripStega(a.filterName ?? '').trim(), n: (e?.n ?? 0) + 1 });
    }
    return {
      id: apt.id,
      node: <ApartmentCard data={apt} locale={locale} divider />,
      sleeps: apt.sleeps ?? 0,
      district: apt.district?.slug ?? null,
      moods: moodsOf.get(apt.id) ?? [],
      amenities: filterAmenities.map((a) => a.id),
    };
  });

  // The hosts' own words, read once the visitor is already among the homes.
  const letter = page?.description?.value ? (
    <aside
      id={LETTER_ID}
      className="acacia-letter my-10 scroll-mt-24 rounded-card-lg bg-surface-warm px-8 py-12 sm:px-14 sm:py-16"
    >
      {/* Postmark: the brand and the city around an italic A. */}
      <svg className="acacia-letter-stamp" viewBox="0 0 120 120" aria-hidden>
        <defs>
          <path id="acacia-letter-ring" d="M60 60 m-44 0 a44 44 0 1 1 88 0 a44 44 0 1 1 -88 0" />
        </defs>
        <circle cx="60" cy="60" r="56" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="60" cy="60" r="33" fill="none" stroke="currentColor" strokeWidth="1" />
        <text fill="currentColor" fontSize="10.5" className="font-body font-semibold uppercase">
          <textPath href="#acacia-letter-ring" textLength="274" lengthAdjust="spacing">
            {t('letterStamp')}
          </textPath>
        </text>
        <text
          x="60"
          y="68"
          textAnchor="middle"
          fill="currentColor"
          fontSize="24"
          className="font-heading italic"
        >
          A
        </text>
      </svg>
      <h2 className="max-w-[80%] font-heading text-h3 text-dark">{t('letterTitle')}</h2>
      <StructuredTextContent
        data={page.description}
        className="mt-6 font-body text-body-sm text-body md:columns-2 md:gap-12 [&_p]:break-inside-avoid"
      />
      <p className="mt-8 font-heading text-h4 italic text-primary">{t('letterSign')}</p>
    </aside>
  ) : undefined;

  return (
    <>
      {/* Hero — driven by the single-instance `hero` block (title, subtitle,
          optional image); background tone comes from the `color` field. */}
      <EditorialHero
        tone={toHeroTone(page?.hero.color)}
        title={page?.hero.title ?? ''}
        subtitle={page?.hero.subtitle}
        image={page?.hero.featuredImage?.responsiveImage}
        priority
      />

      {/* Content scrolls BEHIND the hero — lower z-index. On mobile it also
          tucks up under the hero's diagonal (negative margin) so there's no
          white band; on desktop the finder's own -mt handles the overlap. */}
      <div className="relative z-0 -mt-8 lg:mt-0">
        <ApartmentFinder
          items={items}
          districts={byCount(districts)}
          moods={moods}
          amenities={byCount(amenities)}
          letter={letter}
          letterId={LETTER_ID}
        />

        {/* Beddy Booking Bar */}
        {homePage?.beddyId && (
          <section className="py-16 bg-surface-alt">
            <div className="mx-auto max-w-3xl px-8 text-center">
              <p className="font-body text-body-lg text-dark mb-8">{t('searchAvailability')}</p>
              <BeddyBar locale={locale} widgetCode={homePage.beddyId} />
            </div>
          </section>
        )}
      </div>
    </>
  );
}
