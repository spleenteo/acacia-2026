'use client';

import { type FragmentOf, readFragment } from '@/lib/datocms/graphql';
import { useTranslations } from 'next-intl';
import { Bath, BedDouble, Users } from 'lucide-react';
import CardImage from '@/components/CardImage';
import type { Locale } from '@/i18n/config';
import { modelPath } from '@/i18n/paths';
import { pickCardTint } from '@/lib/heroColor';
import { wonkyClip } from '@/lib/wonkyClip';
import { ApartmentCardFragment } from './fragment';
import Link from 'next/link';

/** Stable numeric seed from a record id, so each card keeps the same wonky tilt. */
const seed = (id: string) => [...id].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);

type Props = {
  data: FragmentOf<typeof ApartmentCardFragment>;
  locale: Locale;
  /** Close the card with a divider — used only in the apartments index list,
   *  where every card is an apartment. Off everywhere else (editorial grids,
   *  mixed masonries) to avoid an inconsistent line under some cards only. */
  divider?: boolean;
};

export default function ApartmentCard({ data, locale, divider = false }: Props) {
  const t = useTranslations('listing');
  const apartment = readFragment(ApartmentCardFragment, data);
  const category = apartment.category?.name;
  const district = apartment.district?.name;
  // Pale wash drawn from the photo's own palette, sitting behind the name.
  const nameTint = pickCardTint(apartment.featuredImage?.colors);
  // The facts a guest chooses by, read before opening the page.
  const facts = [
    { n: apartment.sleeps, Icon: Users, label: t('guests', { count: apartment.sleeps ?? 0 }) },
    {
      n: apartment.bedrooms,
      Icon: BedDouble,
      label: t('bedrooms', { count: apartment.bedrooms ?? 0 }),
    },
    {
      n: apartment.bathrooms,
      Icon: Bath,
      label: t('bathrooms', { count: apartment.bathrooms ?? 0 }),
    },
  ].filter((f) => (f.n ?? 0) > 0);

  return (
    <div>
      <Link href={modelPath('apartment', apartment.slug, locale)!} className="group block">
        <article>
          {/* Image — portrait 3:4 */}
          {apartment.featuredImage?.responsiveImage && (
            <CardImage data={apartment.featuredImage.responsiveImage} />
          )}

          {/* Content — no background, blends with page */}
          <div className="pt-4">
            {category && (
              <p className="mb-2 font-body text-label uppercase tracking-[0.18em] text-muted font-medium">
                {district ? t('typeInDistrict', { type: category, district }) : category}
              </p>
            )}
            <h3 className="font-heading text-h3 font-normal leading-snug text-dark transition-colors duration-300 group-hover:text-primary">
              <span className="relative isolate inline-block font-medium">
                {nameTint && (
                  <span
                    aria-hidden
                    className="absolute -inset-x-2.5 -inset-y-1 -z-10"
                    style={{ backgroundColor: nameTint, clipPath: wonkyClip(seed(apartment.id)) }}
                  />
                )}
                {apartment.name}
              </span>
              {apartment.claim && (
                <span className="font-normal text-muted">, {apartment.claim}</span>
              )}
            </h3>
            {facts.length > 0 && (
              <ul className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 font-body text-caption text-body">
                {facts.map(({ Icon, label }) => (
                  <li key={label} className="flex items-center gap-1.5">
                    <Icon
                      size={16}
                      strokeWidth={1.75}
                      className="shrink-0 text-primary"
                      aria-hidden
                    />
                    {label}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </article>
      </Link>

      {/* Divider closing off the card — clearly separates it from the one below. */}
      {divider && <hr className="mt-8 border-t border-border" />}
    </div>
  );
}
