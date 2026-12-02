'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useInView } from '@/hooks/useInView';
import { type FragmentOf, type ResultOf, readFragment } from '@/lib/datocms/graphql';
import ResponsiveImage from '@/components/ResponsiveImage';
import { GalleryImageFragment } from '@/components/ImageGallery/fragment';
import HtmlContent from '@/components/HtmlContent';
import PhotoLightbox from '@/components/PhotoLightbox';
import { deepenForWhiteText } from '@/lib/heroColor';
import { wonkyClip } from '@/lib/wonkyClip';
import type { LightboxSlide } from '@/components/Lightbox';

type IntroProps = {
  title: string;
  description?: string | null;
};

type GalleryProps = {
  data: FragmentOf<typeof GalleryImageFragment>[];
  label: string;
  lightboxSlides?: LightboxSlide[];
};

type Photo = ResultOf<typeof GalleryImageFragment>;

/**
 * The apartment's claim and description. It sits beside the facts sidebar, so
 * a guest reads the facts before the long photo flow below.
 */
export function WhatWeLoveIntro({ title, description }: IntroProps) {
  const headingRef = useInView<HTMLDivElement>();

  return (
    // Claim and lead share one column (live review, 47rem), so the claim no
    // longer runs the full page width while the text under it stops short.
    <div className="max-w-[47rem]">
      <div ref={headingRef} className="mb-6">
        <h2 className="wwl-claim font-heading text-dark">
          <em>{title}</em>
        </h2>
      </div>

      {/* The description is the page's lead, set in Fraunces at a larger
          size, see .wwl-lead. */}
      {description && (
        <HtmlContent html={description} className="wwl-lead text-dark prose-acacia" />
      )}
    </div>
  );
}

/**
 * "What We Love": every wwl_gallery image in a vertical flow, alternating
 * left/right, followed by the full-gallery button. Rendered full width below
 * the description + sidebar block.
 */
/** Photos shown in the full-size alternating flow before the rest pair up
 *  (one more when the remainder is odd). */
const ZIGZAG_COUNT = 3;

export function WhatWeLoveGallery({ data, label, lightboxSlides }: GalleryProps) {
  const tGallery = useTranslations('gallery');
  const photos = data.map((d) => readFragment(GalleryImageFragment, d));
  // Keep the paired grid even: an odd leftover joins the alternating flow
  // instead of sitting alone in half a row.
  const zigzagCount = Math.min(
    photos.length,
    ZIGZAG_COUNT + (Math.max(photos.length - ZIGZAG_COUNT, 0) % 2),
  );

  if (photos.length === 0 && !lightboxSlides?.length) return null;

  return (
    <div>
      {photos.length > 0 && (
        <>
          <p className="font-body text-label uppercase tracking-[0.22em] text-primary font-medium mb-6">
            {label}
          </p>
          {/* The first photos alternate full size; the rest pair up, so a long
              gallery does not push the reviews several screens down (the full
              set is one click away in the lightbox below). */}
          <div className="space-y-10 md:space-y-20">
            {photos.slice(0, zigzagCount).map((photo, i) => (
              <ZigZagItem key={photo.id} photo={photo} isRight={i % 2 === 1} index={i} />
            ))}
          </div>
          {photos.length > zigzagCount && (
            <div className="mt-10 grid gap-10 md:mt-20 md:grid-cols-2 md:gap-x-8 md:gap-y-12">
              {photos.slice(zigzagCount).map((photo, i) => (
                <ZigZagItem
                  key={photo.id}
                  photo={photo}
                  isRight={i % 2 === 1}
                  index={zigzagCount + i}
                  paired
                />
              ))}
            </div>
          )}
        </>
      )}

      {lightboxSlides && lightboxSlides.length > 0 && (
        // Centred, solid pill (chosen in live review): after the photo flow it
        // is the strongest invitation to see the rest.
        <div className="mt-16 flex justify-center">
          <PhotoLightbox slides={lightboxSlides} label={tGallery('viewAll')} variant="primary" />
        </div>
      )}
    </div>
  );
}

/**
 * One photo in the alternating vertical flow. Even items sit left, odd items
 * right. The optional description floats over the inner edge in a box whose
 * background is the image's DatoCMS `bgColor` (text contrast adapts to it),
 * with a serif face and a slightly skewed shape. It fades + slides + pops in
 * (overshoot easing) only once the photo is essentially fully in view.
 */
function ZigZagItem({
  photo,
  isRight,
  index,
  paired = false,
}: {
  photo: Photo;
  isRight: boolean;
  index: number;
  /** Half-width cell of the paired grid: full cell width, caption kept inside. */
  paired?: boolean;
}) {
  const imgRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = imgRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        // Reveal when the photo is essentially fully visible, or — for photos
        // taller than the viewport — when it fills most of the screen. Reset
        // once it has fully scrolled out of view (e.g. scrolling back to the
        // top), so the reveal replays the next time it scrolls into view.
        if (
          entry.intersectionRatio >= 0.98 ||
          entry.intersectionRect.height >= window.innerHeight * 0.9
        ) {
          setVisible(true);
        } else if (!entry.isIntersecting) {
          setVisible(false);
        }
      },
      { threshold: [0, 0.25, 0.5, 0.75, 0.9, 0.98, 1] },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const full = photo.image?.full;
  const bg = full?.bgColor ?? '#eaf2f1';
  // The photo's own colour deepened toward navy, always white text (live
  // review, depth 0.45; deepened further where AA needs it).
  const capBg = deepenForWhiteText(bg);

  return (
    <div
      className={[
        // Mobile/tablet: reserve 64px of padding above the photo so the caption
        // (anchored at the block top, see below) sits in dedicated space and
        // only grazes the photo's top edge instead of covering a big slice of
        // it. The padding stays INSIDE the block, so it never collides with the
        // previous item. lg restores the original inline overlay.
        photo.description ? 'relative pt-16 lg:pt-0' : 'relative',
        paired ? '' : ['md:w-[72%]', isRight ? 'md:ml-auto' : 'md:mr-auto'].join(' '),
      ].join(' ')}
    >
      <div ref={imgRef}>
        {full && (
          <ResponsiveImage
            data={full}
            pictureClassName="block w-full"
            imgClassName="w-full h-auto"
          />
        )}
      </div>

      {photo.description && (
        <div
          style={{
            backgroundColor: capBg,
            clipPath: wonkyClip(index + 1),
            transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
          }}
          className={[
            // Mobile/tablet: anchor the caption to the block top — it fills the
            // reserved padding above the photo and only its bottom edge overlaps
            // the image. Desktop keeps the original inline overlay (top: 24px).
            'absolute top-2 lg:top-6 z-10 max-w-[15rem] md:max-w-xs px-7 py-3 lg:py-5 text-white',
            paired
              ? isRight
                ? 'left-0 lg:-left-4'
                : 'right-0 lg:-right-4'
              : isRight
                ? 'left-0 md:-left-10'
                : 'right-0 md:-right-10',
            'transition-all duration-700 motion-reduce:transition-none',
            // Under reduced motion the caption is simply there, no entrance.
            visible
              ? 'opacity-100 translate-x-0 scale-100'
              : `opacity-0 scale-95 motion-reduce:translate-x-0 motion-reduce:scale-100 motion-reduce:opacity-100 ${isRight ? '-translate-x-6' : 'translate-x-6'}`,
          ].join(' ')}
        >
          <p className="wwl-caption font-heading">{photo.description}</p>
        </div>
      )}
    </div>
  );
}
