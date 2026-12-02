import { ArrowRight, BedDouble, Users } from 'lucide-react';
import type { AcaciaMapHome } from './index';

export type HomeCardLabels = {
  guests: (count: number) => string;
  bedrooms: (count: number) => string;
  view: string;
};

/**
 * The card an apartment marker opens on the Acacia Map: photo, name, type
 * (category) and district, guests and bedrooms, and a link to the apartment's
 * page. Rendered by its own React root inside the MapLibre popup, outside the
 * next-intl provider, so its strings come in as props.
 */
export default function HomeCard({
  home,
  labels,
}: {
  home: AcaciaMapHome;
  labels: HomeCardLabels;
}) {
  return (
    <article className="w-[18.5rem] max-w-[calc(100vw-3rem)] font-body">
      {home.image && (
        <a href={home.href} tabIndex={-1} aria-hidden>
          {/* eslint-disable-next-line @next/next/no-img-element -- imgix-sized, inside a map popup */}
          <img
            src={home.image.url}
            alt=""
            width={640}
            height={400}
            className="aspect-[16/10] w-full object-cover"
          />
        </a>
      )}
      <div className="px-5 pb-4 pt-4">
        <p className="text-caption text-muted">
          {[home.type, home.district].filter(Boolean).join(' · ')}
        </p>
        <h3 className="mt-0.5 font-heading text-h4 leading-tight text-dark">
          <a href={home.href} className="transition-colors hover:text-primary">
            {home.name}
          </a>
        </h3>
        <ul className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-caption text-body">
          {home.sleeps != null && (
            <li className="flex items-center gap-1.5">
              <Users size={15} strokeWidth={1.75} className="text-primary" aria-hidden />
              {labels.guests(home.sleeps)}
            </li>
          )}
          {home.bedrooms != null && home.bedrooms > 0 && (
            <li className="flex items-center gap-1.5">
              <BedDouble size={15} strokeWidth={1.75} className="text-primary" aria-hidden />
              {labels.bedrooms(home.bedrooms)}
            </li>
          )}
        </ul>
        <a
          href={home.href}
          className="mt-4 flex items-center justify-center gap-2 rounded-pill bg-primary px-4 py-2.5 text-caption font-semibold text-white transition-colors hover:bg-primary-hover"
        >
          {labels.view}
          <ArrowRight size={15} strokeWidth={2} aria-hidden />
        </a>
      </div>
    </article>
  );
}
