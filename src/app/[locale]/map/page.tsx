import { draftMode } from 'next/headers';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import type { Metadata } from 'next';
import { type Locale } from '@/i18n/config';
import { indexAlternates } from '@/i18n/paths';
import { executeQuery } from '@/lib/datocms/executeQuery';
import { graphql } from '@/lib/datocms/graphql';
import RealtimeWrapper from '@/lib/datocms/realtime/RealtimeWrapper';
import MapPageContent, { type MapPageProps } from './MapPageContent';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'acaciaMap' });
  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    alternates: indexAlternates(locale as Locale, '/map'),
  };
}

// Every POI with a place on the map, and every category for the filter.
export const query = graphql(`
  query AcaciaMapQuery($locale: SiteLocale!) {
    allPois(first: 500, locale: $locale, orderBy: name_ASC) {
      id
      name
      nightDay
      description
      instagram
      featuredImage {
        url(imgixParams: { w: 640, h: 360, fit: crop, auto: format })
        alt
      }
      location {
        latitude
        longitude
      }
      category {
        id
        name(locale: $locale)
        icon
      }
    }
    allApartments(first: 100, locale: $locale, orderBy: name_ASC) {
      id
      name
      slug
      sleeps
      bedrooms
      category {
        name(locale: $locale)
      }
      district {
        id
        name
        slug
      }
      featuredImage {
        url(imgixParams: { w: 640, h: 400, fit: crop, auto: format })
      }
      infoDetail(locale: $locale) {
        __typename
        ... on InfoAddressBlockRecord {
          addressMap {
            latitude
            longitude
          }
        }
      }
    }
    allPoiCategories(first: 100, locale: $locale, orderBy: name_ASC) {
      id
      name
      icon
      _createdAt
    }
  }
`);

export default async function MapPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { isEnabled: isDraftModeEnabled } = await draftMode();

  const variables = { locale: locale as Locale };
  const data = await executeQuery(query, { variables, includeDrafts: isDraftModeEnabled });
  const resolvedProps: MapPageProps = { locale: locale as Locale };

  if (isDraftModeEnabled) {
    return (
      <RealtimeWrapper
        contentComponent={MapPageContent}
        resolvedProps={resolvedProps}
        token={process.env.DATOCMS_DRAFT_CONTENT_CDA_TOKEN!}
        query={query}
        variables={variables}
        initialData={data}
        includeDrafts={isDraftModeEnabled}
        excludeInvalid={false}
        contentLink="v1"
        baseEditingUrl={`${process.env.DATOCMS_BASE_EDITING_URL}${process.env.DATOCMS_ENVIRONMENT ? `/environments/${process.env.DATOCMS_ENVIRONMENT}` : ''}`}
        environment={process.env.DATOCMS_ENVIRONMENT || undefined}
      />
    );
  }

  return <MapPageContent {...resolvedProps} data={data} />;
}
