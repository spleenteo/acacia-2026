'use client';

import { type ReactNode } from 'react';
import { type Locale } from '@/i18n/config';
import { useTranslations } from 'next-intl';
import { stripStega } from 'react-datocms/stega';
import { ArrowDown, ArrowRight } from 'lucide-react';
import { localizedPath } from '@/i18n/paths';
import CardSlider from '@/components/CardSlider';
import EditorialHero from '@/components/EditorialHero';
import HtmlContent from '@/components/HtmlContent';
import ReadMore from '@/components/ReadMore';
import PolaroidImageCard from '@/components/PolaroidImageCard';
import { GalleryImageFragment } from '@/components/ImageGallery/fragment';
import Lightbox, { useLightbox, type LightboxSlide } from '@/components/Lightbox';
import { toSlide } from '@/components/Lightbox/toSlide';
import ApartmentCard from '@/components/ApartmentCard';
import PostCard from '@/components/PostCard';
import PoiCard from '@/components/PoiCard';
import BestRate from '@/components/BestRate';
import ScrollToBooking from '@/components/ScrollToBooking';
import { DistrictCardFragment } from '@/components/DistrictCard/fragment';
import RelatedList from '@/components/RelatedList';
import { readFragment } from '@/lib/datocms/graphql';
import type { FragmentOf, ResultOf } from 'gql.tada';
import type {
  query as districtDetailQuery,
  apartmentsInDistrictQuery,
  poisInDistrictQuery,
} from './page';

export type DistrictDetailProps = {
  locale: Locale;
  apartmentsData: ResultOf<typeof apartmentsInDistrictQuery>;
  poisData: ResultOf<typeof poisInDistrictQuery>;
};
type DistrictDetailData = ResultOf<typeof districtDetailQuery>;

const STAY_ID = 'district-stay';
const BOARD_ID = 'district-board';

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
    // A stuck hero shows `top + height` of itself; the photo fade shrinks it a
    // little once pinned, so the estimate errs on the generous side.
    cover = Math.max(cover, parseFloat(getComputedStyle(hero).top) + hero.offsetHeight);
  }
  const y = target.getBoundingClientRect().top + window.scrollY - cover - 24;
  window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
}

/**
 * District page, in the order a guest decides: the place (hero photo and the
 * crew's words), where to stay there (the homes, with the way to book), then
 * the crew's board (the places they love and snapshots of the area), then the
 * other districts. Homes and the board are kept apart on purpose: the calm grid
 * says "stay here", the board's taped photos and pinned notes say "what we love
 * here".
 */
