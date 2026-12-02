'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { Locale } from '@/i18n/config';
import BeddyBar, { type BeddyStatus } from '@/components/BeddyBar';
import WidgetLabel, { type Tone } from '@/components/WidgetLabel';
import { trackEvent } from '@/lib/analytics';
import { whatsappUrl } from '@/lib/whatsapp';
import { stripStega } from 'react-datocms/stega';

const TONES_LIST: Tone[] = ['rust', 'gold', 'sage', 'slate'];

type OpenOptions = { widgetCode?: string | null; source?: string };
type BookingContextValue = {
  open: (opts?: OpenOptions) => void;
  close: () => void;
  /** A page (an apartment) registers its own widget and name, so a Book CTA
   *  that does not know the page, like the header's, still opens the right
   *  widget, and the modal can say which house it is booking. */
  setPageBooking: (page: PageBooking | null) => void;
};

type PageBooking = { widgetCode: string | null; name: string; district?: string | null };

const BookingContext = createContext<BookingContextValue>({
  open: () => {},
  close: () => {},
  setPageBooking: () => {},
});

export function useBooking() {
  return useContext(BookingContext);
}

type Props = {
  locale: Locale;
  /** Site-wide Beddy widget code (from the home page) used when no apartment-specific one is given. */
  defaultWidgetCode: string | null;
  children: React.ReactNode;
};

/**
 * Global booking modal. Any "Book" CTA calls useBooking().open() — without args
 * for the site-wide widget, or { widgetCode } for an apartment-specific one.
 * `mounted` keeps the dialog in the DOM through its exit transition; `shown`
 * drives the enter/leave animation a frame after mount.
 *
 * Not a native <dialog>: Beddy appends its calendar to <body>, and the top layer
 * would hide it. Keyboard focus is held by making the page inert instead, which
 * leaves anything Beddy adds to <body> usable.
 */
