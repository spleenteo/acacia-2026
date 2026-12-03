'use client';

import ResponsiveImage, { ResponsiveImageFragment } from '@/components/ResponsiveImage';
import type { FragmentOf } from '@/lib/datocms/graphql';

type Props = {
  /** Thumbnail responsive-image data (the masked fragment ResponsiveImage unmasks). */
  data: FragmentOf<typeof ResponsiveImageFragment>;
  /** Optional caption, set under the photo like a museum label. */
  caption?: string | null;
  /** Masonry index — drives the alternating tilt so the photos look scattered. */
  index: number;
  /** Accessible name when the photo has no caption (e.g. "Photo 3 of Santa Croce"). */
  label?: string;
  onClick: () => void;
};

/**
 * A gallery image as a printed photo taped to the page: no frame, a soft
 * shadow, a strip of gold tape across the top, a subtle alternating tilt that
 * straightens and lifts on hover, and a small uppercase caption underneath.
 * Shared by the district and mood detail pages so the two stay in sync.
 */
export default function PolaroidImageCard({ data, caption, index, label, onClick }: Props) {
  const tilt = index % 2 === 0 ? '-rotate-1' : 'rotate-1';
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={caption ? undefined : label}
      className="group block w-full cursor-pointer text-left"
    >
      <div
        className={`taped-photo ${tilt} transition-all duration-500 ease-card group-hover:-translate-y-1 group-hover:rotate-0`}
      >
        <span aria-hidden className="taped-photo-tape" />
        <div className="taped-photo-print overflow-hidden">
          <div className="transition-transform duration-700 ease-card group-hover:scale-[1.03]">
            <ResponsiveImage data={data} />
          </div>
        </div>
        {caption && (
          <p className="mt-3 font-body text-label uppercase tracking-[0.18em] text-muted">
            {caption}
          </p>
        )}
      </div>
    </button>
  );
}
