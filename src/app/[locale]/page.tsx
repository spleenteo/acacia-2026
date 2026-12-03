import { setRequestLocale } from 'next-intl/server';
import { executeQuery } from '@/lib/datocms/executeQuery';
import { graphql } from '@/lib/datocms/graphql';
import { type Locale } from '@/i18n/config';
import { indexAlternates } from '@/i18n/paths';
import { draftMode } from 'next/headers';
import { TagFragment } from '@/lib/datocms/commonFragments';
import { toNextMetadata } from 'react-datocms/seo';
import type { Metadata } from 'next';
import { ApartmentCardFragment } from '@/components/ApartmentCard/fragment';
import { MoodCardFragment } from '@/components/MoodCard';
import { SectionHeaderFragment } from '@/components/SectionHeader';
import { ButtonBlockFragment } from '@/components/Button';
import { ResponsiveImageFragment } from '@/components/ResponsiveImage';
import { DistrictCardFragment } from '@/components/DistrictCard/fragment';
import { PoiCardFragment } from '@/components/PoiCard/fragment';
import { ReviewSpotlightFragment } from '@/components/ReviewSpotlight/fragment';
import RealtimeWrapper from '@/lib/datocms/realtime/RealtimeWrapper';
import { getDraftRealtimeOptions } from '@/lib/datocms/realtime/getDraftRealtimeOptions';
import HomeContent, { type HomeProps } from './HomeContent';

const metaQuery = graphql(
  `
    query HomeMetaQuery($locale: SiteLocale!) {
      homePage(locale: $locale) {
        _seoMetaTags(locale: $locale) {
          ...TagFragment
        }
      }
    }
  `,
  [TagFragment],
);

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const { isEnabled } = await draftMode();
  const data = await executeQuery(metaQuery, {
    variables: { locale: locale as Locale },
    includeDrafts: isEnabled,
  });
  return {
    ...toNextMetadata(data.homePage?._seoMetaTags ?? []),
    alternates: indexAlternates(locale as Locale, '/'),
  };
}

export const query = graphql(
  `
    query HomeQuery($locale: SiteLocale!) {
      homePage(locale: $locale) {
        title(locale: $locale, markdown: true)
        subtitle(locale: $locale)
        beddyId
        buttons {
          ...ButtonBlockFragment
        }
        moodsHeader(locale: $locale) {
          ...SectionHeaderFragment
        }
        moods {
          id
          ...MoodCardFragment
          relatedContent {
            __typename
          }
        }
        highlightsHeader(locale: $locale) {
          ...SectionHeaderFragment
        }
        highlightedApartments {
          id
          ...ApartmentCardFragment
        }
        # The first highlighted home, cut wide, is the hero's photo.
        heroPhoto: highlightedApartments {
          featuredImage {
            responsiveImage(imgixParams: { w: 2400, h: 1500, fit: crop }) {
              ...ResponsiveImageFragment
            }
          }
        }
        stayText(locale: $locale, markdown: true)
        doText(locale: $locale, markdown: true)
      }
      # The chooser's choices: every published mood and district, with how
      # many homes each one holds (moods link homes in relatedContent, the
      # same source the apartments finder filters on).
      allMoods(
        locale: $locale
        filter: { _status: { eq: published } }
        orderBy: [position_ASC]
        first: 100
      ) {
        id
        name
        slug
        relatedContent {
          __typename
        }
      }
      allDistricts(locale: $locale, orderBy: [position_ASC], first: 100) {
        ...DistrictCardFragment
        _allReferencingApartmentsMeta {
          count
        }
      }
      # Three of the crew's places, with a photo, for "the crew's Florence".
      crewPicks: allPois(
        locale: $locale
        first: 3
        filter: { featuredImage: { exists: true } }
        orderBy: [_updatedAt_DESC]
      ) {
        id
        ...PoiCardFragment
      }
      # Recent reviews that have a linked apartment — a pool cached with the
      # page, deduped to one review per apartment in HomeContent, which picks one
      # per page load on the client. Fetch wide to ensure enough distinct
      # apartments after dedup.
      spotlightReviews: allGuestbooks(
        locale: $locale
        filter: { apartment: { exists: true } }
        orderBy: date_DESC
        first: 50
      ) {
        id
        ...ReviewSpotlightFragment
      }
    }
  `,
  [
    ApartmentCardFragment,
    MoodCardFragment,
    ResponsiveImageFragment,
    DistrictCardFragment,
    PoiCardFragment,
    SectionHeaderFragment,
    ButtonBlockFragment,
    ReviewSpotlightFragment,
  ],
);

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { isEnabled: isDraftModeEnabled } = await draftMode();

  const variables = { locale: locale as Locale };
  const data = await executeQuery(query, {
    variables,
    includeDrafts: isDraftModeEnabled,
  });

  const resolvedProps: HomeProps = { locale: locale as Locale };

  if (isDraftModeEnabled) {
    return (
      <RealtimeWrapper
        contentComponent={HomeContent}
        resolvedProps={resolvedProps}
        query={query}
        variables={variables}
        initialData={data}
        {...getDraftRealtimeOptions()}
      />
    );
  }

  return <HomeContent {...resolvedProps} data={data} />;
}
