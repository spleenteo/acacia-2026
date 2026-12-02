import type { ResultOf } from 'gql.tada';
import { stripStega } from 'react-datocms/stega';
import type { Locale } from '@/i18n/config';
import AcaciaMap from '@/components/AcaciaMap';
import { categoryColor } from '@/components/AcaciaMap/colors';
import type { query } from './page';

export type MapPageProps = { locale: Locale };

export default function MapPageContent({ data }: MapPageProps & { data: ResultOf<typeof query> }) {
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

  return <AcaciaMap places={places} categories={categories} />;
}
