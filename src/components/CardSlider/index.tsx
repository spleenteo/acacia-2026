'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowLeft, ArrowRight } from 'lucide-react';

type Props = {
  items: { id: string; node: ReactNode }[];
  /** Accessible name of the row, e.g. "Where to stay in Santa Croce". */
  label: string;
  /** Shown on the left of the arrows row, e.g. a link to the full list. */
  footer?: ReactNode;
};

/**
 * A horizontal row of cards that snaps card by card. Touch and trackpads
 * scroll it natively; the arrows (from sm up) move by one visible page and
 * dim at either end. Cards are ~85% wide on phones so the next one peeks in,
 * two per view from sm, three from xl.
 */
export default function CardSlider({ items, label, footer }: Props) {
  const t = useTranslations('slider');
  const trackRef = useRef<HTMLUListElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  const update = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setAtStart(el.scrollLeft <= 4);
    setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    update();
    el.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      el.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [update]);

  const page = (dir: 1 | -1) => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth * 0.9, behavior: 'smooth' });
  };

  const fits = atStart && atEnd;

  return (
    <div>
      <ul
        ref={trackRef}
        aria-label={label}
        className="-mx-8 flex snap-x snap-mandatory scroll-px-8 gap-6 overflow-x-auto px-8 pb-4 [scrollbar-width:none] sm:gap-8 [&::-webkit-scrollbar]:hidden"
      >
        {items.map((item) => (
          <li
            key={item.id}
            className="w-[85%] shrink-0 snap-start sm:w-[calc((100%-2rem)/2)] xl:w-[calc((100%-4rem)/3)]"
          >
            {item.node}
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div>{footer}</div>
        {!fits && (
          <div className="hidden gap-2 sm:flex">
            {(
              [
                [-1, atStart, t('previous'), ArrowLeft],
                [1, atEnd, t('next'), ArrowRight],
              ] as const
            ).map(([dir, disabled, name, Icon]) => (
              <button
                key={dir}
                type="button"
                onClick={() => page(dir)}
                disabled={disabled}
                aria-label={name}
                className="grid h-11 w-11 cursor-pointer place-items-center rounded-full border border-border text-dark transition-colors hover:border-dark disabled:cursor-default disabled:opacity-30 disabled:hover:border-border"
              >
                <Icon size={18} strokeWidth={2} aria-hidden />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
