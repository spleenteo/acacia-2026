'use client';

import { useState, useEffect, useRef } from 'react';
import BestRate from '@/components/BestRate';
import { Calendar } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useHeaderOverDark } from '@/components/HeaderTheme';
import { useBooking } from '@/components/BookingModal';
import { TONES } from '@/components/WidgetLabel';
import { wonkyClip } from '@/lib/wonkyClip';
import { whatsappUrl } from '@/lib/whatsapp';
import type { Locale } from '@/i18n/config';
import type { NavItem } from '@/app/[locale]/layout';
import LocaleSwitcher from '@/components/LocaleSwitcher';
import Link from 'next/link';

/** Light Japan Fish tints, cycled across nav items for the hover highlight. */
const NAV_TINTS = [TONES.sage.bg, TONES.gold.bg, TONES.slate.bg, TONES.rust.bg];

type Props = {
  locale: Locale;
  navItems: NavItem[];
};

export default function SiteHeader({ locale, navItems }: Props) {
  const t = useTranslations('nav');
  const overDark = useHeaderOverDark();
  const { open: openBooking } = useBooking();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 50);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Lock body scroll and close on Esc while the menu is open
  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : '';
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !menuOpen) return;
      setMenuOpen(false);
      menuButtonRef.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [menuOpen]);

  // Solid/light header everywhere by default; transparent white only while the
  // menu is closed, unscrolled, and sitting over a page that declared a dark hero.
  const onLight = !menuOpen && (scrolled || !overDark);
  // Hamburger lines: dark on the solid header, white over a dark hero / open menu.
  const barColor = onLight ? 'bg-dark' : 'bg-white';

  // Nav voce: on hover an irregular light-tinted highlight wipes in behind the
  // label (same wonky clip as the apartment photo captions); the text turns
  // dark to stay legible on the pale tint, over both header states.
  const navTextClass = onLight ? 'text-muted' : 'text-white/80';
  const renderNavItem = (item: NavItem, i: number) => {
    const inner = (
      <>
        <span
          aria-hidden
          className="pointer-events-none absolute -inset-x-3 -inset-y-2 scale-90 opacity-0 transition-all duration-300 group-hover:scale-100 group-hover:opacity-100"
          style={{
            backgroundColor: NAV_TINTS[i % NAV_TINTS.length],
            clipPath: wonkyClip(i + 1),
            transitionTimingFunction: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
          }}
        />
        <span
          className={`relative transition-colors duration-300 group-hover:text-dark ${navTextClass}`}
        >
          {item.label}
        </span>
      </>
    );
    const className =
      'group relative inline-flex items-center font-body text-body-sm font-normal tracking-wide';
    return item.isExternal ? (
      <a
        key={item.href}
        href={item.href}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
      >
        {inner}
      </a>
    ) : (
      <Link key={item.href} href={item.href} className={className}>
        {inner}
      </Link>
    );
  };

  // Mobile overlay voce: large serif link that slides in from the left with a
  // staggered, slightly overshooting cascade (and animates back out on close).
  const renderMobileItem = (item: NavItem, i: number) => {
    const className =
      'font-heading font-normal leading-[1.05] text-white transition-colors duration-200 hover:text-primary';
    const style = {
      fontSize: 'clamp(2.75rem, 11vw, 4rem)',
      transform: menuOpen ? 'translateX(0)' : 'translateX(-32px)',
      opacity: menuOpen ? 1 : 0,
      transition: `color 200ms, opacity 400ms ${i * 60}ms, transform 500ms cubic-bezier(0.34, 1.56, 0.64, 1) ${i * 60}ms`,
    };
    return item.isExternal ? (
      <a
        key={item.href}
        href={item.href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => setMenuOpen(false)}
        className={className}
        style={style}
      >
        {item.label}
      </a>
    ) : (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => setMenuOpen(false)}
        className={className}
        style={style}
      >
        {item.label}
      </Link>
    );
  };

  return (
    <>
      <header
        className={[
          'fixed top-0 left-0 right-0 z-50 transition-all duration-300',
          onLight
            ? 'bg-surface/95 backdrop-blur-xl border-b border-border'
            : 'bg-dark/20 backdrop-blur-sm border-b border-white/10',
        ].join(' ')}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-2.5 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:px-8">
          {/* Wordmark — two lines, replaces the logo */}
          <Link
            href={`/${locale}`}
            onClick={() => setMenuOpen(false)}
            className={[
              'font-heading leading-[1.02] tracking-wide transition-colors duration-300 lg:justify-self-start',
              onLight ? 'text-dark' : 'text-white',
            ].join(' ')}
          >
            <span className="block text-[1.1rem]">Acacia</span>
            <span className="block text-[1.1rem]">Firenze</span>
          </Link>

          {/* Center nav (CMS, single level) — desktop only */}
          <nav className="hidden items-center justify-center gap-7 lg:flex lg:justify-self-center">
            {navItems.map((item, i) => renderNavItem(item, i))}
          </nav>

          {/* Right: Book + hamburger (mobile/tablet). Contact lives only in the
              mobile menu now. */}
          <div className="flex items-center justify-end gap-3 lg:justify-self-end lg:gap-5">
            {/* Language — visible at every width: that is the point of the
                work. It lives inside this cluster, not as a fourth child of the
                grid, which is lg:grid-cols-[1fr_auto_1fr] and would wrap. The
                bar sits above the mobile overlay, so a click here has to close
                it — hence onNavigate. */}
            <LocaleSwitcher
              locale={locale}
              variant="header"
              onLight={onLight}
              onNavigate={() => setMenuOpen(false)}
            />

            {/* Primary CTA — Book. Below `xs` (400px) it drops to the icon
                alone: measured, the English label is 163.6px, 58% of a 320px
                bar, and it comes from a CMS string that can grow. The
                accessible name is the same word in both forms. The source told
                to GA4 distinguishes them, because a drop in bookings from the
                icon is the only signal that would revisit this decision. */}
            <div className="relative">
              <button
                type="button"
                data-header-book
                aria-label={t('book')}
                onClick={() => {
                  setMenuOpen(false);
                  openBooking({
                    source: window.matchMedia('(min-width: 400px)').matches
                      ? 'header-bar'
                      : 'header-icon',
                  });
                }}
                className="inline-flex items-center justify-center rounded-pill bg-primary px-3 py-2 font-body text-caption font-medium tracking-[0.06em] text-white transition-[background-color,opacity,visibility] duration-300 hover:bg-primary-hover xs:px-4 lg:px-5 lg:py-2.5"
              >
                {/* 5.5 × the 0.25rem spacing unit = 22px, the height of the text
                  line it replaces, so the bar does not grow. */}
                <Calendar aria-hidden className="size-5.5 xs:hidden" />
                <span className="hidden xs:inline">{t('book')}</span>
              </button>
              {/* The direct-booking promise, hanging under the CTA like a tag so
                the bar keeps its width. Only at the top of the page: it is a
                first-glance message and must not sit over the content. */}
              <div
                aria-hidden={scrolled || menuOpen}
                className={[
                  'pointer-events-none absolute right-0 top-full mt-2.5 whitespace-nowrap rounded-pill bg-surface px-3 py-1 shadow-sm transition-[opacity,translate] duration-300',
                  scrolled || menuOpen ? '-translate-y-1 opacity-0' : 'opacity-100',
                ].join(' ')}
              >
                <BestRate className="!text-label" />
              </div>
            </div>

            {/* Hamburger / X — mobile & tablet (up to lg) */}
            <button
              ref={menuButtonRef}
              onClick={() => setMenuOpen((o) => !o)}
              className="flex h-8 w-8 flex-col items-center justify-center gap-[6px] lg:hidden"
              aria-label={menuOpen ? t('closeMenu') : t('openMenu')}
            >
              <span
                className={[
                  'block h-[1.5px] w-6 origin-center rounded-full transition-all duration-300',
                  barColor,
                  menuOpen ? 'translate-y-[7.5px] rotate-45' : '',
                ].join(' ')}
              />
              <span
                className={[
                  'block h-[1.5px] w-6 rounded-full transition-all duration-300',
                  barColor,
                  menuOpen ? 'scale-x-0 opacity-0' : '',
                ].join(' ')}
              />
              <span
                className={[
                  'block h-[1.5px] w-6 origin-center rounded-full transition-all duration-300',
                  barColor,
                  menuOpen ? '-translate-y-[7.5px] -rotate-45' : '',
                ].join(' ')}
              />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile full-screen overlay — inert while closed so its links take no focus */}
      <div
        inert={!menuOpen}
        className={[
          'fixed inset-0 z-40 flex flex-col bg-dark px-6 pb-10 pt-[var(--header-height)]',
          'origin-top-right transition-[opacity,transform] duration-300 ease-out lg:hidden',
          menuOpen
            ? 'opacity-100 scale-100 pointer-events-auto'
            : 'opacity-0 scale-[0.97] pointer-events-none',
        ].join(' ')}
      >
        {/* Mega links */}
        <nav className="mt-10 flex flex-1 flex-col gap-2">
          {navItems.map((item, i) => renderMobileItem(item, i))}
        </nav>

        {/* CTAs + locale — fade up after the links have cascaded in */}
        <div
          className="flex flex-col gap-4 border-t border-white/10 pt-8"
          style={{
            transform: menuOpen ? 'translateY(0)' : 'translateY(16px)',
            opacity: menuOpen ? 1 : 0,
            transition: `opacity 400ms ${navItems.length * 60 + 80}ms, transform 400ms ${
              navItems.length * 60 + 80
            }ms`,
          }}
        >
          <div className="flex items-center gap-4">
            <a
              href={whatsappUrl()}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setMenuOpen(false)}
              className="flex-1 rounded-pill border border-white/25 px-6 py-3 text-center font-body text-body-sm font-medium tracking-wide text-white transition-colors duration-300 hover:border-white/60"
            >
              {t('contact')}
            </a>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                openBooking({ source: 'header-menu' });
              }}
              className="flex-1 rounded-pill bg-primary px-6 py-3 text-center font-body text-body-sm font-medium tracking-wide text-white transition-colors duration-300 hover:bg-primary-hover"
            >
              {t('book')}
            </button>
          </div>
          <BestRate on="dark" className="self-center" />
        </div>
      </div>
    </>
  );
}
