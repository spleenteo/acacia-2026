---
status: open
phase: slice
slice: V2
step: plan
work: static-cache-tags
stacks: [datocms, react]
base: main
updated: 2026-12-01
tags: [work, static-cache-tags]
description: 'Pagine pubbliche servite dalla cache (statiche/ISR) con i cache tag granulari di DatoCMS: una pubblicazione invalida e rigenera solo le pagine che usano quel record; la Fluid Active CPU scende ben sotto le 4 h/mese del piano Hobby di Vercel. Pubblicabile in produzione, con la misura dei consumi.'
---

# Status — Static cache tags

> Update at the **end of every session**: done, remaining, blockers.

**Entry**: technical, decided on 2026-11-30 because the visitor sees the same pages, only served from cache instead of rendered per request.

Product choice (2026-11-30, Teo): the home spotlight keeps rotating on every visit, moved client-side, so the home can be static.

Context: Vercel Hobby suspended on 2026-11-20 for Fluid Active CPU (FAIR_USE_LIMITS_EXCEEDED). Usage 2026-11-20 → 29: ~0.13 h/day of Fluid Active CPU, ~3.9 h/month estimated against the 4 h Hobby limit; ~7k function invocations/day against ~6k CDN requests/day, so almost every visit renders on the server.

## Slices

- [x] V1 — Static pages served from cache (local; Done 5–7, T5/T6 after deploy)
- [ ] V2 — Granular DatoCMS cache tags (mechanism settled by a spike)

## Pending proposals

<!-- date — kind:name — link, when an adapter returns proposed -->

## Log

<!-- date — step — done — remaining — wall-clock — cost -->

- 2026-11-30 — opening — work opened on `work/static-cache-tags`, technical path (slicing, impact, loop), spotlight option (a) — slicing — 10 min — n/a
- 2026-11-30 — slicing — 2 slices; build confirms every [locale] route is ƒ; V2 mechanism open (A store vs B Cache Components) — impact — 15 min — n/a
- 2026-12-01 — impact — 1 high (webhook may not refresh static pages: Done 6 + `revalidatePath` fallback), 5 medium (proxy CPU, spotlight vs realtime, Draft Mode on Vercel, CategoryFilter fallback, `setRequestLocale` rule undocumented), minors; all fixed in V1, V2 spike notes added — V1 plan — 12 min — n/a
- 2026-12-01 — V1 — every `[locale]` route `●` except `search`; gate green; 4 commits, all reviews round 1, no rulings; Done 3–4 ok in browser — merge and deploy V1, then Done 5–7 (T5 if Done 6 fails, T6); V2 planned only after the production numbers — ~45 min — n/a
