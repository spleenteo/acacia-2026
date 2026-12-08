import { cacheTag } from '@/lib/datocms/executeQuery';
import { revalidateTag } from 'next/cache';
import type { NextRequest, NextResponse } from 'next/server';
import {
  handleUnexpectedError,
  invalidRequestResponse,
  isValidSecretToken,
  successfulResponse,
} from '../utils';

/*
 * This route handler receives "Cache Tag Invalidation" events from a DatoCMS
 * webhook, and is responsible for invalidating the Next.js cache.
 *
 * Please note, this project uses a very basic cache invalidation method: all
 * requests to DatoCMS are tagged with "datocms" in the Next.js Data Cache.
 * Whenever DatoCMS notifies us of any updates, we invalidate all requests with
 * the same tag.
 *
 * Although this caching strategy may be sufficient for smaller websites, it is
 * not advised for larger projects. Fortunately, with DatoCMS and Next, it is
 * possible to implement a much more detailed invalidation strategy.
 *
 * For more information: https://www.datocms.com/docs/next-js/using-cache-tags
 */

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    // Parse query string parameters
    const token = req.nextUrl.searchParams.get('token');

    // Ensure that the request is coming from a trusted source
    if (!isValidSecretToken(token)) {
      return invalidRequestResponse('Invalid token', 401);
    }

    /*
     * `{ expire: 0 }`: the tagged entries expire now, so the next visit
     * re-fetches from DatoCMS and renders fresh, instead of being served the
     * old copy while a background revalidation runs (stale-while-revalidate,
     * what a profile like 'default' or 'max' does). With SWR a background
     * render that fails leaves the stale copy in place indefinitely: on
     * 8 Dec 2026 a broken mood page stayed STALE for hours after the fix was
     * published. The cost is one blocking render per page after a publish.
     * Next 16 documents this form for webhooks, where `updateTag` (Server
     * Actions only) isn't available.
     */
    revalidateTag(cacheTag, { expire: 0 });

    return successfulResponse();
  } catch (error) {
    return handleUnexpectedError(error);
  }
}
