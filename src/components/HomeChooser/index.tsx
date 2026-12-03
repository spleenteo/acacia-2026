'use client';

import { useId } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { type Locale } from '@/i18n/config';
import { localizedPath } from '@/i18n/paths';
import ScrollToBooking from '@/components/ScrollToBooking';
import BestRate from '@/components/BestRate';

type Choice = { slug: string; name: string };

type Props = {
  locale: Locale;
  /** Moods that hold at least one home, in the editors' order. */
  moods: Choice[];
  /** Districts that hold at least one home, in the editors' order. */
  districts: Choice[];
};

const GUESTS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

/**
 * The home's way in: one sentence with three blanks (how many, which mood,
 * which part of town). It asks only what the homes can answer, then opens the
 * apartments finder already narrowed to it, so nothing promises more than the
 * site knows. Dates stay with the booking engine, one link below.
 */
export default function HomeChooser({ locale, moods, districts }: Props) {
  const t = useTranslations('chooser');
  const id = useId();
  // A plain GET form: the field names are the finder's own URL facets, so it
  // works without JavaScript and empty blanks simply filter nothing.
  const action = `/${locale}${localizedPath(locale, '/florence/accommodations')}`;

  // A blank in the sentence: a native select dressed as an underlined word,
  // so it keeps the platform's picker, keyboard and screen-reader behaviour.
  const blank = (
    name: string,
    label: string,
    defaultValue: string | number,
    options: { value: string | number; label: string }[],
  ) => (
    <span className="relative inline-flex items-baseline">
      <label htmlFor={`${id}-${name}`} className="sr-only">
        {label}
      </label>
      <select
        id={`${id}-${name}`}
        name={name}
        defaultValue={defaultValue}
        className="chooser-blank cursor-pointer appearance-none border-b-2 border-gold-soft bg-transparent pr-7 font-heading italic text-white outline-none transition-colors hover:border-white focus-visible:border-white"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} className="font-body not-italic text-dark">
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden
        size={20}
        strokeWidth={2}
        className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 text-gold-soft"
      />
    </span>
  );

  return (
    <form action={action} method="get" className="mx-auto max-w-4xl">
      <p className="font-heading text-[1.6rem] leading-[1.7] text-white/90 sm:text-h2 sm:leading-[1.6]">
        {t('lead')}{' '}
        {blank(
          'guests',
          t('guestsLabel'),
          2,
          GUESTS.map((n) => ({ value: n, label: t('guests', { count: n }) })),
        )}
        {t('moodJoin')}{' '}
        {blank('mood', t('moodLabel'), '', [
          { value: '', label: t('anyMood') },
          ...moods.map((m) => ({ value: m.slug, label: m.name })),
        ])}
        {t('districtJoin')}{' '}
        {blank('district', t('districtLabel'), '', [
          { value: '', label: t('anyDistrict') },
          ...districts.map((d) => ({ value: d.slug, label: d.name })),
        ])}
        .
      </p>

      <div className="mt-10 flex flex-col items-center gap-5">
        <button
          type="submit"
          className="group inline-flex cursor-pointer items-center gap-2.5 rounded-pill bg-white px-7 py-3.5 font-body text-body font-medium text-primary transition-colors hover:bg-surface-warm"
        >
          {t('submit')}
          <ArrowRight
            size={18}
            strokeWidth={2}
            aria-hidden
            className="transition-transform group-hover:translate-x-0.5"
          />
        </button>
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 font-body text-body-sm text-white/80">
          <span>
            {t('alreadyChosen')}{' '}
            <ScrollToBooking className="cursor-pointer font-medium text-white underline decoration-white/40 underline-offset-4 hover:decoration-white">
              {t('checkDates')}
            </ScrollToBooking>
          </span>
          <BestRate on="dark" />
        </div>
      </div>
    </form>
  );
}
