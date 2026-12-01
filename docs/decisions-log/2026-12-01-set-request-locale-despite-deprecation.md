---
kind: decision
status: active
superseded_by: null
work: static-cache-tags
area: i18n
touches: [src/app/[locale], src/app/layout.tsx, src/i18n/request.ts]
description: "Every [locale] layout and page calls setRequestLocale first so routes render statically; the deprecated API is kept over next/root-params for now."
---

# Every [locale] layout and page calls setRequestLocale despite its deprecation

**Date**: 2026-12-01

## The decision

Every [locale] layout and page calls next-intl's setRequestLocale(locale) before any next-intl call, so the routes render statically, even though next-intl 4.14.9 marks it deprecated.

## Context

Without setRequestLocale, getMessages() and getTranslations() fall back to headers() and every [locale] route renders dynamically on each visit (Vercel Hobby suspended on 2026-11-20 for Fluid Active CPU). next-intl's suggested replacement is next/root-params.

## Alternatives discarded

- **next/root-params**: needs the root layout moved inside [locale] (src/app/layout.tsx sits above it), a restructure outside this work's scope; worth doing together with the <html lang> fix.
- **Leaving routes dynamic**: the per-request rendering is what exceeds the Hobby CPU limit.

## Consequences

A page that forgets setRequestLocale silently goes back to dynamic (ƒ in the build table), so the rule is in CLAUDE.md and the realtime-page-pattern skill. When next-intl removes the API, migrate to root-params.

## Reopen when

next-intl removes setRequestLocale, or the root layout is moved inside [locale] (for example to fix <html lang>).

## References

- none

## Status log

- 2026-12-01 — recorded
