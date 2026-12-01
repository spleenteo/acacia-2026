# Slice packet — static-cache-tags V1

Repo: /Users/spleenteo/Sites/dsm/acacia-2026 (branch work/static-cache-tags). Next.js 16 App Router + Turbopack, React 19, next-intl, DatoCMS, Vercel. Engineering constraints: /Users/spleenteo/Sites/dsm/acacia-2026/CLAUDE.md (read it). Next 16 docs: node_modules/next/dist/docs/.

## The criterion

None: technical work, no frame. Goal (STATUS.md description): public pages served from cache (static/ISR) so Fluid Active CPU falls well below the 4 h/month of Vercel Hobby; publishable to production with consumption measured.

## Slice context (slices.md: intro facts + V1 section)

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

## lessons.md

None yet (first slice).

## Test level

none (project level; no test runner configured). Verification is the gate plus the Done checks.

## docs/development-guidelines.md (whole)

# Development guidelines

Rules the plans and the code must follow. `/flow:dev` passes this file to every plan, review and execution. Keep it short and checkable: a rule nobody can verify isn't a rule.

## References

- `CLAUDE.md`: engineering constraints of this repo. `DESIGN.md` for UI, `PRODUCT.md` for product questions.
- `datocms:datocms-cli`: CLI, migrations, environments, schema inspection and codegen.
- `datocms:datocms-content-modeling`: schema decisions.
- `datocms:datocms-cda`: queries, localization, cache tags, type generation.
- `datocms:datocms-frontend-integrations`: draft mode, Content Link, official components.
- `datocms:datocms-structured-text`: Structured Text rendering.

## Tests

Level: none
Sensitive areas:

No test runner is configured in this repo.

## Gate

Prettier runs on `cma-types.ts` before the diff because the generator's output differs from the formatted, committed file.

```bash
npm run lint
npx tsc --noEmit
npm run build
npm run codegen && npx prettier --write src/lib/datocms/cma-types.ts && git diff --exit-code schema.graphql src/lib/datocms/graphql-env.d.ts src/lib/datocms/cma-types.ts
```

## Matching decisions (descriptions)

- docs/decisions-log/2026-11-08-ui-labels-in-repo-json.md — 'UI labels live in nested JSON in src/messages (en, it) read by next-intl, keys typed via AppConfig; the DatoCMS Translation model is removed. No YAML.'
- docs/decisions-log/2026-12-01-set-request-locale-despite-deprecation.md — "Every [locale] layout and page calls setRequestLocale first so routes render statically; the deprecated API is kept over next/root-params for now."

## Project lenses

None (no docs/impact-lenses.md).

## Preset rules (flow:stack-datocms ## Rules)

1. Work on the project through the DatoCMS CLI (`datocms`), linked once per repo. 2. Before planning a schema change, read the live schema with `datocms schema:inspect`. 3. For API details use the DatoCMS skills (datocms-cda, datocms-frontend-integrations) / `datocms cma:docs` / datocms.com docs, never memory. 4. Change the schema in a sandbox, never by hand on the primary. 5. Run in place on primary only for strictly additive changes. 6. Pass the environment to every client explicitly; production reads on primary. 7. CMA token and draft read token server-side and out of git. 8. Every schema change is a migration script. 9. Query types come from the schema and are checked in CI. 10. Optional and localized fields nullable in code. 11–15. Naming: models for what they hold; `… Page` / `… Block`; standard field names; appearance via `layout`/`style`.
