# Ledger — V1

printenv CLAUDE_CODE_SUBAGENT_MODEL_FORCE CLAUDE_CODE_SUBAGENT_MODEL: (both unset)

- T1 · flow:executor · definition: sonnet · DONE · ec26df6
  Report: DONE; commit ec26df6 Call setRequestLocale in the locale layout and every page. Tests: none (level none); tsc 0; grep -L empty; build 0, every /[locale] route ● except /[locale]/search ƒ. Servers: none. Concerns: group rows print without a symbol, ● on per-locale child rows; lint-staged Prettier no diff change.
- T1 review · flow:task-reviewer · opus (top tier, critical) · Spec pass, Quality pass · ec26df6
  Report: no findings. Build table not re-run (parallel T2), rests on executor report. Cosmetic: new import placed above local imports, not worth a fix.
- T1: complete
- T2 · flow:executor · definition: sonnet · DONE · 10dd593
  Report: DONE; commit 10dd593 Pick the home spotlight review on the client. Tests: none; eslint both files 0, tsc 0, greps empty. Servers: none. Concerns: none.
- T2 review · flow:task-reviewer · definition: sonnet · Spec pass, Quality pass · 10dd593
  Report: no findings. Empty pool still null; index in range; useSyncExternalStore server 0, no mismatch; dedup from data (realtime-safe); key resets typewriter; prettier --check passes.
- T2: complete
- T3 · flow:executor · definition: sonnet · DONE · 0b305e6
  Report: DONE; commit 0b305e6 Render the filter button row in the CategoryFilter Suspense fallback. Tests: eslint 0, tsc 0, no build. Servers: none. Concerns: none (diff larger from re-indent into FilterButtons).
- T4 · flow:executor · definition: sonnet · DONE · f98a1df
  Report: DONE; commit f98a1df Document the setRequestLocale rule and the client-side spotlight. Tests: none; prettier --check 0, eslint proxy 0, grep counts 2 (CLAUDE.md) / 3 (skill). Servers: none. Concerns: none; proxy comment-only; Data flow and sitemap untouched.
- T3 review · flow:task-reviewer · definition: sonnet · Spec pass, Quality pass · 0b305e6
  Report: markup/classes unchanged under -w; fallback and inner render the same structure. Low (logged, not fixed): fallback buttons keep cursor-pointer/hover with no handler until hydration; "All" highlighted in fallback with ?category=x (accepted in Out). Cannot verify zero layout shift without browser (Done 3).
- T3: complete
- T4 review · flow:task-reviewer · definition: sonnet · Spec pass, Quality pass · f98a1df
  Report: docs match code at HEAD; decision link resolves. Low (logged): CLAUDE.md:53 Page pattern addition is two sentences (useful, left); pre-launch-review "about 10 distinct apartments" not confirmable from code.
- T4: complete
- Final review · flow:task-reviewer · opus (top tier) · Spec pass, Quality pass · ec26df6 10dd593 0b305e6 f98a1df
  Report: no high/medium. No next-intl call before setRequestLocale (SiteFooter under the layout; not-found/error use none; only search generateMetadata, explicit locale). Low (logged, no fix round): `src/proxy.ts:13-14` says reading the header makes a route dynamic, it is next-intl's `headers()` fallback; `CLAUDE.md` § Data flow "static routes such as sitemap.ts are not purged by the tag" now reads as covering `[locale]` pages: T6 must replace it.
- Close checks (runner, local `next start -p 3100`, stopped after): /en, /it, /en/florence/accommodations/tulipano, /it/firenze/appartamenti/tulipano 200 with `x-nextjs-cache: HIT` on both requests; unknown apartment slug and unknown FAQ slugs 404; `?category=x` on accommodations and /it/magazine 200 with the filter row in the HTML; mood, post, FAQ pages carry the IT hreflang alternate. Draft Mode: enable 307 sets `__prerender_bypass` (= build previewModeId); with it, home and apartment render on demand (`Cache-Control: private, no-store`, stega present, `includeDrafts: true`, page 3-4x larger; `x-nextjs-cache: HIT` header still shown); disable clears the cookie; without it the published HTML (no stega) is back.

pending: Done 3 — home shows a different spotlight across reloads, and no hydration error (#418) on /en and /it (browser)
pending: Done 3 — accommodations and magazine with `?category=…` show no layout shift on the filter row (browser; the row is in the static HTML)
pending: Done 3 — the locale switcher works on a mood, a post and a FAQ page (browser click; alternates verified in HTML)
pending: Done 4 — Content Link overlay (click-to-edit on the spotlight too) and realtime updates in Draft Mode (browser)
pending: Done 5 — production `x-vercel-cache: HIT` with and without `acacia_locale`; Fluid Active CPU below 0.13 h/day within 2–3 days, proxy share read separately
pending: Done 6 — production webhook resets `age` and the change appears by the second visit; T5 (`revalidatePath` fallback) only if it fails; then T6 (CLAUDE.md § Data flow, `src/app/sitemap.ts` comment)
pending: Done 7 — Draft Mode from the Web Previews iframe on a deploy; `HIT` after disable; old bypass cookie after redeploy falls back to published

- 2026-12-01 — owner, browser on `next start -p 7100`: Done 3 (spotlight rotation, no #418, filter row, locale switcher on mood/post/FAQ) and Done 4 (Content Link incl. spotlight, realtime, disable) ok
  Final review: done
  Gate: green — lint 0 errors (4 pre-existing warnings; its prettier check flagged only this untracked ledger, formatted after the tail), tsc 0, build 0 with every `/[locale]` route `●` and only `/[locale]/search` `ƒ`, codegen diff clean

## Close draft

Narrative: V1 made every `[locale]` route static (`●`) except `search`, by calling `setRequestLocale` in the locale layout and all 12 pages; no other request-time reader turned up, as the impact predicted. The home spotlight pick moved to the client via `useSyncExternalStore` with the dedup still derived from `data`, so Draft Mode realtime is untouched. `CategoryFilter`'s Suspense fallback now renders the real button row (inactive) instead of a fixed-height placeholder, since the row wraps. Docs gained the `setRequestLocale` rule (CLAUDE.md, the realtime-page-pattern skill, the proxy comment) and the pre-launch review records the client-side pick. Four tasks, every review passed on round 1, no rulings. Locally pages are served `HIT` and Draft Mode still renders on demand with drafts and stega under the bypass cookie. T5 and T6 wait for production (Done 6); browser-only parts of Done 3–4 and Done 5–7 are pending with the owner. T6 must also replace the § Data flow sentence about static routes not being purged by the tag.

Lessons:

- In the build table, dynamic-segment routes print the group row without a symbol and `●`/`ƒ` on the child rows: check staticness with `npm run build 2>&1 | grep 'ƒ /\[locale\]'`, not by reading the group rows.
- On a static route, `x-nextjs-cache: HIT` still appears under Draft Mode: judge the draft render by `Cache-Control: private, no-store` and stega in the HTML, sending `__prerender_bypass` as an explicit `Cookie:` header (curl's jar did not send the Secure/Partitioned cookie over http://localhost).
- `npm run lint` runs `prettier --check .` over untracked files too: format the ledger and packet in `docs/work/` before the gate.

Decision candidate: none
