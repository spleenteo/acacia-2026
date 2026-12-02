import type { ResultOf } from 'gql.tada';
import { stripStega } from 'react-datocms/stega';
import type { Locale } from '@/i18n/config';
import { localeUrl } from '@/i18n/paths';
import AcaciaMap from '@/components/AcaciaMap';
import { categoryColor } from '@/components/AcaciaMap/colors';
import type { query } from './page';

export type MapPageProps = { locale: Locale };

export default function MapPageContent({
  locale,
  data,
}: MapPageProps & { data: ResultOf<typeof query> }) {
  // Apartments sit on the map at their address block's pin; one without a pin
  // is left out.
  const homes = data.allApartments.flatMap((apt) => {
    const pin = apt.infoDetail.find(
      (block) => block.__typename === 'InfoAddressBlockRecord' && block.addressMap,
    );
    const at = pin && 'addressMap' in pin ? pin.addressMap : null;
    if (!at) return [];
    return [
      {
        id: apt.id,
        name: apt.name,
        href: localeUrl(locale, `/florence/accommodations/${apt.slug}`),
        type: apt.category.name ?? null,
        district: apt.district?.name ?? null,
        sleeps: apt.sleeps ?? null,
        bedrooms: apt.bedrooms ?? null,
        image: apt.featuredImage.url ? { url: apt.featuredImage.url } : null,
        latitude: at.latitude,
        longitude: at.longitude,
      },
    ];
  });

  // Colours follow creation order, so they don't move when names change or
  // differ between locales.
  const colorById = new Map(
    [...data.allPoiCategories]
      .sort((a, b) => a._createdAt.localeCompare(b._createdAt))
      .map((c, i) => [c.id, categoryColor(i)]),
  );
  const toCategory = (c: { id: string; name?: string | null; icon?: string | null }) => ({
    id: c.id,
    name: c.name ?? '',
    icon: c.icon ?? null,
    color: colorById.get(c.id) ?? categoryColor(0),
  });

  const places = data.allPois
    .filter((poi) => poi.location)
    .map((poi) => ({
      id: poi.id,
      name: poi.name,
      description: poi.description ?? null,
      instagram: poi.instagram ?? null,
      image: poi.featuredImage
        ? { url: poi.featuredImage.url, alt: poi.featuredImage.alt ?? null }
        : null,
      // night_day is a text field: in draft mode it carries stega metadata.
      moment: stripStega(poi.nightDay ?? 'anytime'),
      categories: poi.category.map(toCategory),
      latitude: poi.location!.latitude,
      longitude: poi.location!.longitude,
    }));
  const categories = data.allPoiCategories.map(toCategory);

  // Districts carry no coordinates: each label sits at the centre of the
  // district's apartments.
  const byDistrict = new Map<string, { name: string; slug: string; pins: [number, number][] }>();
  for (const apt of data.allApartments) {
    const home = homes.find((h) => h.id === apt.id);
    if (!apt.district || !home) continue;
    const entry = byDistrict.get(apt.district.id) ?? {
      name: apt.district.name ?? '',
      slug: apt.district.slug,
      pins: [],
    };
    entry.pins.push([home.longitude, home.latitude]);
    byDistrict.set(apt.district.id, entry);
  }
  // Most apartments first: where names collide on the map, the first wins.
  const districts = [...byDistrict]
    .sort((a, b) => b[1].pins.length - a[1].pins.length)
    .map(([id, d]) => ({
      id,
      name: d.name,
      href: localeUrl(locale, `/florence/districts/${d.slug}`),
      longitude: d.pins.reduce((sum, p) => sum + p[0], 0) / d.pins.length,
      latitude: d.pins.reduce((sum, p) => sum + p[1], 0) / d.pins.length,
    }));

  return <AcaciaMap places={places} categories={categories} homes={homes} districts={districts} />;
}
