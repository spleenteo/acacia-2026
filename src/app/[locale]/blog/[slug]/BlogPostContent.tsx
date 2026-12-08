'use client';

import SafeStructuredText from '@/components/StructuredTextContent/SafeStructuredText';
import { type Locale } from '@/i18n/config';
import { modelPath } from '@/i18n/paths';
import EditorialHero from '@/components/EditorialHero';
import { makeStructuredTextBlockRenderer } from '@/components/StructuredText/StructuredTextBlocks';
import type { ResultOf } from 'gql.tada';
import type { query } from './page';

export type BlogPostProps = {
  locale: Locale;
  /** Resolved full FAQ URLs keyed by record id (for embedded `cta_faq` blocks). */
  faqHrefById: Record<string, string>;
};
type BlogPostData = ResultOf<typeof query>;

/** A record referenced inline from the post body (itemLink / inlineItem). */
type LinkedRecord =
  | { __typename: 'ApartmentRecord'; id: string; slug: string; name: string }
  | { __typename: 'DistrictRecord'; id: string; slug: string; name: string }
  | { __typename: 'MoodRecord'; id: string; slug: string; name: string }
  | { __typename: 'FaqRecord'; id: string; question: string };

function hrefFor(
  record: LinkedRecord,
  locale: Locale,
  faqHrefById: Record<string, string>,
): string {
  switch (record.__typename) {
    case 'ApartmentRecord':
      return modelPath('apartment', record.slug, locale) ?? '#';
    case 'DistrictRecord':
      return modelPath('district', record.slug, locale) ?? '#';
    case 'MoodRecord':
      return modelPath('mood', record.slug, locale) ?? '#';
    case 'FaqRecord':
      return faqHrefById[record.id] ?? '#';
    default:
      return '#';
  }
}

function labelFor(record: LinkedRecord): string {
  return record.__typename === 'FaqRecord' ? record.question : record.name;
}

export default function BlogPostContent({
  locale,
  faqHrefById,
  data,
}: BlogPostProps & { data: BlogPostData }) {
  const post = data.post;
  if (!post) return null;

  return (
    <>
      <EditorialHero
        tone="sage"
        label={post.category?.name}
        title={post.title ?? ''}
        image={post.featuredImage?.responsiveImage}
        priority
      />

      {/* Tucks under the hero diagonal on mobile; desktop overlap via the layout. */}
      <article className="relative z-0 -mt-8 lg:mt-0">
        <div className="mx-auto max-w-3xl px-5 pb-20 pt-12 md:pt-16 lg:pb-28">
          {/* Abstract as a serif standfirst — large, but smaller than the hero
              title so the two never read as the same level. */}
          {post.abstract?.trim() ? (
            <p className="mb-10 font-heading text-h2 font-normal leading-snug text-dark">
              {post.abstract}
            </p>
          ) : null}

          {post.content?.value ? (
            <div className="prose prose-acacia font-body text-body-lg">
              <SafeStructuredText
                data={post.content}
                renderBlock={makeStructuredTextBlockRenderer(locale, faqHrefById)}
                renderLinkToRecord={({ record, children, transformedMeta }) => {
                  const href = hrefFor(record as unknown as LinkedRecord, locale, faqHrefById);
                  if (href === '#') return <>{children}</>;
                  return (
                    <a {...transformedMeta} href={href}>
                      {children}
                    </a>
                  );
                }}
                renderInlineRecord={({ record }) => {
                  const r = record as unknown as LinkedRecord;
                  const label = labelFor(r);
                  if (!label) return null;
                  const href = hrefFor(r, locale, faqHrefById);
                  return href === '#' ? <span>{label}</span> : <a href={href}>{label}</a>;
                }}
              />
            </div>
          ) : null}
        </div>
      </article>
    </>
  );
}
