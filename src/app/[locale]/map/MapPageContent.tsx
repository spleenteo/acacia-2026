import type { ResultOf } from 'gql.tada';
import { stripStega } from 'react-datocms/stega';
import type { Locale } from '@/i18n/config';
import AcaciaMap from '@/components/AcaciaMap';
import type { query } from './page';

export type MapPageProps = { locale: Locale };

export default function MapPageContent({ data }: MapPageProps & { data: ResultOf<typeof query> }) {
  const places = data.allPois
    .filter((poi) => poi.location)
    .map((poi) => ({
      id: poi.id,
      name: poi.name,
      description: poi.description ?? null,
      // night_day is a text field: in draft mode it carries stega metadata.
      moment: stripStega(poi.nightDay ?? 'anytime'),
      categories: poi.category.map((c) => ({ id: c.id, name: c.name ?? '', icon: c.icon ?? null })),
      latitude: poi.location!.latitude,
      longitude: poi.location!.longitude,
    }));
  const categories = data.allPoiCategories.map((c) => ({
    id: c.id,
    name: c.name ?? '',
    icon: c.icon ?? null,
  }));

  return <AcaciaMap places={places} categories={categories} />;
}
