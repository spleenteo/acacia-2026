---
shaping: true
---

# Static cache tags — Slices

Technical work, no frame and no shaping doc. Facts measured on 2026-11-30:

- `npm run build` on `main` marks **every** `/[locale]/...` route `ƒ (Dynamic)`, even the ones with `generateStaticParams`. Confirmed by impact: the only request-time readers under `[locale]` are `getMessages()` in `src/app/[locale]/layout.tsx:210` and `getTranslations('footer')` in `src/components/SiteFooter/index.tsx:16` (next-intl falls back to `headers()` without `setRequestLocale()`), plus `await searchParams` in `src/app/[locale]/search/page.tsx:26`.
- `executeQuery` already uses `force-cache` with the single tag `datocms`. The CDA calls are cached, but every visit still renders the page on a Vercel function (Fluid Active CPU ~0.13 h/day).
- `/api/invalidate-cache` calls `revalidateTag('datocms', 'default')` on any webhook call and ignores the tags in the payload.
- The home picks the spotlight review with `Math.random()` on the server (`page.tsx` → `spotlightSeed` → `HomeContent`). It only rotates because the page is dynamic.

Owner decision (2026-11-30): the spotlight keeps rotating on every visit, chosen client-side.

---

## V1 — Static pages served from cache

**In**

