import { type FragmentOf, graphql, readFragment } from '@/lib/datocms/graphql';
import { ResponsiveImageFragment } from '@/components/ResponsiveImage';
import CardImage from '@/components/CardImage';
import type { Locale } from '@/i18n/config';
import { modelPath } from '@/i18n/paths';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

export const MoodCardFragment = graphql(
  `
    fragment MoodCardFragment on MoodRecord {
      id
      name(locale: $locale)
      slug(locale: $locale)
      claim(locale: $locale)
      image {
        responsiveImage(imgixParams: { w: 600, h: 800, fit: crop }) {
          ...ResponsiveImageFragment
        }
      }
    }
  `,
  [ResponsiveImageFragment],
);

type Props = {
  data: FragmentOf<typeof MoodCardFragment>;
  locale: Locale;
  /** Optional chip on the photo, e.g. "6 homes picked". */
  badge?: string;
};

/**
 * A mood: a portrait photo, its name and its claim, always readable (nothing
 * waits for a hover, which touch screens never send). The claim keeps two
 * lines of room even when short, so cards in a row line up. On hover the photo
 * slowly zooms, a gold line draws itself under the name and an arrow steps in.
 */
export default function MoodCard({ data, locale, badge }: Props) {
  const mood = readFragment(MoodCardFragment, data);

  return (
    <Link href={modelPath('mood', mood.slug, locale)!} className="group block">
      <article>
        <div className="relative">
          {mood.image?.responsiveImage && <CardImage data={mood.image.responsiveImage} />}
          {badge && (
            <span className="pointer-events-none absolute left-3 top-3 rounded-pill bg-dark/70 px-3 py-1 font-body text-caption font-medium text-white backdrop-blur-sm">
              {badge}
            </span>
          )}
        </div>

        <div className="pt-4">
          <h3 className="flex items-baseline gap-2 font-heading text-h3 font-normal leading-snug text-dark">
            <span className="relative">
              {mood.name}
              <span
                aria-hidden
                className="absolute -bottom-0.5 left-0 h-[3px] w-full origin-left scale-x-0 rounded-full bg-gold-soft transition-transform duration-500 ease-card motion-reduce:transition-none group-hover:scale-x-100 group-focus-visible:scale-x-100"
              />
            </span>
            <ArrowRight
              aria-hidden
              size={20}
              strokeWidth={1.75}
              className="shrink-0 -translate-x-1 text-primary opacity-0 transition duration-500 ease-card motion-reduce:transition-none group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100"
            />
          </h3>
          {mood.claim && (
            <p className="mt-1.5 line-clamp-2 min-h-[2lh] font-body text-body-sm text-muted">
              {mood.claim}
            </p>
          )}
        </div>
      </article>
    </Link>
  );
}
