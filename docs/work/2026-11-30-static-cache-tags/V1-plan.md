---
kind: plan
work: static-cache-tags
slice: V1
test_level: none
updated: 2026-12-01
tags: [plan, static-cache-tags]
---

# V1 plan — Static pages served from cache

**Mandate**: [slices.md § V1](slices.md#v1--static-pages-served-from-cache) · **Guidelines**: [development-guidelines.md](../../development-guidelines.md) · **Lessons**: none yet (first slice) · **Execution rules**: [executor.md](/Users/spleenteo/.claude/plugins/cache/flow/flow/facb0e621782/agents/executor.md)

**Summary**

1. T1: `setRequestLocale(locale)` in the locale layout and all 12 `[locale]` pages; the build table proves every route but `search` leaves `ƒ`.
2. T2: home spotlight picked client-side via `useSyncExternalStore`; `spotlightSeed` and the server `Math.random()` go.
3. T3: `CategoryFilter`'s Suspense fallback renders the real button row, so the static HTML has no layout shift.
4. T4: docs that become false or lack the new rule (proxy comment, CLAUDE.md, skill, pre-launch review).
5. T5 (conditional, post-deploy): `revalidatePath('/', 'layout')` fallback, written here, applied only if Done 6 fails.
6. T6 (post-deploy): CLAUDE.md § Data flow and the sitemap comment, rewritten from Done 6's result.
   Gate, then Done 3–4 locally by the conductor; Done 5–7 by hand with the owner after deploy.

**Files**: `src/app/[locale]/layout.tsx`, `src/app/[locale]/page.tsx`, `src/app/[locale]/HomeContent.tsx`, `src/app/[locale]/blog/page.tsx`, `src/app/[locale]/blog/[slug]/page.tsx`, `src/app/[locale]/faq/[[...slug]]/page.tsx`, `src/app/[locale]/florence/accommodations/page.tsx`, `src/app/[locale]/florence/accommodations/[slug]/page.tsx`, `src/app/[locale]/florence/districts/page.tsx`, `src/app/[locale]/florence/districts/[slug]/page.tsx`, `src/app/[locale]/guestbook/page.tsx`, `src/app/[locale]/moods/page.tsx`, `src/app/[locale]/moods/[slug]/page.tsx`, `src/app/[locale]/search/page.tsx`, `src/components/CategoryFilter/index.tsx`, `src/proxy.ts`, `CLAUDE.md`, `.claude/skills/realtime-page-pattern/SKILL.md`, `docs/pre-launch-review.md`, `src/app/api/invalidate-cache/route.ts`, `src/app/sitemap.ts`

## The slice, decided here

- `setRequestLocale` from `next-intl/server` (4.14.9: alias of `setCachedRequestLocale`, `@deprecated` for `next/root-params`). Kept because root-params needs the root layout moved under `[locale]`; see `docs/decisions-log/2026-12-01-set-request-locale-despite-deprecation.md`. Without it `getRequestLocale()` falls back to `headers()` (`node_modules/next-intl/dist/esm/development/server/react-server/RequestLocale.js`).
- Called in the layout after `isValidLocale` and before `getMessages()`; in each page right after `await params`. `generateMetadata` is left alone: none calls next-intl except `search`, which passes `locale` explicitly. `search/page.tsx` gets the call too (the rule is "every page"), though it stays `ƒ` for `searchParams`.
- No `dynamic`/`dynamicParams` exports: defaults already give `dynamicParams = true`; `next.config.mjs` has no `cacheComponents`, so `new Date()` (guestbook, footer) and `draftMode()` do not force `ƒ`.
- Spotlight seed: module-level `let clientSeed: number | undefined; const getClientSeed = () => (clientSeed ??= Math.random())`, server snapshot `() => 0`, `subscribe = () => () => {}` (as in `HomeLink`). One pick per page load; a client-side return to the home keeps the same pick (accepted).
- Fallback ships **unapplied** (T5). Every page reads the `datocms` tag, so `revalidatePath('/', 'layout')` adds nothing if the tag works; shipped up front it would hide whether tag invalidation reaches static pages, the question V2's granular tags rest on (slices.md, V2 spike notes). The change is two lines, written out below, ready the same day Done 6 fails.

## Tasks

### T1 — `setRequestLocale` in the locale layout and every `[locale]` page — critical

- **What**: add `import { setRequestLocale } from 'next-intl/server'` (layout: extend the existing `getMessages` import). Layout: `setRequestLocale(locale);` between the `notFound()` guard and the `draftMode()` call. Each of the 12 `page.tsx` in Files under `src/app/[locale]/` (all but `HomeContent.tsx`, `layout.tsx`): `setRequestLocale(locale);` as the line right after the `const { locale… } = await params;` of the default-exported page component. No other change.
- **Files**: `src/app/[locale]/layout.tsx` and the 12 `src/app/[locale]/**/page.tsx` listed in Files.
- **Verified**: `npx tsc --noEmit` exits 0; `grep -L setRequestLocale $(find 'src/app/[locale]' -name page.tsx) 'src/app/[locale]/layout.tsx'` prints nothing; `npm run build 2>&1 | grep 'ƒ /\[locale\]'` prints exactly one line, `/[locale]/search`, and the `/[locale]`, `/[locale]/florence/accommodations/[slug]`, `/[locale]/faq/[[...slug]]` rows show `●`. Only this task runs a build; nothing runs beside it.
- **Done**: one commit; build table as above.
- **Interfaces**: produces the `setRequestLocale` line in `src/app/[locale]/page.tsx` that T2 edits around.

### T2 — Home spotlight picked on the client — depends on: T1

- **What**: `HomeContent.tsx`: `HomeProps = { locale: Locale }`; drop `spotlightSeed` from props; add the module-level seed store from the decisions and `const seed = useSyncExternalStore(subscribe, getClientSeed, getServerSeed)` (import from `react`) at the top of the component; pick `spotlightPool[Math.floor(seed * spotlightPool.length)]` (seed < 1, no `%` needed); dedup IIFE unchanged; render `<ReviewSpotlight key={spotlightReview.id} …>`; replace the comment at lines 28-30 with one saying the pool is deduped from `data` (realtime-safe) and the pick happens per page load on the client, server snapshot index 0. `page.tsx`: delete lines 109-114 (comment, eslint-disable, `Math.random()`), `resolvedProps: HomeProps = { locale: locale as Locale }`; rewrite the query comment (lines 75-78): pool cached with the page, deduped in `HomeContent`, one picked per page load on the client. No `eslint-disable` added.
- **Files**: `src/app/[locale]/page.tsx`, `src/app/[locale]/HomeContent.tsx`
- **Verified**: `npx eslint 'src/app/[locale]/page.tsx' 'src/app/[locale]/HomeContent.tsx'` exits 0; `npx tsc --noEmit` exits 0; `grep -rn 'spotlightSeed' src` and `grep -n 'Math.random' 'src/app/[locale]/page.tsx'` print nothing. No `npm run build`: the gate builds.
- **Done**: one commit (feature).

### T3 — `CategoryFilter` fallback holds the button row — depends on: T2

- **What**: in `src/components/CategoryFilter/index.tsx`, move the button-row `<div className="flex flex-wrap …">` and its `.map` into a local `FilterButtons({ categories, allLabel, activeCategory, onSelect })` (`onSelect?: (slug: string | null) => void`, `onClick={onSelect ? () => onSelect(item.slug) : undefined}`). `CategoryFilterInner` renders it with its state and `setCategory`; the `<Suspense fallback>` renders `<FilterButtons categories allLabel activeCategory={null} />` above the existing grid fallback, inside a fragment. Markup and classes unchanged.
- **Files**: `src/components/CategoryFilter/index.tsx`
- **Verified**: `npx eslint src/components/CategoryFilter/index.tsx` exits 0; `npx tsc --noEmit` exits 0. No `npm run build`: the gate builds.
- **Done**: one commit (fix).

### T4 — Docs for the new rule and the moved spotlight — depends on: T2

- **What**: `src/proxy.ts:8-12`: next-intl gets the locale from `setRequestLocale` in every `[locale]` layout/page; `x-next-intl-locale` is the fallback for code that skips it. `CLAUDE.md` § Page pattern: one sentence — every `[locale]` layout and page calls `setRequestLocale(locale)` right after `await params`, before any next-intl call, else the route silently turns `ƒ (Dynamic)`; link the decision file. § UI translations: one bullet that names `setRequestLocale` and points server-side next-intl calls at that rule. Skill: in the page template add the import and the call after `await params`, and rule 8 with the same sentence. `docs/pre-launch-review.md:63`: the pick stays client-side by owner decision (2026-11-30); the remaining cost is the 50-review pool serialized to the client; 50 is deliberate (about 10 distinct apartments after dedup, `page.tsx:75-78`), so describe the payload/rotation trade-off without prescribing a number.
- **Files**: `src/proxy.ts`, `CLAUDE.md`, `.claude/skills/realtime-page-pattern/SKILL.md`, `docs/pre-launch-review.md`
- **Verified**: `npx prettier --check CLAUDE.md .claude/skills/realtime-page-pattern/SKILL.md docs/pre-launch-review.md src/proxy.ts` exits 0; `npx eslint src/proxy.ts` exits 0 (no `tsc`, no `npm run build`); `grep -c setRequestLocale CLAUDE.md .claude/skills/realtime-page-pattern/SKILL.md` gives ≥ 2 and ≥ 2.
- **Done**: one commit (docs).

### T5 — `revalidatePath` fallback — critical — conditional: only if Done 6 fails

- **What**: in `route.ts` import `{ revalidatePath, revalidateTag } from 'next/cache'`; after `revalidateTag(cacheTag, 'default');` add `revalidatePath('/', 'layout');` (Next 16.4.5 signature `revalidatePath(path, type?)`, `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/revalidatePath.md`: in a Route Handler it marks every page under the root layout stale for the next visit). Extend the header comment: the tag alone did not regenerate static pages on Vercel (date of the Done 6 run).
- **Files**: `src/app/api/invalidate-cache/route.ts`
- **Verified**: `npx eslint src/app/api/invalidate-cache/route.ts` and `npx tsc --noEmit` exit 0; then gate, deploy, Done 6 again.
- **Done**: one commit (fix), separate deploy.

### T6 — Data-flow docs from Done 6 — depends on: T4 (and T5 when applied)

- **What**: during Done 6 the conductor also records `curl -sI $SITE/sitemap.xml | grep -i '^age'` before and after the webhook. Then `CLAUDE.md` § Data flow, second bullet: `[locale]` pages are static/ISR; state whether the webhook's tag (or tag + `revalidatePath`, if T5 shipped) refreshes them, with stale-while-revalidate (second visit sees the change), and what the sitemap did. `src/app/sitemap.ts:9-15`: keep `revalidate = 3600`; rewrite the comment to the observed sitemap behaviour.
- **Files**: `CLAUDE.md`, `src/app/sitemap.ts`
- **Verified**: `npx prettier --check CLAUDE.md src/app/sitemap.ts` and `npx eslint src/app/sitemap.ts` exit 0.
- **Done**: one commit (docs).

## Order

T1 alone (it builds). Then T2 alone (it changes `HomeProps`, and a whole-project `tsc` beside it would fail on its half-done edit). Then T3 and T4 in parallel (separate files, no builds). Gate, plus `npm run build 2>&1 | grep 'ƒ /\[locale\]'` on the final tree: only `/[locale]/search` (Done 1). Done 3 also checks: no React hydration error (#418) in the console on `/en` and `/it`; on `?category=x` the static HTML shows every card with "All" highlighted, and after hydration the grid filters and the highlight moves (accepted, see Deviations). Conductor, local `next start`: Done 3 and 4. After deploy: fire the webhook once (Data Cache survives deploys), then Done 5–7 with the owner; T5 only if Done 6 fails; T6 last.

## Deviations from the mandate

- T3 renders the real button row (no handlers; "All" shown as active, since `activeCategory={null}` matches it) instead of a fixed-height placeholder: the row is `flex-wrap`, so its height depends on viewport and label count and no fixed height matches every width.
- On static index pages a `?category=x` link shows the full grid in the HTML, then filters after hydration (today the routes are dynamic and the server filters). Accepted by the owner on 2026-12-01: the full list in the static HTML also serves SEO and no-JS, and only pre-filtered links are affected.
