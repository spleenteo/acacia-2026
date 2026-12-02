'use client';

import {
  Fragment,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { useTranslations } from 'next-intl';
import { ArrowDown, Minus, Plus, SlidersHorizontal, X } from 'lucide-react';

/** One option of a checkbox facet: `key` is what goes in the URL. */
export type FacetOption = { key: string; label: string };

/** A pre-rendered card plus the values the facets filter on. */
export type FinderItem = {
  id: string;
  node: ReactNode;
  sleeps: number;
  district: string | null;
  moods: string[];
  amenities: string[];
};

type Props = {
  items: FinderItem[];
  districts: FacetOption[];
  moods: FacetOption[];
  amenities: FacetOption[];
  /** The hosts' letter, set across the grid after the first few homes. */
  letter?: ReactNode;
  /** The letter's element id: a link at the top of the list jumps to it. */
  letterId?: string;
};

type ListFacet = 'district' | 'mood' | 'amenity';
type Filters = { guests: number } & Record<ListFacet, string[]>;

const EMPTY: Filters = { guests: 0, district: [], mood: [], amenity: [] };
/** Homes shown before the letter: two full rows at 2 or 3 columns. */
const LETTER_AFTER = 6;
/** Amenities listed before "show all". */
const AMENITIES_PREVIEW = 6;

const itemValues = (item: FinderItem, facet: ListFacet) =>
  facet === 'district'
    ? item.district
      ? [item.district]
      : []
    : item[facet === 'mood' ? 'moods' : 'amenities'];

/** Facets whose options must all hold (a home with lift AND balcony); in
 *  the others, options are alternatives (Santa Croce OR Duomo). */
const ALL_OF: ReadonlySet<ListFacet> = new Set(['amenity']);

/** Options add up within an OR facet, narrow within an AND facet; facets
 *  always narrow each other. */
function matches(item: FinderItem, f: Filters, skip?: ListFacet | 'guests') {
  if (skip !== 'guests' && f.guests > 0 && item.sleeps < f.guests) return false;
  for (const facet of ['district', 'mood', 'amenity'] as const) {
    if (facet === skip || f[facet].length === 0) continue;
    const values = itemValues(item, facet);
    const hit = (v: string) => values.includes(v);
    if (ALL_OF.has(facet) ? !f[facet].every(hit) : !f[facet].some(hit)) return false;
  }
  return true;
}

function parseFilters(search: string): Filters {
  const p = new URLSearchParams(search);
  const list = (k: string) => p.get(k)?.split(',').filter(Boolean) ?? [];
  return {
    guests: Math.max(0, Number(p.get('guests')) || 0),
    district: list('district'),
    mood: list('mood'),
    amenity: list('amenity'),
  };
}

function writeUrl(f: Filters) {
  const p = new URLSearchParams(window.location.search);
  p.delete('category'); // the old bedroom filter
  if (f.guests > 0) p.set('guests', String(f.guests));
  else p.delete('guests');
  for (const k of ['district', 'mood', 'amenity'] as const) {
    if (f[k].length) p.set(k, f[k].join(','));
    else p.delete(k);
  }
  const qs = p.toString();
  window.history.replaceState(
    null,
    '',
    qs ? `${window.location.pathname}?${qs}` : window.location.pathname,
  );
  window.dispatchEvent(new Event(URL_EVENT));
}

// The URL is the filters' store: replaceState fires no event, so writeUrl
// announces itself; back/forward arrive as popstate.
const URL_EVENT = 'acacia:finder-url';
const subscribe = (cb: () => void) => {
  window.addEventListener(URL_EVENT, cb);
  window.addEventListener('popstate', cb);
  return () => {
    window.removeEventListener(URL_EVENT, cb);
    window.removeEventListener('popstate', cb);
  };
};
const getSearch = () => window.location.search;
const getServerSearch = () => '';

/**
 * Faceted finder for the apartments index: guests, district, mood and amenity
 * facets beside the grid (a bottom sheet on phones), with live counts and the
 * state kept in the URL so a filtered list can be shared.
 */
export default function ApartmentFinder({
  items,
  districts,
  moods,
  amenities,
  letter,
  letterId,
}: Props) {
  const t = useTranslations('listing');
  // Read from the URL on the client, so a shared link never shows the full list.
  const search = useSyncExternalStore(subscribe, getSearch, getServerSearch);
  const filters = useMemo(() => parseFilters(search), [search]);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [listInView, setListInView] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const update = (next: Filters) => writeUrl(next);
  const toggle = (facet: ListFacet, key: string) => {
    const on = filters[facet].includes(key);
    update({
      ...filters,
      [facet]: on ? filters[facet].filter((k) => k !== key) : [...filters[facet], key],
    });
  };

  const shown = useMemo(() => items.filter((i) => matches(i, filters)), [items, filters]);
  const maxGuests = useMemo(() => Math.max(1, ...items.map((i) => i.sleeps)), [items]);

  // How many homes each option would leave, given the other facets.
  // An AND facet counts against every filter, its own included: ticking one
  // more option can only narrow.
  const countFor = (facet: ListFacet, key: string) =>
    items.filter(
      (i) =>
        matches(i, filters, ALL_OF.has(facet) ? undefined : facet) &&
        itemValues(i, facet).includes(key),
    ).length;

  const labelOf = (facet: ListFacet, key: string) =>
    (facet === 'district' ? districts : facet === 'mood' ? moods : amenities).find(
      (o) => o.key === key,
    )?.label ?? key;
  const active: { id: string; label: string; remove: () => void }[] = [
    ...(filters.guests > 0
      ? [
          {
            id: 'guests',
            label: t('guestsChip', { count: filters.guests }),
            remove: () => update({ ...filters, guests: 0 }),
          },
        ]
      : []),
    ...(['district', 'mood', 'amenity'] as const).flatMap((facet) =>
      filters[facet].map((key) => ({
        id: `${facet}:${key}`,
        label: labelOf(facet, key),
        remove: () => toggle(facet, key),
      })),
    ),
  ];

  // The phone "Filters" button shows only while the list is on screen.
  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setListInView(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Sheet: Escape closes it, the page behind does not scroll.
  useEffect(() => {
    if (!sheetOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setSheetOpen(false);
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [sheetOpen]);

  const facets = (
    <Facets
      filters={filters}
      maxGuests={maxGuests}
      setGuests={(guests) => update({ ...filters, guests })}
      groups={[
        // Amenities right after guests: the practical needs come first.
        {
          facet: 'amenity',
          title: t('amenityFacet'),
          options: amenities,
          preview: AMENITIES_PREVIEW,
        },
        { facet: 'district', title: t('districtFacet'), options: districts },
        { facet: 'mood', title: t('moodFacet'), options: moods },
      ]}
      toggle={toggle}
      countFor={countFor}
    />
  );

  const cards = shown.map((item) => <div key={item.id}>{item.node}</div>);
  const letterAt = Math.min(LETTER_AFTER, cards.length);

  return (
    <section className="bg-surface pt-[68px] pb-20 lg:-mt-[150px] lg:pt-28 lg:pb-28">
      <div className="mx-auto max-w-7xl px-8 lg:grid lg:grid-cols-[280px_1fr] lg:items-start lg:gap-12 xl:gap-16">
        {/* Facets: a rail from lg up that scrolls with the page (no inner scroll). */}
        <aside
          aria-label={t('filtersTitle')}
          className="hidden lg:block lg:rounded-card lg:bg-surface-alt lg:p-7"
        >
          <h2 className="mb-5 font-heading text-h4 text-dark">{t('filtersTitle')}</h2>
          {facets}
        </aside>

        <div ref={listRef} className="scroll-mt-24">
          <h2 className="sr-only">{t('listHeading')}</h2>
          {/* Result count and the filters in play, each removable. */}
          <div className="mb-8 flex flex-wrap items-center gap-x-3 gap-y-2">
            <p className="mr-1 font-body text-body-sm font-medium text-dark" aria-live="polite">
              {t('resultCount', { count: shown.length })}
            </p>
            {active.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={a.remove}
                aria-label={t('removeFilter', { label: a.label })}
                className="inline-flex max-w-full items-center gap-1.5 rounded-pill bg-primary-pale py-1 pr-2 pl-3 font-body text-caption text-primary transition-colors hover:bg-primary hover:text-white"
              >
                <span className="truncate">{a.label}</span>
                <X size={14} strokeWidth={2.25} aria-hidden className="shrink-0" />
              </button>
            ))}
            {active.length > 1 && (
              <button
                type="button"
                onClick={() => update(EMPTY)}
                className="font-body text-caption text-muted underline underline-offset-4 hover:text-primary"
              >
                {t('clearAll')}
              </button>
            )}
            {/* Above the fold: the way to the hosts' own words. */}
            {letter && letterId && shown.length > 0 && (
              <a
                href={`#${letterId}`}
                // Scroll in place: a bare #hash resolves against the page's
                // rewritten (unlocalized) path and leaves the page.
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById(letterId)?.scrollIntoView({ block: 'start' });
                }}
                className="group ml-auto inline-flex items-center gap-1.5 font-body text-caption font-medium text-primary underline decoration-primary/30 underline-offset-4 transition-colors hover:decoration-primary"
              >
                {t('letterLink')}
                <ArrowDown
                  size={14}
                  strokeWidth={2.25}
                  aria-hidden
                  className="transition-transform group-hover:translate-y-0.5"
                />
              </a>
            )}
          </div>

          {shown.length === 0 ? (
            <div className="rounded-card bg-surface-alt px-8 py-14 text-center">
              <p className="font-heading text-h4 text-dark">{t('noMatches')}</p>
              <button
                type="button"
                onClick={() => update(EMPTY)}
                className="mt-6 rounded-pill bg-primary px-6 py-2.5 font-body text-body-sm text-white transition-colors hover:bg-primary-hover"
              >
                {t('showAllHomes')}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-12 sm:grid-cols-2 sm:gap-6 xl:grid-cols-3">
              {cards.map((card, i) => (
                <Fragment key={card.key}>
                  {card}
                  {letter && i === letterAt - 1 && <div className="col-span-full">{letter}</div>}
                </Fragment>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Phones: a button in thumb reach (clear of WhatsApp, bottom right)
          opens the same facets in a sheet. */}
      <button
        type="button"
        onClick={() => setSheetOpen(true)}
        aria-haspopup="dialog"
        className={`fixed bottom-5 left-1/2 z-30 inline-flex -translate-x-1/2 items-center gap-2 rounded-pill bg-primary px-5 py-3 font-body text-body-sm font-medium text-white shadow-[0_8px_24px_-6px_rgb(0_1_42/0.45)] transition-[opacity,transform] duration-300 lg:hidden ${
          listInView && !sheetOpen
            ? 'translate-y-0 opacity-100'
            : 'pointer-events-none translate-y-4 opacity-0'
        }`}
      >
        <SlidersHorizontal size={16} strokeWidth={2} aria-hidden />
        {t('filtersButton')}
        {active.length > 0 && (
          <span className="grid min-w-5 place-items-center rounded-full bg-white px-1.5 text-caption leading-5 text-primary">
            {active.length}
          </span>
        )}
      </button>

      {sheetOpen &&
        // Portalled: the page wraps the finder in its own stacking context,
        // which would keep the sheet under the header and WhatsApp.
        createPortal(
          <div
            className="fixed inset-0 z-50 lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label={t('filtersTitle')}
          >
            <button
              type="button"
              aria-label={t('close')}
              onClick={() => setSheetOpen(false)}
              className="absolute inset-0 bg-navy/40"
            />
            <div className="absolute inset-x-0 bottom-0 flex max-h-[85svh] flex-col rounded-t-card-xl bg-surface shadow-[0_-12px_32px_-12px_rgb(0_1_42/0.35)]">
              <div className="flex items-center justify-between border-b border-border-light px-6 py-4">
                <h2 className="font-heading text-h4 text-dark">{t('filtersTitle')}</h2>
                <button
                  type="button"
                  onClick={() => setSheetOpen(false)}
                  aria-label={t('close')}
                  className="grid size-10 place-items-center rounded-full text-dark hover:bg-surface-alt"
                >
                  <X size={20} aria-hidden />
                </button>
              </div>
              <div className="overflow-y-auto overscroll-contain px-6 py-5">{facets}</div>
              <div className="flex items-center gap-4 border-t border-border-light px-6 py-4">
                {active.length > 0 && (
                  <button
                    type="button"
                    onClick={() => update(EMPTY)}
                    className="font-body text-body-sm text-muted underline underline-offset-4"
                  >
                    {t('clearAll')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSheetOpen(false);
                    listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="ml-auto rounded-pill bg-primary px-6 py-3 font-body text-body-sm font-medium text-white"
                >
                  {t('showResults', { count: shown.length })}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </section>
  );
}

type Group = { facet: ListFacet; title: string; options: FacetOption[]; preview?: number };

function Facets({
  filters,
  maxGuests,
  setGuests,
  groups,
  toggle,
  countFor,
}: {
  filters: Filters;
  maxGuests: number;
  setGuests: (n: number) => void;
  groups: Group[];
  toggle: (facet: ListFacet, key: string) => void;
  countFor: (facet: ListFacet, key: string) => number;
}) {
  const t = useTranslations('listing');
  return (
    <div className="space-y-7">
      {/* Guests: homes that sleep at least this many. */}
      <fieldset>
        <legend className="mb-3 font-body text-label font-medium uppercase tracking-[0.18em] text-muted">
          {t('guestsFacet')}
        </legend>
        <div className="flex items-center justify-between rounded-pill bg-surface p-1">
          <StepButton
            label={t('fewerGuests')}
            disabled={filters.guests === 0}
            onClick={() => setGuests(filters.guests - 1)}
          >
            <Minus size={16} strokeWidth={2.25} aria-hidden />
          </StepButton>
          <span className="font-body text-body-sm text-dark tabular-nums" aria-live="polite">
            {filters.guests === 0 ? t('guestsAny') : t('guestsAtLeast', { count: filters.guests })}
          </span>
          <StepButton
            label={t('moreGuests')}
            disabled={filters.guests >= maxGuests}
            onClick={() => setGuests(filters.guests + 1)}
          >
            <Plus size={16} strokeWidth={2.25} aria-hidden />
          </StepButton>
        </div>
      </fieldset>

      {groups.map((g) => (
        <CheckGroup
          key={g.facet}
          group={g}
          checked={filters[g.facet]}
          toggle={(key) => toggle(g.facet, key)}
          countFor={(key) => countFor(g.facet, key)}
        />
      ))}
    </div>
  );
}

function StepButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-9 place-items-center rounded-full text-primary transition-colors hover:bg-primary-pale disabled:cursor-default disabled:text-dark/25 disabled:hover:bg-transparent"
    >
      {children}
    </button>
  );
}

function CheckGroup({
  group,
  checked,
  toggle,
  countFor,
}: {
  group: Group;
  checked: string[];
  toggle: (key: string) => void;
  countFor: (key: string) => number;
}) {
  const t = useTranslations('listing');
  const id = useId();
  const [expanded, setExpanded] = useState(false);
  if (group.options.length === 0) return null;
  const limit = group.preview && !expanded ? group.preview : group.options.length;
  // Checked options always stay in view, even past the preview.
  const visible = group.options.filter((o, i) => i < limit || checked.includes(o.key));

  return (
    <fieldset>
      <legend className="mb-2 font-body text-label font-medium uppercase tracking-[0.18em] text-muted">
        {group.title}
      </legend>
      <ul id={id} className="space-y-0.5">
        {visible.map((o) => {
          const on = checked.includes(o.key);
          const n = countFor(o.key);
          return (
            <li key={o.key}>
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-card px-1.5 py-1.5 transition-colors hover:bg-surface/70 ${
                  n === 0 && !on ? 'opacity-45' : ''
                }`}
              >
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() => toggle(o.key)}
                  className="mt-1 size-4 shrink-0 cursor-pointer accent-primary"
                />
                <span className="flex-1 font-body text-body-sm leading-snug text-dark">
                  {o.label}
                </span>
                <span className="pt-0.5 font-body text-caption text-light tabular-nums">{n}</span>
              </label>
            </li>
          );
        })}
      </ul>
      {group.preview && group.options.length > group.preview && (
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={id}
          onClick={() => setExpanded((v) => !v)}
          className="mt-2 pl-1.5 font-body text-caption font-medium text-primary underline underline-offset-4 hover:text-primary-hover"
        >
          {expanded ? t('showFewer') : t('showAllOptions', { count: group.options.length })}
        </button>
      )}
    </fieldset>
  );
}
