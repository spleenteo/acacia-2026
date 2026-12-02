import { ExternalLink } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type FragmentOf, graphql, readFragment } from '@/lib/datocms/graphql';
import WidgetTitle from '@/components/WidgetTitle';
import DistrictAnchor from '@/components/DistrictAnchor';
import PoiMap, { type MapPlace } from '@/components/PoiMap';

export const InfoAddressFragment = graphql(`
  fragment InfoAddressFragment on InfoAddressBlockRecord {
    id
    detailsLabel {
      name(locale: $locale)
    }
    addressText
    addressMap {
      latitude
      longitude
    }
  }
`);

type District = {
  name: string;
  slug: string;
};

type Props = {
  data: FragmentOf<typeof InfoAddressFragment>[];
  title: string;
  district?: District | null;
  /**
   * 'stacked' (default): title, address, then a small map.
   * 'overlay': full-width tall map with the title and address in a card over
   * its top-left corner from md up; on phones it stacks like 'stacked'.
   */
  variant?: 'stacked' | 'overlay';
  /** Places of the district, marked on the map beside the home. */
  places?: MapPlace[];
};

export default function InfoDetail({
  data,
  title,
  district,
  variant = 'stacked',
  places = [],
}: Props) {
  const overlay = variant === 'overlay';
  const t = useTranslations('apartment');
  const tMap = useTranslations('map');
  if (data.length === 0) return null;

  return (
    <div>
      {!overlay && <WidgetTitle tone="slate" label={title} />}
      {data.map((item, index) => {
        const info = readFragment(InfoAddressFragment, item);
        const mapsUrl = info.addressMap
          ? `https://www.google.com/maps?q=${info.addressMap.latitude},${info.addressMap.longitude}`
          : null;
        return (
          <div key={info.id} className={overlay ? 'relative' : 'py-1.5'}>
            <div
              className={
                overlay
                  ? 'md:absolute md:left-6 md:top-6 md:z-10 md:w-[22rem] md:max-w-[calc(100%-3rem)] md:rounded-card md:bg-card md:px-6 md:pb-5 md:pt-5 md:shadow-card'
                  : undefined
              }
            >
              {overlay && index === 0 && (
                <WidgetTitle tone="slate" label={title} spacingClassName="mt-10 mb-3 md:mt-0" />
              )}
              <div className="flex items-center gap-3">
                <p className="flex-1 text-muted text-caption leading-snug">
                  {info.addressText}
                  {district && (
                    <>
                      {' ('}
                      <DistrictAnchor
                        name={district.name}
                        className="text-primary hover:text-primary-hover transition-colors cursor-pointer"
                      />
                      {')'}
                    </>
                  )}
                </p>
                {mapsUrl && (
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={t('openInMaps')}
                    className="shrink-0 text-muted/50 hover:text-primary transition-colors duration-300"
                  >
                    <ExternalLink size={16} strokeWidth={1.5} />
                  </a>
                )}
              </div>
            </div>
            {info.addressMap && (
              <div className={`overflow-hidden rounded-card ${overlay ? 'mt-3 md:mt-0' : 'mt-2'}`}>
                <PoiMap
                  home={{
                    latitude: info.addressMap.latitude,
                    longitude: info.addressMap.longitude,
                    label: tMap('home'),
                  }}
                  places={places}
                  // The overlay card is 22rem wide, 1.5rem in from the edge.
                  overlayInset={overlay ? 376 : 0}
                  // 460px is the height picked in live review for the overlay map.
                  className={overlay ? 'h-[220px] md:h-[460px]' : 'h-[220px]'}
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
