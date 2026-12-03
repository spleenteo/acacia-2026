'use client';

import { useEffect, useRef } from 'react';
import BestRate from '@/components/BestRate';
import { type Locale } from '@/i18n/config';
import { useTranslations } from 'next-intl';
import { stripStega } from 'react-datocms/stega';
import type { FragmentOf } from '@/lib/datocms/graphql';
import ResponsiveImage from '@/components/ResponsiveImage';
import PhotoLightbox from '@/components/PhotoLightbox';
import { toSlide } from '@/components/Lightbox/toSlide';
import EssentialsList, { EssentialFragment } from '@/components/EssentialsList';
import AmenitiesList from '@/components/AmenitiesList';
import ComfortsList, { ComfortFragment } from '@/components/ComfortsList';
import InfoDetail from '@/components/InfoDetail';
import KeyFacts from '@/components/KeyFacts';
import DistrictLink from '@/components/DistrictLink';
import BookingSidebar from '@/components/BookingSidebar';
import { WhatWeLoveIntro, WhatWeLoveGallery } from '@/components/WhatWeLove';
import { FeaturedSlideshowFragment } from '@/components/WhatWeLove/fragment';
import HomeTruths from '@/components/HomeTruths';
import ReviewsList from '@/components/ReviewsList';
import RelatedContent from '@/components/RelatedContent';
import ScrollToBooking from '@/components/ScrollToBooking';
import { useBooking } from '@/components/BookingModal';
import { OverDarkHeader } from '@/components/HeaderTheme';
import { type ApartmentCardFragment } from '@/components/ApartmentCard/fragment';
import { type MoodCardFragment } from '@/components/MoodCard';
import { PoiCardFragment } from '@/components/PoiCard/fragment';
import { readFragment } from '@/lib/datocms/graphql';
import { pickHeroColor, isLightColor, pickPillColors } from '@/lib/heroColor';
import { useHeroDiagonal } from '@/lib/useHeroDiagonal';
import { useHeroPin } from '@/lib/useHeroPin';
import { whatsappUrl } from '@/lib/whatsapp';
import type { ResultOf } from 'gql.tada';
import type { query as apartmentDetailQuery } from './page';

export type ApartmentDetailProps = {
  locale: Locale;
  essentials: FragmentOf<typeof EssentialFragment>[];
  reviews: {
    id: string;
    name: string;
    title: string | null;
    quote: string;
    date: string;
    channel: string | null;
  }[];
  similarApartments: FragmentOf<typeof ApartmentCardFragment>[];
  relatedMoods: FragmentOf<typeof MoodCardFragment>[];
  districtPois: FragmentOf<typeof PoiCardFragment>[];
};
type ApartmentDetailData = ResultOf<typeof apartmentDetailQuery>;