- `setRequestLocale(locale)` in the locale layout and in every `[locale]` page, before any next-intl call, as next-intl requires for static rendering. It is deprecated in next-intl 4.14.9 in favour of `next/root-params`, which doesn't fit here (the root layout sits above `[locale]`): use it anyway and say why in the plan.
- Every `[locale]` route renders statically: index pages from the layout's `generateStaticParams`, detail pages from their own. Slugs published after the build render on the first request and are then cached (`dynamicParams` stays `true`).
- Home spotlight moved client-side, without breaking Draft Mode realtime: the deduplication stays in `HomeContent` (`HomeContent.tsx:31-42`), derived from `data`, because in Draft Mode `RealtimeWrapper` passes the raw subscription data to it. Only the pick moves to the client, through `useSyncExternalStore` (server snapshot: index 0; client snapshot: a random value computed once per page load), so there is no hydration mismatch and no `react-hooks/purity` or `set-state-in-effect` lint error. `<ReviewSpotlight key={review.id}>` resets its typewriter state when the pick changes. `spotlightSeed` (`HomeContent.tsx:18,23,44`, `page.tsx:16,108-115`) and the `Math.random()` are removed, along with the comments that say the page is dynamic (`page.tsx:75-78`, `page.tsx:109-113`, `HomeContent.tsx:28-30`).
- `CategoryFilter` (accommodations and magazine index): on a static route its `<Suspense>` fallback is what the HTML holds, so the fallback gets a fixed-height placeholder for the button row, to avoid a layout shift after hydration.
- Draft Mode keeps working: the `__prerender_bypass` cookie renders on demand with drafts, Content Link and realtime, as today.
- Invalidation: the webhook still revalidates the whole `datocms` tag. Next 16 should regenerate the static pages that depend on it, but this project saw the opposite on Vercel for `sitemap.ts` (CLAUDE.md, `src/app/sitemap.ts:9-16`, `HIT` with growing `age` after the webhook). This is checked in production (Done 6). Fallback, ready before shipping: `revalidatePath('/', 'layout')` in `src/app/api/invalidate-cache/route.ts` next to `revalidateTag`. Stale-while-revalidate stays: the first visit after a publish gets the old page, the second the new one.
- Docs that become false are updated: the comment in `src/proxy.ts:8-12` (the locale now comes from `setRequestLocale`, the header is a fallback); `CLAUDE.md` § Data flow and the comment in `src/app/sitemap.ts:9-15` once Done 6 settles; `docs/pre-launch-review.md:63` (spotlight picked server-side, against the owner's decision); `CLAUDE.md` § Page pattern and § UI translations, and the `realtime-page-pattern` skill template, gain the rule "every `[locale]` page calls `setRequestLocale(locale)` first", because a page without it silently goes back to `ƒ`.

**Out**

- Granular tags (V2).
- `/[locale]/search` stays `ƒ`: the server `searchParams` prop (`search/page.tsx:20-26`) feeds `initialQuery`; low traffic, not worth moving `?q=` to the client in this slice.
- The proxy (`src/proxy.ts`) still runs a Node function on every page view and RSC prefetch: narrowing its matcher is a separate decision, taken from Done 5's numbers.
- Values computed at render freeze until the next regeneration: the guestbook's 24-month window (`guestbook/page.tsx:45-49`) and the footer year (`SiteFooter/index.tsx:110-112`, after 1 January it shows the old year until a publish). Accepted.
- On the static accommodations and magazine index, a `?category=x` link shows every card in the HTML and filters after hydration, with the "All" highlight moving to `x` (owner, 2026-12-01: accepted; full list in HTML serves SEO and no-JS).
- `<html lang>` is always `en` (`src/app/layout.tsx:43-53` reads a `params.locale` it never receives): pre-existing bug, its own work.

**Done**

1. `npm run build`: every `/[locale]/...` page route is `●` (SSG) or `○`, none `ƒ`, `search` excepted (see Out).
2. Gate green (lint, tsc, build, codegen diff).
3. Local `next start`, both locales:
   - an apartment page and the home return 200, and a second request is served from cache (`x-nextjs-cache: HIT`);
   - the home shows a different spotlight across reloads; the image and name swap is acceptable;
   - accommodations and magazine with `?category=…` show no layout shift on the filter row;
   - an unknown apartment slug and an unknown FAQ slug return a real 404;
   - the locale switcher works on a mood, a post and a FAQ page.
4. Draft Mode via `/api/draft-mode/enable`, locally: the home and an apartment page show drafts, the Content Link overlay (click-to-edit on the spotlight too) and realtime updates. After disable, the published version is back.
5. After deploy to production: `x-vercel-cache: HIT` on a second request to an apartment page, with and without an `acacia_locale` cookie; Fluid Active CPU in `vercel billing usage --breakdown daily` falls clearly below 0.13 h/day within 2–3 days, with the proxy's share read separately.
6. In production: publish a small change on primary; the webhook fires; on the page, `age` resets and the change appears by the second visit. If not, ship the `revalidatePath` fallback and check again.
7. On a preview or production deploy: Draft Mode enabled from the Web Previews iframe (partitioned cookie) shows drafts, Content Link and realtime; after disable the page is `HIT` again; after a redeploy, an old bypass cookie falls back to the published page.

**Gotchas**

- `draftMode()` itself does not opt a route into dynamic rendering (`next/dist/server/request/draft-mode.js`); leave those calls. No `generateMetadata` calls next-intl, and `SiteFooter`, `BookingProvider`, `HomeLink`, `LocaleSwitcher`, `PostHogAnalytics` and the sitemap helpers use no `headers()` or `cookies()`: the build table is the check, one route at a time.
- The proxy sets `x-next-intl-locale` and renews `acacia_locale` with a `Set-Cookie`: unverified whether a `Set-Cookie` on a cached page affects Vercel's cache (Done 5).
- The Vercel Data Cache survives deploys. After the deploy, fire the webhook once so that pages built with stale data are refreshed.

**Deviations found while planning V1**

- T3 renders the real filter button row (inactive) in the Suspense fallback instead of a fixed-height placeholder: the row wraps (`flex-wrap`), so no single fixed height fits every width and label count.

**V1 — done on 2026-12-01**

V1 made every `[locale]` route static (`●`) except `search`, by calling `setRequestLocale` in the locale layout and all 12 pages; no other request-time reader turned up, as the impact predicted. The home spotlight pick moved to the client via `useSyncExternalStore` with the dedup still derived from `data`, so Draft Mode realtime is untouched. `CategoryFilter`'s Suspense fallback now renders the real button row (inactive) instead of a fixed-height placeholder, since the row wraps. Docs gained the `setRequestLocale` rule (CLAUDE.md, the realtime-page-pattern skill, the proxy comment) and the pre-launch review records the client-side pick. Four tasks, every review passed on round 1, no rulings. Locally pages are served `HIT` and Draft Mode still renders on demand with drafts and stega under the bypass cookie. T5 and T6 wait for production (Done 6); browser-only parts of Done 3–4 and Done 5–7 are pending with the owner. T6 must also replace the § Data flow sentence about static routes not being purged by the tag. The owner ran the browser checks of Done 3 and 4 on 2026-12-01: all ok. Still open after deploy: Done 5, 6 and 7, then T5 (only if Done 6 fails) and T6.

---

## V2 — Granular DatoCMS cache tags

**In**

- `executeQuery` asks the CDA for cache tags (`returnCacheTags`) on published reads and associates each response with them.
- `/api/invalidate-cache` reads the tags from the DatoCMS "Cache Tag Invalidation" payload (`entity.attributes.tags`) and revalidates only the cache entries that depend on them.
- The DatoCMS webhook (id 34217) is checked or switched to the `cda_cache_tags` → `invalidate` event, with the same `SECRET_API_TOKEN`.
- Fallback: a response we can't tag granularly keeps the coarse `datocms` tag, and the webhook can still revalidate it as a whole (for example, a manual call without tags after an environment promotion).

**Mechanism: open choice, settled by `spike-cache-tags.md` before V2's plan**

Owner preference (2026-11-30): V2-B, no external services, unless the spike shows it can't hold. V1 alone may already solve most of the problem: V2 is planned only after V1's production numbers are in.

|                | V2-A: query-ID indirection + store                                                                                                                                                              | V2-B: Cache Components + `cacheTag()`                                                                                                              |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| How            | Each fetch is tagged with a stable query ID. A store maps query ID → DatoCMS tags. The webhook looks up the IDs and calls `revalidateTag(queryId)`. This is DatoCMS's official recipe for Next. | `cacheComponents: true`. `executeQuery` becomes a `'use cache'` function that calls `cacheTag(...tags)` with the tags from the response. No store. |
| New dependency | An external store (Upstash Redis or Neon on a free tier) plus env vars on Vercel                                                                                                                | None                                                                                                                                               |
| Limit          | None on the number of tags                                                                                                                                                                      | 128 tags per `cacheTag()` call; above that, fall back to the coarse tag                                                                            |
| Blast radius   | `executeQuery` and the webhook route                                                                                                                                                            | The whole rendering model: Cache Components changes how every page, `draftMode`, the proxy and Suspense boundaries behave                          |

**Done**

1. Publishing a change to one apartment on DatoCMS regenerates that apartment's page and the pages that list it (accommodations index, home if it shows it), and nothing else. Verified by `x-vercel-cache` / `age` on an unrelated page (still HIT, old `age`) and on the changed one (refreshed).
2. A webhook call without tags still revalidates everything.
3. Gate green. Deployed to production, webhook verified from its DatoCMS delivery log (2xx).

**Gotchas**

- Spike questions: how many cache tags a typical page's queries return (layout plus page); with V2-B, what breaks when Cache Components is turned on. Whether `revalidateTag` regenerates the static page moved to V1 (Done 6).
- Webhook 34217 today (read on 2026-12-01): `item` publish/unpublish/delete and `upload` create/update/delete, payload API v3, `filters: []`, no `cda_cache_tags` event. V2 adds `cda_cache_tags` → `invalidate` (same or second webhook), filtered to the primary environment; the handler keeps working without tags. Site settings changes (`_site.faviconMetaTags`) fire no event today.
- `@datocms/cda-client`'s `executeQuery` returns only data: reading `x-cache-tags` needs `rawExecuteQuery`. `returnCacheTags` adds the request header `X-Cache-Tags: true`, which changes the fetch cache key, so the first V2 deploy starts with an empty Data Cache.
- V2-B costs: the default `'use cache'` store is in memory and doesn't persist across serverless requests or deploys, so it gives up the Vercel Data Cache that absorbs CDA calls today; `export const dynamic = 'force-dynamic'` in `api/draft-mode/enable` and `disable` and `revalidate = 3600` in `sitemap.ts` must migrate; the top-level `await searchParams` in `search/page.tsx` moves inside `<Suspense>`; `<Activity>` keeps the previous page mounted and re-runs its effects, which may clash with the imperative Beddy element (`src/components/BeddyBar`) and `BookingModal`; synchronous `new Date()` during prerender fails the build (guestbook window, footer year).
- V2-B tokens: `'use cache'` at the top of `executeQuery.ts` would make its functions callable from client components, draft path included. Put the directive inside a function used only for published reads.
- The webhook only fires for events on the primary environment. After a promotion or an import, invalidate manually (as today).

---

## Order and deployability

V1 is deployable on its own and takes most of the CPU savings: on 2026-11-30 the problem is per-request rendering, not invalidation. V2 makes invalidation granular, so a publish no longer re-renders the whole site. Each slice merges to `main` and deploys separately.