export default function DistrictDetailContent({
  locale,
  apartmentsData,
  poisData,
  data,
}: DistrictDetailProps & { data: DistrictDetailData }) {
  const tListing = useTranslations('listing');
  const t = useTranslations('district');
  const tNav = useTranslations('apartment');
  const lightbox = useLightbox();

  const { district } = data;
  if (!district) return null;

  const { allApartments } = apartmentsData;
  const { allPois } = poisData;
  const name = district.name ?? '';
  const plainName = stripStega(name);

  const heroImage = district.heroGallery.flatMap((g) =>
    'image' in g && g.image?.responsiveImage ? [g.image.responsiveImage] : [],
  )[0];

  // Walk the `gallery` union once, in CMS order: images become taped photos
  // that open the shared lightbox at their slide; posts become post cards.
  const slides: LightboxSlide[] = [];
  const photos: { id: string; node: ReactNode }[] = [];
  const posts: { id: string; node: ReactNode }[] = [];
  for (const block of district.gallery) {
    if (block.__typename === 'GalleryImageRecord') {
      const imageBlock: FragmentOf<typeof GalleryImageFragment> = block;
      const img = readFragment(GalleryImageFragment, imageBlock);
      const thumb = img.image?.responsiveImage;
      const full = img.image?.full;
      if (!thumb || !full) continue;
      const slideIndex = slides.length;
      slides.push(toSlide(full, img.description));
      photos.push({
        id: `img-${img.id}`,
        node: (
          <PolaroidImageCard
            data={thumb}
            caption={img.description}
            index={slideIndex}
            label={t('photoLabel', { n: slideIndex + 1, name: plainName })}
            onClick={() => lightbox.openAt(slideIndex)}
          />
        ),
      });
    } else if (block.__typename === 'PostRecord') {
      posts.push({ id: `post-${block.id}`, node: <PostCard data={block} locale={locale} /> });
    }
  }

  // The board alternates the crew's notes and the photos, then any posts, so
  // neither kind clumps together. One list in DOM order = reading order.
  const notes = allPois.map((poi, i) => ({
    id: `poi-${poi.id}`,
    node: <PoiCard data={poi} pinned index={i} />,
  }));
  const board: { id: string; node: ReactNode }[] = [];
  for (let i = 0; i < Math.max(notes.length, photos.length); i++) {
    if (notes[i]) board.push(notes[i]);
    if (photos[i]) board.push(photos[i]);
  }
  board.push(...posts);

  // Other published districts for the "you might also be interested in" block.
  const otherDistricts = data.allDistricts
    .map((d) => readFragment(DistrictCardFragment, d))
    .filter((d) => d.id !== district.id)
    .map((d) => ({
      id: d.id,
      name: d.name,
      slug: d.slug,
      image: d.gallery.flatMap((g) =>
        g.__typename === 'GalleryImageRecord' ? [g.image?.responsiveImage] : [],
      )[0],
    }));

  const hasHomes = allApartments.length > 0;
  const hasBoard = board.length > 0;

  return (
    <>
      <EditorialHero
        tone="slate"
        title={name}
        subtitle={district.abstract}
        image={heroImage}
        priority
      />

      {/* Content scrolls behind the hero; on mobile it tucks under the diagonal. */}
      <div className="relative z-0 -mt-8 lg:mt-0">
        {/* The crew's words about the place, at a reading width. */}
        <section className="bg-surface pt-[68px] pb-12 lg:-mt-[150px] lg:pt-28 lg:pb-16">
          <div className="mx-auto max-w-7xl px-8">
            {district.description && (
              <div className="max-w-[65ch]">
                <ReadMore desktopExpanded>
                  <HtmlContent
                    html={district.description}
                    className="font-body text-body text-dark"
                  />
                </ReadMore>
              </div>
            )}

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
                    · {t('homesCount', { count: allApartments.length })}
                  </span>
                  <ArrowDown size={16} strokeWidth={2} aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={() => jumpTo(BOARD_ID)}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-pill border border-border px-5 py-2.5 font-body text-body-sm font-medium text-dark transition-colors hover:border-dark"
                >
                  {t('jumpBoard')}
                  <ArrowDown size={16} strokeWidth={2} aria-hidden />
                </button>
              </nav>
            )}
          </div>
        </section>

        {/* Where to stay: the homes in a calm grid, with the way to book. */}
        {hasHomes && (
          <section id={STAY_ID} className="bg-surface pb-20 lg:pb-24">
            <div className="mx-auto max-w-7xl px-8">
              <div className="mb-10 flex flex-wrap items-end justify-between gap-6 border-t border-border pt-12">
                <div>
                  <h2 className="font-heading text-h2 font-normal leading-tight text-dark [text-wrap:balance]">
                    {t('stayTitle', { name: plainName })}
                  </h2>
                  <p className="mt-2 font-body text-body text-muted">
                    {t('homesCount', { count: allApartments.length })}
                  </p>
                </div>
                <div className="flex flex-col items-start gap-2 sm:items-end">
                  <ScrollToBooking className="cursor-pointer rounded-pill bg-primary px-6 py-3 font-body text-body-sm font-medium text-white transition-colors hover:bg-primary-hover">
                    {tNav('book')}
                  </ScrollToBooking>
                  <BestRate />
                </div>
              </div>
              <CardSlider
                label={t('stayTitle', { name: plainName })}
                items={allApartments.map((apartment) => ({
                  id: apartment.id,
                  node: <ApartmentCard data={apartment} locale={locale} showDistrict={false} />,
                }))}
                footer={
                  // The full finder, already narrowed to this district.
                  <a
                    href={`/${locale}${localizedPath(locale, '/florence/accommodations')}?district=${encodeURIComponent(district.slug)}`}
                    className="group/all inline-flex items-center gap-2 font-body text-body-sm font-medium text-primary underline decoration-primary/30 underline-offset-4 transition-colors hover:decoration-primary"
                  >
                    {t('filterInFinder', { name: plainName })}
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

        {/* The crew's board: pinned notes and taped photos on a sand board. */}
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
              <ul className="grid grid-cols-1 items-start gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
                {board.map((item) => (
                  <li key={item.id}>{item.node}</li>
                ))}
              </ul>
            </div>
          </section>
        )}
      </div>

      {slides.length > 0 && (
        <Lightbox
          slides={slides}
          open={lightbox.open}
          index={lightbox.index}
          onClose={lightbox.close}
        />
      )}

      <RelatedList
        title={tListing('alsoInterested')}
        model="district"
        items={otherDistricts}
        locale={locale}
        layout="grid"
      />
    </>
  );
}
