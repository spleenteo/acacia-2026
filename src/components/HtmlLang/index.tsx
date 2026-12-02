'use client';

import { useEffect } from 'react';

/**
 * Sets <html lang> to the route's locale once the page hydrates.
 *
 * The root layout (src/app/layout.tsx) owns <html> but sits above [locale],
 * so it never receives the locale and the served HTML says lang="en" on /it/
 * pages too: screen readers then read Italian with an English voice. This
 * corrects the live document. The server-rendered attribute stays wrong until
 * the root layout moves inside [locale], the restructure deferred in
 * docs/decisions-log/2026-12-01-set-request-locale-despite-deprecation.md.
 */
export default function HtmlLang({ locale }: { locale: string }) {
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  return null;
}
