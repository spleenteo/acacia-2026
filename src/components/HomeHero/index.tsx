import type { ReactNode } from 'react';
import { type FragmentOf } from '@/lib/datocms/graphql';
import ResponsiveImage, { ResponsiveImageFragment } from '@/components/ResponsiveImage';
import InViewSection from '@/components/InViewSection';

type Props = {
  /** Title HTML — may contain an inline <em> for the highlighted keyword. */
  title: string;
  subtitle?: string | null;
  image?: FragmentOf<typeof ResponsiveImageFragment> | null;
  /** The chooser, under the copy. */
  children?: ReactNode;
  priority?: boolean;
};

function unwrapParagraph(html: string): string {
  return html.replace(/^<p>([\s\S]*)<\/p>\n?$/, '$1');
}

/**
 * The home's opening, split in two: the photo on the left, cut on a diagonal,
 * and the words on a solid sand panel on the right, so the copy and the
 * chooser never have to fight the picture to be read. On phones the photo
 * comes first as a band with a slanted bottom edge, the panel below it.
 */
export default function HomeHero({ title, subtitle, image, children, priority }: Props) {
  return (
    <InViewSection
      as="section"
      className="relative bg-surface-warm lg:grid lg:min-h-[calc(100svh-var(--header-height))] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]"
    >
      {image && (
        <div className="home-hero-photo relative h-[42svh] min-h-[16rem] overflow-hidden lg:h-auto">
          <ResponsiveImage
            data={image}
            pictureClassName="absolute inset-0 h-full w-full"
            imgClassName="h-full w-full object-cover"
            imgStyle={{ maxWidth: 'none', height: '100%', aspectRatio: 'unset' }}
            priority={priority}
          />
        </div>
      )}

      <div className="flex items-center px-8 pb-16 pt-10 sm:px-12 lg:py-20 lg:pl-10 lg:pr-14 xl:pr-24">
        <div className="max-w-xl">
          <h1
            className="hero-wonky font-heading text-[2.6rem] font-semibold leading-[1.06] text-dark xl:text-hero"
            dangerouslySetInnerHTML={{ __html: unwrapParagraph(title) }}
          />
          {subtitle && (
            <p
              className="mt-5 font-body text-body-lg text-muted"
              dangerouslySetInnerHTML={{ __html: unwrapParagraph(subtitle) }}
            />
          )}
          {children && (
            <div className="mt-10 border-t border-dark/10 pt-10 lg:mt-12">{children}</div>
          )}
        </div>
      </div>
    </InViewSection>
  );
}