export function BookingProvider({ locale, defaultWidgetCode, children }: Props) {
  const [mounted, setMounted] = useState(false);
  const [shown, setShown] = useState(false);
  const [widgetCode, setWidgetCode] = useState<string | null>(defaultWidgetCode);
  const [tone, setTone] = useState<Tone>('sage');
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const pageRef = useRef<PageBooking | null>(null);
  const setPageBooking = useCallback((page: PageBooking | null) => {
    pageRef.current = page;
  }, []);
  // The house being booked, when the widget that opens is the page's own.
  const [house, setHouse] = useState<Omit<PageBooking, 'widgetCode'> | null>(null);
  const t = useTranslations('booking');
  const [status, setStatus] = useState<BeddyStatus>('loading');

  const open = useCallback(
    (opts?: OpenOptions) => {
      // GA4: every "Book" CTA funnels through here — record where it was clicked
      // ('header' or 'apartment'). The current page is attached by GA automatically.
      trackEvent('book_cta', { location: opts?.source ?? 'unknown' });
      triggerRef.current = document.activeElement as HTMLElement | null;
      const page = pageRef.current;
      const code = opts?.widgetCode || page?.widgetCode || defaultWidgetCode;
      setWidgetCode(code);
      setStatus('loading');
      setHouse(page && page.widgetCode && code === page.widgetCode ? page : null);
      // A random tone for the label chip each time the modal opens.
      setTone(TONES_LIST[Math.floor(Math.random() * TONES_LIST.length)]);
      setMounted(true);
    },
    [defaultWidgetCode],
  );

  const close = useCallback(() => setShown(false), []);

  // Animate in a frame after mounting; lock scroll and wire Esc while open.
  useEffect(() => {
    if (!mounted) return;
    const raf = requestAnimationFrame(() => setShown(true));
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShown(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      // Runs after the commit that lifts `inert`, so the CTA can take focus back.
      triggerRef.current?.focus({ preventScroll: true });
    };
  }, [mounted]);

  // Unmount once the exit transition has finished.
  useEffect(() => {
    if (shown || !mounted) return;
    const t = setTimeout(() => setMounted(false), 300);
    return () => clearTimeout(t);
  }, [shown, mounted]);

  const title = house ? t('titleFor', { name: house.name }) : t('title');
  const kicker = house?.district || t('kicker');

  return (
    <BookingContext.Provider value={{ open, close, setPageBooking }}>
      {/* `contents` adds no box, so the layout is the same with or without it. */}
      <div className="contents" inert={mounted}>
        {children}
      </div>

      {mounted && (
        // The overlay is also the scroll container: centred when the card fits,
        // scrollable (min-h-full) when the Beddy widget is taller than the
        // viewport — e.g. its vertical layout on phones. Clicking it closes.
        <div
          onClick={close}
          className={`fixed inset-0 z-[70] overflow-y-auto bg-dark/60 backdrop-blur-sm transition-opacity duration-300 ${
            shown ? 'opacity-100' : 'opacity-0'
          }`}
          role="dialog"
          aria-modal="true"
          aria-label={stripStega(title)}
        >
          <div className="flex min-h-full items-center justify-center p-4 sm:p-6">
            {/* Card — width tracks Beddy's own 980px breakpoint: narrow (vertical
                bar) below, wide (horizontal bar) above. */}
            <div
              onClick={(e) => e.stopPropagation()}
              className={`relative w-full max-w-lg overflow-hidden rounded-card bg-surface shadow-card-hover transition-all duration-300 min-[981px]:max-w-5xl ${
                shown
                  ? 'translate-y-0 scale-100 opacity-100'
                  : 'translate-y-4 scale-[0.97] opacity-0'
              }`}
              style={{ transitionTimingFunction: 'cubic-bezier(0.34, 1.4, 0.64, 1)' }}
            >
              {/* Close */}
              <button
                ref={closeButtonRef}
                type="button"
                onClick={close}
                aria-label={t('close')}
                className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors duration-200 hover:bg-surface-alt hover:text-dark"
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                >
                  <line x1="5" y1="5" x2="19" y2="19" />
                  <line x1="19" y1="5" x2="5" y2="19" />
                </svg>
              </button>

              {/* Intro — the house (and its district) being booked, then one line
                  that prepares the guest for an external portal. Kept short so
                  the widget starts above the fold on a phone. */}
              <div className="px-6 pb-4 pt-8 text-center sm:px-10 sm:pb-5 sm:pt-11">
                <p className="mb-3">
                  <WidgetLabel tone={tone}>{kicker}</WidgetLabel>
                </p>
                <h2 className="mb-2 font-heading italic text-h2 text-dark sm:mb-3">{title}</h2>
                {widgetCode && status !== 'failed' && (
                  <p className="mx-auto max-w-xl font-body text-body-sm text-muted leading-relaxed">
                    {t('body')}
                  </p>
                )}
              </div>

              {/* Beddy booking widget — Beddy picks horizontal/vertical by viewport.
                  It is an external script: while it loads a placeholder holds
                  its place, and if it never renders (or there is no widget to
                  show) the guest gets WhatsApp instead of an empty card. */}
              <div className="px-5 pb-8 sm:px-8">
                {widgetCode && status !== 'failed' && (
                  <>
                    {status === 'loading' && (
                      <div
                        role="status"
                        className="mx-auto flex h-40 max-w-3xl animate-pulse items-center justify-center rounded-card bg-surface-alt font-body text-body-sm text-muted motion-reduce:animate-none"
                      >
                        {t('loading')}
                      </div>
                    )}
                    <BeddyBar
                      key={widgetCode}
                      locale={locale}
                      widgetCode={widgetCode}
                      onStatus={setStatus}
                    />
                  </>
                )}

                {(!widgetCode || status === 'failed') && (
                  <div role="alert" className="mx-auto max-w-md text-center">
                    <p className="mb-5 font-body text-body text-dark">{t('unavailable')}</p>
                    <a
                      href={whatsappUrl(
                        house ? t('prefillFor', { name: house.name }) : t('prefill'),
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackEvent('whatsapp_click', { location: 'booking-fallback' })}
                      className="inline-flex items-center justify-center rounded-pill bg-primary px-8 py-3.5 font-body text-caption font-medium tracking-[0.06em] text-white transition-colors duration-300 hover:bg-primary-hover"
                    >
                      {t('whatsappCta')}
                    </a>
                  </div>
                )}

                {/* Always there: a human alternative to the booking form. */}
                {widgetCode && status !== 'failed' && (
                  <p className="mt-6 text-center font-body text-body-sm text-muted">
                    {t('preferToWrite')}{' '}
                    <a
                      href={whatsappUrl(
                        house ? t('prefillFor', { name: house.name }) : t('prefill'),
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackEvent('whatsapp_click', { location: 'booking-modal' })}
                      className="font-medium text-primary underline underline-offset-4 decoration-primary/40 transition-colors hover:decoration-primary"
                    >
                      {t('whatsappLink')}
                    </a>
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </BookingContext.Provider>
  );
}
