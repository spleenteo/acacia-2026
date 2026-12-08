'use client';

import { type ReactNode } from 'react';
import { type Locale } from '@/i18n/config';
import { useTranslations } from 'next-intl';
import { stripStega } from 'react-datocms/stega';
import { ArrowDown, ArrowRight } from 'lucide-react';
import { localizedPath, modelPath } from '@/i18n/paths';
import EditorialHero from '@/components/EditorialHero';
import StructuredTextContent from '@/components/StructuredTextContent';
import ApartmentCard from '@/components/ApartmentCard';
import PostCard from '@/components/PostCard';
import DistrictCompactCard from '@/components/DistrictCompactCard';
import RelatedFaqCard from '@/components/RelatedFaqCard';
import PolaroidImageCard from '@/components/PolaroidImageCard';
import PoiCard from '@/components/PoiCard';
import CardSlider from '@/components/CardSlider';
import BestRate from '@/components/BestRate';
import ScrollToBooking from '@/components/ScrollToBooking';
import { GalleryImageFragment } from '@/components/ImageGallery/fragment';
import Lightbox, { useLightbox, type LightboxSlide } from '@/components/Lightbox';
import { toSlide } from '@/components/Lightbox/toSlide';
import MoodCard, { MoodCardFragment } from '@/components/MoodCard';
import { readFragment } from '@/lib/datocms/graphql';
import type { FragmentOf, ResultOf } from 'gql.tada';
import type { query } from './page';

export type MoodDetailProps = {
  locale: Locale;
  /** Resolved full FAQ URLs keyed by record id (faq slugs need the tree). */
  faqHrefById: Record<string, string>;
};
type MoodDetailData = ResultOf<typeof query>;

const STAY_ID = 'mood-stay';
const BOARD_ID = 'mood-board';

/** Scroll to a section in place (a bare #hash resolves against the rewritten,
 *  unlocalized path and would leave the page), landing just below whatever
 *  stays on top: the pinned hero where it sticks, else the fixed header. */
function jumpTo(id: string) {
  const target = document.getElementById(id);
  if (!target) return;
  const hero = document.querySelector<HTMLElement>('[data-editorial-hero]');
  const header = document.querySelector<HTMLElement>('header');
  let cover = header?.offsetHeight ?? 0;
  if (hero && getComputedStyle(hero).position === 'sticky') {
    cover = Math.max(cover, parseFloat(getComputedStyle(hero).top) + hero.offsetHeight);
  }
  const y = target.getBoundingClientRect().top + window.scrollY - cover - 24;
  window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
}

type Item = { id: string; node: ReactNode };

/** A record linked from the mood description (the field allows districts). */
type LinkedRecord = { __typename: string; id: string; slug?: string };

/** Public URL of a record linked from the description, or null when the model
 *  has no page here (the link then renders as plain text). */
function linkedRecordHref(record: LinkedRecord, locale: Locale): string | null {
  switch (record.__typename) {
    case 'DistrictRecord':
      return record.slug ? modelPath('district', record.slug, locale) : null;
    default:
      return null;
  }
}

/**
 * Mood page: the district page's spine (feel it, stay in it, what we love),
 * in the voice of a feeling rather than a place. The mood's words open the
 * page at reading width with a couple of taped photos, as if collected by
 * hand; then the homes the crew picked for it (city-wide, so their district
 * shows) with the way to book; then the crew's mood board; then a closing
 * invitation to pick dates and three other moods to step into.
 */
