---
shaping: true
---

# Static cache tags — Slices

Technical work, no frame and no shaping doc. Facts measured on 2026-11-30:

- `npm run build` on `main` marks **every** `/[locale]/...` route `ƒ (Dynamic)`, even the ones with `generateStaticParams`. Prime suspect: next-intl. `getMessages()` in `src/app/[locale]/layout.tsx` and `getTranslations()` in `SiteFooter` and `search/page.tsx` run without `setRequestLocale()`, so next-intl reads the locale from the request headers and the whole tree opts into dynamic rendering. To be confirmed by impact.
- `executeQuery` already uses `force-cache` with the single tag `datocms`. The CDA calls are cached, but every visit still renders the page on a Vercel function (Fluid Active CPU ~0.13 h/day).
- `/api/invalidate-cache` calls `revalidateTag('datocms', 'default')` on any webhook call and ignores the tags in the payload.
- The home picks the spotlight review with `Math.random()` on the server (`page.tsx` → `spotlightSeed` → `HomeContent`). It only rotates because the page is dynamic.

Owner decision (2026-11-30): the spotlight keeps rotating on every visit, chosen client-side.

---

## V1 — Static pages served from cache

**In**

- `setRequestLocale(locale)` in the locale layout and in every `[locale]` page, before any next-intl call, as next-intl requires for static rendering.
- Every `[locale]` route renders statically: index pages from the layout's `generateStaticParams`, detail pages from their own. Slugs published after the build render on the first request and are then cached (`dynamicParams` stays `true`).
- Home spotlight moved client-side: the server sends the deduplicated pool, and a small client component picks one review after hydration (deterministic first render, then the random pick, so there is no hydration mismatch). `spotlightSeed` and the `Math.random()` in `page.tsx` are removed, along with the comments that say the page is dynamic.
- Draft Mode keeps working: the `__prerender_bypass` cookie renders on demand with drafts, Content Link and realtime, as today.
- Invalidation unchanged: the webhook still revalidates the whole `datocms` tag. Because the pages are now static, that regenerates them on the next visit instead of on every visit.

**Out**

- Granular tags (V2).
- `/[locale]/search` keeps whatever rendering it needs for `useSearchParams` and `/api/search`. A static shell is enough.

**Done**

1. `npm run build`: every `/[locale]/...` page route is `●` (SSG) or `○`, none `ƒ`, `search` excepted if it really has to stay dynamic (state why).
2. Gate green (lint, tsc, build, codegen diff).
3. Local `next start`: an apartment page and the home in both locales return 200. A second request is served from cache (`x-nextjs-cache: HIT`). The home shows a different spotlight across reloads.
4. Draft Mode via `/api/draft-mode/enable`: the home and an apartment page show drafts, the Content Link overlay and realtime updates. After disable, the published version is back.
5. After deploy to production: `x-vercel-cache: HIT` on a second request to an apartment page, and Fluid Active CPU in `vercel billing usage --breakdown daily` falls clearly below 0.13 h/day within 2–3 days.

**Gotchas**

- `generateMetadata` uses next-intl or locale-dependent helpers in some pages: `setRequestLocale` must also run before it, or metadata keeps the page dynamic.
- Any remaining `headers()`, `cookies()` or uncached `fetch` in the tree (`SiteFooter`, `BookingProvider`, `HomeLink`, sitemap helpers) also forces `ƒ`. Find them with the build output, one route at a time.
- `draftMode()` itself does not opt a route into dynamic rendering; leave those calls.
- The Vercel Data Cache survives deploys. After the deploy, fire the webhook once so that pages built with stale data are refreshed.

---

## V2 — Granular DatoCMS cache tags

**In**

- `executeQuery` asks the CDA for cache tags (`returnCacheTags`) on published reads and associates each response with them.
- `/api/invalidate-cache` reads the tags from the DatoCMS "Cache Tag Invalidation" payload (`entity.attributes.tags`) and revalidates only the cache entries that depend on them.
- The DatoCMS webhook (id 34217) is checked or switched to the `cda_cache_tags` → `invalidate` event, with the same `SECRET_API_TOKEN`.
- Fallback: a response we can't tag granularly keeps the coarse `datocms` tag, and the webhook can still revalidate it as a whole (for example, a manual call without tags after an environment promotion).

**Mechanism: open choice, settled by `spike-cache-tags.md` before V2's plan**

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

- Spike questions: how many cache tags a typical page's queries return (layout plus page); what the current webhook (34217) sends; whether `revalidateTag` on Vercel also regenerates the ISR page that depends on a data-cache tag; with V2-B, what breaks when Cache Components is turned on.
- The webhook only fires for events on the primary environment. After a promotion or an import, invalidate manually (as today).

---

## Order and deployability

V1 is deployable on its own and takes most of the CPU savings: on 2026-11-30 the problem is per-request rendering, not invalidation. V2 makes invalidation granular, so a publish no longer re-renders the whole site. Each slice merges to `main` and deploys separately.
