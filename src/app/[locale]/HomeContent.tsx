'use client';

import { useSyncExternalStore } from 'react';
import { type Locale } from '@/i18n/config';
import { useTranslations } from 'next-intl';
import { stripStega } from 'react-datocms/stega';
import { ArrowRight, MapPin } from 'lucide-react';
import { localizedPath } from '@/i18n/paths';
import ApartmentCard from '@/components/ApartmentCard';
import MoodCard from '@/components/MoodCard';
import DistrictCard from '@/components/DistrictCard';
import PoiCard from '@/components/PoiCard';
import SectionHeader from '@/components/SectionHeader';
import HtmlContent from '@/components/HtmlContent';
import Hero from '@/components/Hero';
import HomeChooser from '@/components/HomeChooser';
import CardSlider from '@/components/CardSlider';
import ScrollToBooking from '@/components/ScrollToBooking';
import BestRate from '@/components/BestRate';
import ReviewSpotlight from '@/components/ReviewSpotlight';
import SectionDock, { type DockItem } from '@/components/SectionDock';
import { readFragment } from '@/lib/datocms/graphql';
import { ReviewSpotlightFragment } from '@/components/ReviewSpotlight/fragment';
import { DistrictCardFragment } from '@/components/DistrictCard/fragment';
import type { ResultOf } from 'gql.tada';
import type { query } from './page';

export type HomeProps = { locale: Locale };
type HomeData = ResultOf<typeof query>;

// One random seed per page load, created on the client. The server snapshot is
// 0 (first review), so SSR and hydration agree; the client then swaps to the
// random pick. A client-side return to the home keeps the same pick.
let clientSeed: number | undefined;
const getClientSeed = () => (clientSeed ??= Math.random());
const getServerSeed = () => 0;
const subscribe = () => () => {};

/** Homes linked to a mood (its relatedContent), the finder's own source. */
const homesIn = (related: readonly { __typename: string }[]) =>
  related.filter((r) => r.__typename === 'ApartmentRecord').length;

/**
 * The home as a curated guide, not a portal: a photo and one sentence to
 * choose by (who, which mood, which part of town) that opens the finder; a
 * guest's words; the trip's moods; the neighbourhoods; the crew's own Florence;
 * the homes we'd pick; a note from the hosts; and an invitation to pick dates.
 */
