'use client';

import { BadgeCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';

type Props = {
  /** `light` sits on a pale surface, `dark` on the plum or navy panels. */
  on?: 'light' | 'dark';
  /** The longer wording, "Book direct: best rate guaranteed", for first contact. */
  long?: boolean;
  className?: string;
};

/**
 * The direct-booking promise: booking here is never dearer than on the
 * platforms. One component so the wording and the mark stay the same in the
 * header, the listing hero and the apartment page.
 */
export default function BestRate({ on = 'light', long = false, className = '' }: Props) {
  const t = useTranslations('booking');
  return (
    <p
      className={[
        'inline-flex items-center gap-1.5 font-body text-caption font-medium',
        on === 'dark' ? 'text-white' : 'text-dark',
        className,
      ].join(' ')}
    >
      <BadgeCheck
        size={16}
        strokeWidth={2}
        aria-hidden
        className={['shrink-0', on === 'dark' ? 'text-gold-soft' : 'text-primary'].join(' ')}
      />
      {long ? t('bestRateDirect') : t('bestRate')}
    </p>
  );
}
