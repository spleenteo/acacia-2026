import { executeQuery as libExecuteQuery } from '@datocms/cda-client';
import type { TadaDocumentNode } from 'gql.tada';
import { notFound } from 'next/navigation';
import { isValidLocale } from '@/i18n/config';

export const cacheTag = 'datocms';

/**
 * Executes a GraphQL query using the DatoCMS Content Delivery API, and caches
 * the result in Next.js Data Cache using the `cache: 'force-cache'` option.
 * This means that regular visitors won't generate additional calls to DatoCMS.
 *
 * Cache invalidation happens when DatoCMS sends a webhook that triggers
 * `revalidateTag('datocms')`. Note that on Vercel, the Data Cache persists
 * across deployments — new deploys alone won't invalidate cached data. If you
 * need fresh data after deploy, trigger the webhook or purge the cache manually.
 *
 * @see src/app/api/invalidate-cache/route.ts for webhook-based cache invalidation (immediate expiry)
 */
export async function executeQuery<Result, Variables>(
  query: TadaDocumentNode<Result, Variables>,
  options?: ExecuteQueryOptions<Variables>,
) {
  /*
   * Any path the filesystem doesn't serve lands in `[locale]` (e.g. a browser
   * asking for /favicon.png), and its first segment becomes `locale`. Answer
   * 404 here, before calling the CDA, which would otherwise reject the query
   * ("Variable $locale of type SiteLocale! was provided invalid value") and
   * turn the request into a 500.
   */
  const locale = (options?.variables as { locale?: unknown } | undefined)?.locale;
  if (locale !== undefined && !isValidLocale(String(locale))) notFound();

  const result = await libExecuteQuery(query, {
    variables: options?.variables,
    /*
     * Published content never includes invalid records. Drafts do, so an editor
     * previewing a record that fails validation (e.g. an oversized image) sees
     * it with an <InvalidRecordNotice> instead of a bare 404. Required fields
     * typed non-null by gql.tada can be null in that case: Draft Mode only.
     */
    excludeInvalid: !options?.includeDrafts,
    includeDrafts: options?.includeDrafts,
    environment: process.env.DATOCMS_ENVIRONMENT || undefined,
    token: options?.includeDrafts
      ? process.env.DATOCMS_DRAFT_CONTENT_CDA_TOKEN!
      : process.env.DATOCMS_PUBLISHED_CONTENT_CDA_TOKEN!,
    /*
     * Enable content-link for draft content only. This embeds stega-encoded
     * metadata in text fields, which the @datocms/content-link package uses
     * to create click-to-edit overlays. When editors click on content, they're
     * taken directly to the corresponding field in the DatoCMS editor.
     *
     * This works both:
     * - On the standalone website (opens DatoCMS in a new tab)
     * - Inside the Web Previews plugin Visual mode (opens field in side panel)
     *
     * Only enabled for draft content to avoid the overhead in production.
     */
    contentLink: options?.includeDrafts ? 'v1' : undefined,
    baseEditingUrl: options?.includeDrafts
      ? `${process.env.DATOCMS_BASE_EDITING_URL}${process.env.DATOCMS_ENVIRONMENT ? `/environments/${process.env.DATOCMS_ENVIRONMENT}` : ''}`
      : undefined,
    requestInitOptions: options?.includeDrafts
      ? { cache: 'no-store' }
      : {
          cache: 'force-cache',
          /*
           * This project utilizes an extremely basic cache invalidation
           * technique: by using the `next.tags` option, all requests to DatoCMS
           * are tagged with "datocms" in the Next.js Data Cache. Whenever DatoCMS
           * notifies us of any updates via webhook, we invalidate all requests
           * with the same tag.
           *
           * Although this caching strategy may be sufficient for smaller
           * websites, it is not advised for larger projects. Fortunately, with
           * DatoCMS and Next, it is possible to implement a much more detailed
           * invalidation strategy!
           *
           * For more info: https://www.datocms.com/docs/next-js/using-cache-tags
           */
          next: {
            tags: [cacheTag],
          },
        },
  });

  return result;
}

type ExecuteQueryOptions<Variables> = {
  variables?: Variables;
  includeDrafts?: boolean;
};