export default function HomeContent({ locale, data }: HomeProps & { data: HomeData }) {
  const { homePage } = data;
  const seed = useSyncExternalStore(subscribe, getClientSeed, getServerSeed);
  const t = useTranslations('home');
  const tListing = useTranslations('listing');
  const tApartment = useTranslations('apartment');

  // The pool is deduped here, from `data`, to the most recent review per
  // apartment (realtime-safe: Draft Mode passes the raw subscription data). The
  // pick happens once per page load on the client; the server snapshot is index 0.
  const spotlightPool = (() => {
    const seen = new Set<string>();
    const out: typeof data.spotlightReviews = [];
    for (const item of data.spotlightReviews ?? []) {
      const slug = readFragment(ReviewSpotlightFragment, item).apartment?.slug;
      if (!slug || seen.has(slug)) continue;
      seen.add(slug);
      out.push(item);
      if (out.length >= 10) break;
    }
    return out;
  })();
  const spotlightReview = spotlightPool.length
    ? spotlightPool[Math.floor(seed * spotlightPool.length)]
    : null;

  // Choices for the hero sentence: only moods and districts that hold homes.
  const chooserMoods = data.allMoods
    .filter((m) => homesIn(m.relatedContent) > 0)
    .map((m) => ({ slug: m.slug, name: stripStega(m.name ?? '').trim() }));
  const districtsWithHomes = data.allDistricts.filter(
    (d) => d._allReferencingApartmentsMeta.count > 0,
  );
  const chooserDistricts = districtsWithHomes.map((d) => {
    const { slug, name } = readFragment(DistrictCardFragment, d);
    return { slug, name: stripStega(name ?? '').trim() };
  });
  const homeDistricts = districtsWithHomes.slice(0, 6);

  const heroImage = homePage?.heroPhoto?.[0]?.featuredImage?.responsiveImage;
  const moods = homePage?.moods ?? [];
  const apartments = homePage?.highlightedApartments ?? [];
  const crewPicks = data.crewPicks;

  const hasMoods = moods.length > 0;
  const hasDistricts = homeDistricts.length > 0;
  const hasCrew = crewPicks.length > 0;
  const hasApartments = apartments.length > 0;
  const hasLetter = !!homePage?.stayText;

  const href = (path: string) => `/${locale}${localizedPath(locale, path)}`;

  // Dock entries mirror the sections actually rendered below, in order.
  const dockItems: DockItem[] = [
    { id: 'home-top', label: t('navHome') },
    spotlightReview && { id: 'home-review', label: t('navReview') },
    hasMoods && { id: 'home-moods', label: t('navMoods') },
    hasDistricts && { id: 'home-districts', label: t('navDistricts') },
    hasCrew && { id: 'home-crew', label: t('navCrew') },
    hasApartments && { id: 'home-apartments', label: t('navApartments') },
    hasLetter && { id: 'home-letter', label: t('navLetter') },
  ].filter((x): x is DockItem => Boolean(x));

  return (
    <>
      <SectionDock items={dockItems} />

      <div id="home-top">
        <Hero
          title={homePage?.title ?? ''}
          subtitle={homePage?.subtitle}
          image={heroImage}
          locale={locale}
          priority
        >
          <HomeChooser locale={locale} moods={chooserMoods} districts={chooserDistricts} />
        </Hero>
      </div>

      {spotlightReview && (
        <div id="home-review" className="scroll-mt-24">
          <ReviewSpotlight key={spotlightReview.id} data={spotlightReview} locale={locale} />
        </div>
      )}

      {/* Travel by feeling: the moods, each with the homes picked for it. */}
      {hasMoods && (
        <section id="home-moods" className="scroll-mt-24 bg-surface py-20 lg:py-28">
          <div className="mx-auto max-w-6xl px-8">
            {homePage!.moodsHeader && <SectionHeader data={homePage!.moodsHeader} />}
            <ul className="grid grid-cols-1 gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {moods.map((mood) => {
                const n = homesIn(mood.relatedContent);
                return (
                  <li key={mood.id}>
                    <MoodCard data={mood} locale={locale} />
                    {n > 0 && (
                      <p className="mt-1 font-body text-caption text-muted">
                        {t('homesPicked', { count: n })}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      )}

      {/* Where to wake up: the neighbourhoods. */}
      {hasDistricts && (
        <section id="home-districts" className="scroll-mt-24 bg-surface-alt py-20 lg:py-28">
          <div className="mx-auto max-w-6xl px-8">
            <div className="mb-12 flex flex-wrap items-end justify-between gap-6">
              <div className="max-w-2xl">
                <h2 className="font-heading text-h2 font-normal leading-tight text-dark">
                  {t('districtsTitle')}
                </h2>
                <p className="mt-3 font-body text-body text-muted">{t('districtsIntro')}</p>
              </div>
              <a
                href={href('/florence/districts')}
                className="inline-flex items-center gap-2 font-body text-body-sm font-medium text-primary underline decoration-primary/30 underline-offset-4 hover:decoration-primary"
              >
                {t('allDistricts')}
                <ArrowRight size={16} strokeWidth={2} aria-hidden />
              </a>
            </div>
            <ul className="grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-3">
              {homeDistricts.map((d) => (
                <li key={readFragment(DistrictCardFragment, d).id}>
                  <DistrictCard data={d} locale={locale} />
                  <p className="mt-1 font-body text-caption text-muted">
                    {t('homesHere', { count: d._allReferencingApartmentsMeta.count })}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* The crew's Florence: a few of their places, and the way to the map. */}
      {hasCrew && (
        <section id="home-crew" className="scroll-mt-24 bg-surface-warm py-20 lg:py-28">
          <div className="mx-auto max-w-6xl px-8">
            <div className="mb-12 flex flex-wrap items-end justify-between gap-6">
              <div className="max-w-2xl">
                <h2 className="font-heading text-h2 font-normal leading-tight text-dark">
                  {t('crewTitle')}
                </h2>
                {homePage?.doText ? (
                  <HtmlContent
                    html={homePage.doText}
                    className="mt-3 font-body text-body text-muted"
                  />
                ) : (
                  <p className="mt-3 font-body text-body text-muted">{t('crewIntro')}</p>
                )}
              </div>
              <a
                href={href('/map')}
                className="inline-flex items-center gap-2 rounded-pill bg-primary px-6 py-3 font-body text-body-sm font-medium text-white transition-colors hover:bg-primary-hover"
              >
                <MapPin size={16} strokeWidth={2} aria-hidden />
                {t('openMap')}
              </a>
            </div>
            <ul className="grid grid-cols-1 items-start gap-x-8 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
              {crewPicks.map((poi, i) => (
                <li key={poi.id}>
                  <PoiCard data={poi} pinned index={i} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* The homes we'd pick, then the whole finder. */}
      {hasApartments && (
        <section id="home-apartments" className="scroll-mt-24 bg-surface py-20 lg:py-28">
          <div className="mx-auto max-w-6xl px-8">
            {homePage!.highlightsHeader && <SectionHeader data={homePage!.highlightsHeader} />}
            <CardSlider
              label={t('navApartments')}
              items={apartments.map((apartment) => ({
                id: apartment.id,
                node: <ApartmentCard data={apartment} locale={locale} />,
              }))}
              footer={
                <a
                  href={href('/florence/accommodations')}
                  className="group/all inline-flex items-center gap-2 font-body text-body-sm font-medium text-primary underline decoration-primary/30 underline-offset-4 hover:decoration-primary"
                >
                  {t('allHomes')}
                  <ArrowRight
                    size={16}
                    strokeWidth={2}
                    aria-hidden
                    className="transition-transform group-hover/all:translate-x-0.5"
                  />
                </a>
              }
            />
          </div>
        </section>
      )}

      {/* A note from the hosts, the CMS "stay" text in their own voice. */}
      {hasLetter && (
        <section id="home-letter" className="scroll-mt-24 bg-surface pb-20 lg:pb-28">
          <div className="mx-auto max-w-4xl px-8">
            <aside className="acacia-letter rounded-card-lg bg-surface-warm px-8 py-12 sm:px-14 sm:py-16">
              <h2 className="font-heading text-h3 text-dark">{t('letterTitle')}</h2>
              <HtmlContent
                html={homePage!.stayText!}
                className="mt-6 font-body text-body text-dark"
              />
              <p className="mt-8 font-heading text-h4 italic text-primary">
                {tListing('letterSign')}
              </p>
            </aside>
          </div>
        </section>
      )}

      {/* The end is an invitation to pick dates. */}
      <section className="bg-primary py-16 text-center lg:py-20">
        <div className="mx-auto max-w-2xl px-8">
          <p className="font-heading text-h2 font-normal italic text-white">{t('closingTitle')}</p>
          <p className="mt-3 font-body text-body-lg text-white/80">{t('closingText')}</p>
          <div className="mt-8 flex flex-col items-center gap-3">
            <ScrollToBooking className="cursor-pointer rounded-pill bg-white px-7 py-3 font-body text-body-sm font-medium text-primary transition-colors hover:bg-surface-warm">
              {tApartment('book')}
            </ScrollToBooking>
            <BestRate on="dark" />
          </div>
        </div>
      </section>
    </>
  );
}