export default function ApartmentDetailContent({
  locale,
  essentials,
  reviews,
  similarApartments,
  relatedMoods,
  districtPois,
  data,
}: ApartmentDetailProps & { data: ApartmentDetailData }) {
  const t = useTranslations('apartment');
  const tGallery = useTranslations('gallery');
  const { apartment } = data;

  // On navigation to another apartment, reset scroll to top so the new hero
  // opens at its full size instead of appearing already in its sticky/collapsed
  // state (the shared layout otherwise keeps the previous scroll position).
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [apartment?.id]);

  // The header's Book CTA does not know which apartment is on screen: register
  // this one's Beddy widget so it opens it rather than the site-wide one, and
  // its name and district so the modal says which house is being booked.
  const { setPageBooking } = useBooking();
  const beddyId = apartment?.beddyId ?? null;
  const houseName = apartment?.name ?? null;
  const districtName = apartment?.district?.name ?? null;
  useEffect(() => {
    setPageBooking(
      houseName ? { widgetCode: beddyId, name: houseName, district: districtName } : null,
    );
    return () => setPageBooking(null);
  }, [beddyId, houseName, districtName, setPageBooking]);

  // While the closing band (which carries its own booking and WhatsApp
  // buttons) is on screen, the floating WhatsApp button and the mobile booking
  // bar would be second copies of the same actions right beside it; likewise,
  // while the hero's own booking button is visible the header one is a
  // duplicate. Flag the root so global.css steps the copies aside.
  const ctaBandRef = useRef<HTMLElement>(null);
  const heroCtaRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = document.documentElement;
    const watch = (el: Element | null, flag: string) => {
      if (!el) return () => {};
      const observer = new IntersectionObserver(([entry]) => {
        root.toggleAttribute(flag, entry.isIntersecting);
      });
      observer.observe(el);
      return () => {
        observer.disconnect();
        root.removeAttribute(flag);
      };
    };
    const stopBand = watch(ctaBandRef.current, 'data-inline-cta');
    const stopHero = watch(heroCtaRef.current, 'data-hero-cta');
    return () => {
      stopBand();
      stopHero();
    };
  }, [apartment?.id]);

  // Fade the hero photo out the moment the hero pins (desktop sticky). It's not
  // visible once collapsed, so rather than clip it we cross-fade to the solid
  // colour. The pin tracking + sticky `top` value live in useHeroPin.
  const { ref: heroRef, pinned: heroPinned } = useHeroPin<HTMLElement>();

  // Animated diagonal bottom edge — direction seeded per apartment, depth grows
  // past 1600px, and it wipes in on mount / on navigation to another apartment.
  // Pinned, the cut is flattened so the compact bottom row clears it even where
  // the wide-screen depth (72px) would run through the stat line.
  const { clipPath: heroClip, cut: heroCut } = useHeroDiagonal(apartment?.id ?? '', {
    cap: heroPinned ? 30 : undefined,
  });

  if (!apartment) return null;

  // Solid hero background drawn from the photo's palette, snapped toward the
  // Japan Fish hues. With an image the title sits over a dark gradient → white;
  // without one it sits on the solid colour, so adapt to its luminance.
  const heroColor = pickHeroColor(apartment.featuredImage?.colors);
  const heroOnImage = !!apartment.featuredImage?.responsiveImage;
  // Once the photo has faded out (no image, or pinned on desktop) the copy sits
  // directly on the solid colour, so flip to dark text when that colour is light.
  const heroTextDark = (!heroOnImage || heroPinned) && isLightColor(heroColor);
  // Two more palette colours (distinct from the hero) for the coloured fact pills.
  const [pillA, pillB] = pickPillColors(apartment.featuredImage?.colors, heroColor);

  const keyFacts = apartment.infoDetail.filter((i) => i.__typename === 'InfoTextBlockRecord');
  const addresses = apartment.infoDetail.filter((i) => i.__typename === 'InfoAddressBlockRecord');

  // Essentials are shared by every apartment: a comfort with the same wording
  // would only repeat one of them a few lines further down.
  const essentialNames = new Set(
    essentials.map((e) => stripStega(readFragment(EssentialFragment, e).name)),
  );
  const comforts = apartment.comforts.filter(
    (c) => !essentialNames.has(stripStega(readFragment(ComfortFragment, c).name)),
  );

  return (
    <>
      {/* ── Hero — photo from the top with overlaid copy, sitting on the solid
          photo-derived colour. The coloured panel has a diagonal bottom edge. ── */}
      <section
        ref={heroRef}
        className={`pointer-events-none hero-pin mb-0 lg:mb-14 pb-10 hero-pin-top ${
          heroPinned ? 'md:pb-3.5' : 'md:pb-16'
        }`}
        style={{
          marginTop: 'calc(var(--header-height) * -1)',
          // position/z/top come from `hero-pin` + `hero-pin-top` (global.css):
          // sticky + pin offset only once the viewport is tall enough (≥820px),
          // gated by HEIGHT not width. Hand-written so it ships in production and
          // so no Tailwind position/top utility overrides it.
          transition: 'padding 500ms ease',
        }}
      >
        {/* Coloured panel with the diagonal bottom edge — its own clipped layer
            (not the section) so the Acacia Reward badge can straddle the diagonal
            without being clipped. Direction seeded per apartment, depth grows past
            1600px, wipes in on mount/navigation (see useHeroDiagonal). */}
        <div
          aria-hidden
          className="absolute inset-0"
          style={{
            backgroundColor: heroColor,
            clipPath: heroClip,
            transition: 'clip-path 700ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
          data-motion
        />

        {/* Dark photo / colour hero → transparent white header until scrolled. */}
        {(heroOnImage || !isLightColor(heroColor)) && <OverDarkHeader />}

        {/* Full-bleed on mobile; contained + rounded from md up. */}
        <div className="pointer-events-auto relative md:mx-auto md:max-w-7xl md:px-8">
          <div
            className={`hero-photo relative overflow-hidden md:rounded-card transition-shadow duration-500 ${
              heroPinned ? 'md:shadow-none' : 'md:shadow-card-hover'
            }`}
          >
            {apartment.featuredImage?.responsiveImage && (
              <ResponsiveImage
                data={apartment.featuredImage.responsiveImage}
                pictureClassName={`absolute inset-0 w-full h-full transition-opacity duration-[350ms] ${
                  heroPinned ? 'opacity-0' : 'opacity-100'
                }`}
                imgClassName="w-full h-full object-cover object-center"
                imgStyle={{ maxWidth: 'none', height: '100%', aspectRatio: 'unset' }}
                priority
              />
            )}

            {/* Legibility gradient (only meaningful when there's an image), fades
                out together with the photo when the hero pins. */}
            {heroOnImage && (
              <div
                className={`absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent transition-opacity duration-[350ms] ${
                  heroPinned ? 'opacity-0' : 'opacity-100'
                }`}
              />
            )}

            {/* Overlaid copy — bottom-left. */}
            {/* Pinned on desktop the copy band tightens: smaller name, CTA lifted
                beside it, less padding below (useHeroPin + .hero-pin-top). */}
            <div
              className={`absolute inset-x-0 bottom-0 z-10 p-6 transition-[padding] duration-500 md:p-10 ${
                heroPinned ? 'lg:pb-7.5' : ''
              }`}
            >
              <h1
                className={[
                  'font-heading font-semibold text-h1 md:text-hero leading-none max-w-3xl transition-[color,font-size] duration-500',
                  heroPinned ? 'lg:text-[3.25rem]' : '',
                  heroTextDark ? 'text-dark' : 'text-white',
                ].join(' ')}
              >
                {apartment.name}
              </h1>

              {/* Key facts — two coloured pills (palette colours) + a stat line.
                  Copy comes from `src/messages/*.json` (ICU plurals). */}
              {(() => {
                const beds = apartment.bedrooms ?? 0;
                const baths = apartment.bathrooms ?? 0;
                // The category name is the editor's own label ("Monolocale",
                // "Appartamento 2 camere", "Villa") and already embeds the room
                // count, so it is shown as is; the computed label is only a
                // fallback for a house without a category.
                const bedLabel = apartment.category?.name || t('bedLabel', { count: beds });
                const pillClass =
                  'inline-block font-body font-medium text-label uppercase tracking-[0.15em] text-white px-3 py-1.5 rounded-sm';
                const gold = (v: React.ReactNode) => (
                  <span
                    className={[
                      'font-medium transition-colors duration-500',
                      heroPinned ? (heroTextDark ? 'text-dark' : 'text-white') : 'text-gold',
                    ].join(' ')}
                  >
                    {v}
                  </span>
                );
                return (
                  <>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <span className={pillClass} style={{ backgroundColor: pillA }}>
                        {bedLabel}
                      </span>
                      {apartment.district && (
                        <a
                          href="#district"
                          onClick={(e) => {
                            // Scroll in JS so we never touch the URL — a bare
                            // "#district" href was resolving against the path
                            // directory and dropping the apartment slug.
                            e.preventDefault();
                            const reduce = window.matchMedia(
                              '(prefers-reduced-motion: reduce)',
                            ).matches;
                            document
                              .getElementById('district')
                              ?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
                          }}
                          className={`${pillClass} cursor-pointer transition-opacity hover:opacity-85`}
                          style={{ backgroundColor: pillB }}
                        >
                          {t('inDistrict', { district: apartment.district.name })}
                        </a>
                      )}
                    </div>
                    {/* Stat line + Check availability share a row, vertically
                        centred so the CTA's middle lines up with the stat copy.
                        Tight `mt-2` keeps the stat line close to the pills above. */}
                    <div className="mt-2 flex items-center justify-between gap-4">
                      <p
                        className={[
                          'font-body text-body-lg leading-snug transition-colors duration-500',
                          heroTextDark ? 'text-dark/75' : 'text-white/85',
                        ].join(' ')}
                      >
                        {apartment.houseBadge?.label && <>{apartment.houseBadge.label}, </>}
                        {gold(apartment.sleeps)} {t('sleepsWord')}
                        {', '}
                        {gold(baths)} {t('bathWord', { count: baths })}
                      </p>
                      <div
                        ref={heroCtaRef}
                        className={`hidden shrink-0 lg:block ${
                          heroPinned ? 'lg:absolute lg:right-10 lg:top-10' : ''
                        }`}
                      >
                        <ScrollToBooking
                          widgetCode={apartment.beddyId}
                          className="cursor-pointer rounded-pill bg-primary px-8 py-3.5 font-body text-body font-medium tracking-wide text-white transition-colors duration-300 hover:bg-primary-hover"
                        >
                          {t('book')}
                        </ScrollToBooking>
                        <BestRate
                          on={heroTextDark ? 'light' : 'dark'}
                          className="mt-2 flex justify-center transition-colors duration-500"
                        />
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>

            {/* View gallery — small pill top-right on mobile; plain text link at
                mid-height right edge from md up. */}
            {apartment.featuredSlideshow.length > 0 && (
              <div className="absolute right-4 top-[calc(var(--header-height)+12px)] z-20 md:right-5 md:top-1/2 md:-translate-y-1/2">
                <PhotoLightbox
                  slides={apartment.featuredSlideshow
                    .map((f) => readFragment(FeaturedSlideshowFragment, f))
                    .filter((img) => img.full)
                    .map((img) => toSlide(img.full!, img.title || img.alt))}
                  label={t('allPhotos')}
                  variant="plain"
                />
              </div>
            )}
          </div>
        </div>

        {/* Acacia Reward badge — centred on the background's diagonal, body-white
            and borderless so it reads as the white body punching up through the
            coloured panel. Part of the sticky hero, so it fades out on pin like
            the photo. translate-y centres the pill on the diagonal edge. */}
        {apartment.acaciaReward && (
          <div
            className={`pointer-events-none absolute inset-x-0 z-20 flex justify-center ${
              heroPinned ? 'opacity-0' : 'opacity-100'
            }`}
            // Bottom sits at cut/2 so the pill's centre (translate-y-1/2) lands
            // exactly on the diagonal at the page centre; transition it in sync
            // with the clip-path so the badge rides the diagonal as it wipes in.
            style={{
              bottom: heroCut / 2,
              transition: 'bottom 700ms cubic-bezier(0.22, 1, 0.36, 1), opacity 350ms ease',
            }}
          >
            <div className="flex translate-y-1/2 items-center gap-2 rounded-pill bg-surface px-5 py-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/acacia-isologo.svg" alt="" className="h-6 w-6" />
              <span className="font-body text-caption font-medium tracking-wide text-dark">
                {t('acaciaReward')}
              </span>
            </div>
          </div>
        )}
      </section>

      {/* Content scrolls BEHIND the hero — on mobile it tucks up under the
          hero's diagonal (negative margin) so there's no white band. */}
      <div className="relative z-0 -mt-8 lg:mt-0">
        {/* ── Intro, then facts ── A side column ran out long before the
            description or the photo flow did and left a void beside one of
            them, so the facts run as their own full-width band instead: a
            guest reads the description, then checks the facts, then sees the
            photos. */}
        <div className="mx-auto max-w-7xl px-5 md:px-8 pt-[68px] pb-16 lg:pt-10 lg:pb-24">
          <div>
            <div className="min-w-0">
              <KeyFacts data={keyFacts as never} label={t('info')} />

              {(apartment.claim || apartment.description) && (
                <section>
                  <WhatWeLoveIntro
                    title={apartment.claim ?? ''}
                    description={apartment.description}
                  />
                </section>
              )}
            </div>

            {/* ── Facts band ── The text groups share one row (each at least
                15rem, so they wrap to two per row on tablet and stack on
                phones, never leaving a lone column beside an empty slot); the
                map follows at full width with the address card over it. */}
            <div className="mt-12 lg:mt-6">
              <BookingSidebar
                name={apartment.name}
                district={apartment.district?.name}
                bathrooms={apartment.bathrooms}
                sleeps={apartment.sleeps}
                highlight={apartment.houseBadge?.label}
                acaciaReward={apartment.acaciaReward}
                beddyId={apartment.beddyId}
              />
              <div className="flex flex-wrap gap-x-12">
                {apartment.homeTruth.length > 0 && (
                  <div className="min-w-0 grow basis-60">
                    <HomeTruths
                      data={apartment.homeTruth}
                      label={t('truthsLabel')}
                      title={t('truthsTitle')}
                    />
                  </div>
                )}
                {apartment.amenities.length > 0 && (
                  <div className="min-w-0 grow basis-60">
                    <AmenitiesList
                      data={apartment.amenities}
                      label={t('amenitiesLabel')}
                      title={t('amenitiesTitle')}
                    />
                  </div>
                )}
                {essentials.length > 0 && (
                  <div className="min-w-0 grow basis-60">
                    <EssentialsList
                      data={essentials}
                      label={t('essentials')}
                      title={t('essentialsTitle')}
                      collapseAfter={3}
                      moreLabel={(count) => t('essentialsMore', { count })}
                    />
                  </div>
                )}
                {comforts.length > 0 && (
                  <div className="min-w-0 grow basis-60">
                    <ComfortsList
                      data={comforts}
                      label={t('comforts')}
                      title={t('comfortsTitle')}
                    />
                  </div>
                )}
              </div>
              {addresses.length > 0 && (
                <div className="md:mt-12">
                  <InfoDetail
                    data={addresses as never}
                    title={t('location')}
                    district={apartment.district}
                    variant="overlay"
                    places={districtPois.flatMap((p) => {
                      const poi = readFragment(PoiCardFragment, p);
                      return poi.location
                        ? [
                            {
                              id: poi.id,
                              name: poi.name,
                              category: poi.category[0]?.name,
                              icon: poi.category[0]?.icon,
                              latitude: poi.location.latitude,
                              longitude: poi.location.longitude,
                            },
                          ]
                        : [];
                    })}
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* What We Love — the photo flow, full width so the pictures get the
            room the sidebar column used to take from them. */}
        <section className="mx-auto max-w-7xl px-5 pb-16 md:px-8 lg:pb-24">
          <WhatWeLoveGallery
            data={apartment.wwlGallery}
            label={t('wwlLabel')}
            lightboxSlides={apartment.featuredSlideshow
              .map((f) => readFragment(FeaturedSlideshowFragment, f))
              .filter((img) => img.full)
              .map((img) => toSlide(img.full!, img.title || img.alt))}
          />
          {(apartment.cin || apartment.ape) && (
            <div className="mt-12 flex flex-wrap gap-x-6 gap-y-1 border-t border-border/50 pt-6">
              {apartment.cin && (
                <p className="font-body text-fine text-muted">
                  <span className="font-medium">CIN:</span> {apartment.cin}
                </p>
              )}
              {apartment.ape && (
                <p className="font-body text-fine text-muted">
                  <span className="font-medium">APE:</span> {apartment.ape}
                </p>
              )}
            </div>
          )}
        </section>

        {/* ── Full-width sections ── */}

        {/* Reviews */}
        {reviews.length > 0 && <ReviewsList reviews={reviews} title={t('reviewsTitle')} />}

        {/* District — anchor target for the hero pill. On desktop the hero is
            pinned (~348px tall, diagonal cut topping out ~314px), so the scroll
            target is offset to tuck this section under that diagonal, not behind it. */}
        {apartment.district && (
          <div id="district" className="scroll-mt-[var(--header-height)] lg:scroll-mt-[314px]">
            <DistrictLink
              name={apartment.district.name}
              slug={apartment.district.slug}
              locale={locale}
              abstract={apartment.district.abstract}
              description={apartment.district.description}
              pois={districtPois}
              image={
                apartment.district.gallery.flatMap((g) =>
                  g.__typename === 'GalleryImageRecord' ? [g.image?.responsiveImage] : [],
                )[0]
              }
            />
          </div>
        )}

        {/* CTA Band — Booking, then Contact. It closes the page right after the
            district, so the last thing a guest meets is the way to book. */}
        <section ref={ctaBandRef} className="bg-dark py-16 lg:py-20">
          <div className="mx-auto max-w-7xl px-5 md:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16">
              {/* Booking CTA */}
              <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
                <p className="font-body text-label uppercase tracking-[0.18em] text-gold font-medium mb-2">
                  {t('ctaBookLabel')}
                </p>
                <h2 className="font-heading italic text-h3 text-white mb-4">{t('ctaBookTitle')}</h2>
                <p className="font-body text-body text-white/60 mb-6 max-w-md text-pretty">
                  {t('ctaBookText')}
                </p>
                <ScrollToBooking
                  widgetCode={apartment.beddyId}
                  className="w-full cursor-pointer rounded-pill bg-surface-warm px-8 py-3.5 text-center font-body text-body font-medium tracking-wide text-dark transition-colors duration-300 hover:bg-gold-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold sm:w-auto"
                >
                  {t('book')}
                </ScrollToBooking>
                <BestRate on="dark" className="mt-4" />
              </div>

              {/* WhatsApp Contact */}
              <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
                <p className="font-body text-label uppercase tracking-[0.18em] text-gold font-medium mb-2">
                  {t('ctaContactLabel')}
                </p>
                <h2 className="font-heading italic text-h3 text-white mb-4">
                  {t('ctaContactTitle')}
                </h2>
                <p className="font-body text-body text-white/60 mb-6 max-w-md text-pretty">
                  {t('ctaContactText')}
                </p>
                <a
                  href={whatsappUrl(apartment.name)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-pill border border-white/70 px-8 py-3.5 font-body text-body font-medium tracking-wide text-white transition-colors duration-300 hover:border-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold sm:w-auto"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    className="w-5 h-5"
                    style={{ color: '#25d366' }}
                    aria-hidden="true"
                  >
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                  </svg>
                  {t('ctaContactButton')}
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Related Content */}
        {(similarApartments.length > 0 || relatedMoods.length > 0) && (
          <RelatedContent
            apartments={similarApartments}
            moods={relatedMoods}
            locale={locale}
            apartmentName={apartment.name ?? ''}
          />
        )}
      </div>
    </>
  );
}