export default function MoodDetailContent({
  locale,
  faqHrefById,
  data,
}: MoodDetailProps & { data: MoodDetailData }) {
  const t = useTranslations('moods');
  const tDistrict = useTranslations('district');
  const tApartment = useTranslations('apartment');
  const lightbox = useLightbox();

  const { mood } = data;
  if (!mood) return null;

  const name = mood.name ?? '';
  const plainName = stripStega(name);

  // `relatedContent` mixes apartments, posts, FAQs, districts, gallery images
  // and POIs, in the editors' order. Sort them by role: homes to stay in,
  // photos, the crew's notes (places and districts), stories, FAQs.
  const slides: LightboxSlide[] = [];
  const homes: Item[] = [];
  const photos: Item[] = [];
  const notes: Item[] = [];
  const stories: Item[] = [];
  const faqs: Item[] = [];
  for (const item of mood.relatedContent) {
    switch (item.__typename) {
      case 'ApartmentRecord':
        homes.push({ id: item.id, node: <ApartmentCard data={item} locale={locale} /> });
        break;
      case 'PostRecord':
        stories.push({ id: item.id, node: <PostCard data={item} locale={locale} /> });
        break;
      case 'DistrictRecord':
        notes.push({ id: item.id, node: <DistrictCompactCard data={item} locale={locale} /> });
        break;
      case 'FaqRecord':
        faqs.push({
          id: item.id,
          node: <RelatedFaqCard data={item} href={faqHrefById[item.id] ?? '#'} />,
        });
        break;
      case 'PoiRecord':
        notes.push({
          id: item.id,
          node: <PoiCard data={item} pinned index={notes.length} />,
        });
        break;
      case 'GalleryImageRecord': {
        // Coerce the narrowed union member back to a plain FragmentOf so
        // readFragment unmasks it (narrowed members otherwise infer `never`).
        const imageRecord: FragmentOf<typeof GalleryImageFragment> = item;
        const img = readFragment(GalleryImageFragment, imageRecord);
        const thumb = img.image?.responsiveImage;
        const full = img.image?.full;
        if (!thumb || !full) break;
        const slideIndex = slides.length;
        slides.push(toSlide(full, img.description));
        photos.push({
          id: item.id,
          node: (
            <PolaroidImageCard
              data={thumb}
              caption={img.description}
              index={slideIndex}
              label={tDistrict('photoLabel', { n: slideIndex + 1, name: plainName })}
              onClick={() => lightbox.openAt(slideIndex)}
            />
          ),
        });
        break;
      }
    }
  }

  // The first two photos sit beside the mood's words; the rest go on the board,
  // alternated with the crew's notes so neither kind clumps, then the stories.
  const keepsakes = photos.slice(0, 2);
  const boardPhotos = photos.slice(2);
  const board: Item[] = [];
  for (let i = 0; i < Math.max(notes.length, boardPhotos.length); i++) {
    if (notes[i]) board.push(notes[i]);
    if (boardPhotos[i]) board.push(boardPhotos[i]);
  }
  board.push(...stories);

  // Three other moods, the ones that follow this one in the editors' order.
  const allMoods = data.allMoods;
  const here = allMoods.findIndex((m) => readFragment(MoodCardFragment, m).id === mood.id);
  const otherMoods = Array.from(
    { length: Math.min(3, allMoods.length - (here >= 0 ? 1 : 0)) },
    (_, i) => allMoods[(here + 1 + i + allMoods.length) % allMoods.length],
  );

  const hasHomes = homes.length > 0;
  const hasBoard = board.length > 0 || faqs.length > 0;
  const finderHref = `/${locale}${localizedPath(locale, '/florence/accommodations')}?mood=${encodeURIComponent(mood.slug)}`;

  return (
    <>
      <EditorialHero
        tone="gold"
        title={name}
        subtitle={mood.claim}
        image={mood.image?.responsiveImage}
        priority
      />

      {/* Content scrolls behind the hero; on mobile it tucks under the diagonal. */}
      <div className="relative z-0 -mt-8 lg:mt-0">
        {/* The feeling: the mood's words at reading width, two keepsakes beside. */}
        <section className="bg-surface pt-[68px] pb-12 lg:-mt-[150px] lg:pt-28 lg:pb-16">
          <div className="mx-auto max-w-7xl px-8">
            <div
              className={
                keepsakes.length > 0
                  ? 'lg:grid lg:grid-cols-[minmax(0,65ch)_1fr] lg:items-start lg:gap-16'
                  : ''
              }
            >
              <div className="max-w-[65ch]">
                {mood.description?.value ? (
                  <StructuredTextContent
                    data={mood.description}
                    className="mood-feeling font-body text-body text-dark"
                    renderLinkToRecord={({ record, children, transformedMeta }) => {
                      const href = linkedRecordHref(record as unknown as LinkedRecord, locale);
                      if (!href) return <>{children}</>;
                      return (
                        <a {...transformedMeta} href={href}>
                          {children}
                        </a>
                      );
                    }}
                  />
                ) : null}

                {/* Where the page goes next, so nobody scrolls blind. */}
                {hasHomes && hasBoard && (
                  <nav className="mt-10 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => jumpTo(STAY_ID)}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-pill bg-primary px-5 py-2.5 font-body text-body-sm font-medium text-white transition-colors hover:bg-primary-hover"
                    >
                      {t('jumpStay')}
                      <span className="text-white/75">
                        · {tDistrict('homesCount', { count: homes.length })}
                      </span>
                      <ArrowDown size={16} strokeWidth={2} aria-hidden />
                    </button>
                    <button
                      type="button"
                      onClick={() => jumpTo(BOARD_ID)}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-pill border border-border px-5 py-2.5 font-body text-body-sm font-medium text-dark transition-colors hover:border-dark"
                    >
                      {t('boardTitle')}
                      <ArrowDown size={16} strokeWidth={2} aria-hidden />
                    </button>
                  </nav>
                )}
              </div>

              {keepsakes.length > 0 && (
                <ul className="mt-12 grid grid-cols-2 gap-6 lg:mt-2 lg:grid-cols-1 lg:gap-10 lg:px-6">
                  {keepsakes.map((p) => (
                    <li key={p.id}>{p.node}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>

        {/* Homes picked for this mood, across the city, with the way to book. */}
        {hasHomes && (
          <section id={STAY_ID} className="bg-surface pb-20 lg:pb-24">
            <div className="mx-auto max-w-7xl px-8">
              <div className="mb-10 flex flex-wrap items-end justify-between gap-6 border-t border-border pt-12">
                <div className="max-w-2xl">
                  <h2 className="font-heading text-h2 font-normal leading-tight text-dark [text-wrap:balance]">
                    {t('stayTitle', { name: plainName })}
                  </h2>
                  <p className="mt-2 font-body text-body text-muted">
                    {t('stayIntro', { count: homes.length })}
                  </p>
                </div>
                <div className="flex flex-col items-start gap-2 sm:items-end">
                  <ScrollToBooking className="cursor-pointer rounded-pill bg-primary px-6 py-3 font-body text-body-sm font-medium text-white transition-colors hover:bg-primary-hover">
                    {tApartment('book')}
                  </ScrollToBooking>
                  <BestRate />
                </div>
              </div>
              <CardSlider
                label={t('stayTitle', { name: plainName })}
                items={homes}
                footer={
                  <a
                    href={finderHref}
                    className="group/all inline-flex items-center gap-2 font-body text-body-sm font-medium text-primary underline decoration-primary/30 underline-offset-4 transition-colors hover:decoration-primary"
                  >
                    {tDistrict('filterInFinder')}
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

        {/* The crew's mood board: pinned notes, taped photos, stories. */}
        {hasBoard && (
          <section id={BOARD_ID} className="bg-surface-warm py-20 lg:py-24">
            <div className="mx-auto max-w-7xl px-8">
              <div className="mb-12 max-w-2xl">
                <h2 className="font-heading text-h2 font-normal leading-tight text-dark">
                  {t('boardTitle')}
                </h2>
                <p className="mt-3 font-body text-body text-muted">
                  {t('boardIntro', { name: plainName })}
                </p>
              </div>
              {board.length > 0 && (
                <ul className="grid grid-cols-1 items-start gap-x-8 gap-y-12 md:grid-cols-2 xl:grid-cols-3">
                  {board.map((item) => (
                    <li key={item.id}>{item.node}</li>
                  ))}
                </ul>
              )}
              {faqs.length > 0 && (
                <div className="mt-16 border-t border-dark/10 pt-10">
                  <h3 className="mb-6 font-body text-label font-medium uppercase tracking-[0.18em] text-muted">
                    {t('faqTitle')}
                  </h3>
                  <ul className="grid grid-cols-1 gap-6 md:grid-cols-2">
                    {faqs.map((f) => (
                      <li key={f.id}>{f.node}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>
        )}
      </div>

      {/* The end is an invitation, not a footer. */}
      {hasHomes && (
        <section className="bg-primary py-16 text-center lg:py-20">
          <div className="mx-auto max-w-2xl px-8">
            <p className="font-heading text-h2 font-normal italic text-white">
              {t('closingTitle')}
            </p>
            <p className="mt-3 font-body text-body-lg text-white/80">
              {t('closingText', { name: plainName })}
            </p>
            <div className="mt-8 flex flex-col items-center gap-3">
              <ScrollToBooking className="cursor-pointer rounded-pill bg-white px-7 py-3 font-body text-body-sm font-medium text-primary transition-colors hover:bg-surface-warm">
                {tApartment('book')}
              </ScrollToBooking>
              <BestRate on="dark" />
            </div>
          </div>
        </section>
      )}

      {otherMoods.length > 0 && (
        <section className="bg-surface py-20 lg:py-24">
          <div className="mx-auto max-w-7xl px-8">
            <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
              <h2 className="font-heading text-h2 font-normal leading-tight text-dark">
                {t('otherTitle')}
              </h2>
              <a
                href={`/${locale}${localizedPath(locale, '/moods')}`}
                className="inline-flex items-center gap-2 font-body text-body-sm font-medium text-primary underline decoration-primary/30 underline-offset-4 hover:decoration-primary"
              >
                {t('allMoods')}
                <ArrowRight size={16} strokeWidth={2} aria-hidden />
              </a>
            </div>
            <ul className="grid grid-cols-1 gap-x-8 gap-y-12 sm:grid-cols-3">
              {otherMoods.map((m, i) => (
                <li key={i}>
                  <MoodCard data={m} locale={locale} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {slides.length > 0 && (
        <Lightbox
          slides={slides}
          open={lightbox.open}
          index={lightbox.index}
          onClose={lightbox.close}
        />
      )}
    </>
  );
}
