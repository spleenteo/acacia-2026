import { type FragmentOf, graphql, readFragment } from '@/lib/datocms/graphql';
import WidgetList from '@/components/WidgetList';

export const EssentialFragment = graphql(`
  fragment EssentialFragment on EssentialRecord {
    id
    name(locale: $locale)
    icon
    url(locale: $locale)
  }
`);

type Props = {
  data: FragmentOf<typeof EssentialFragment>[];
  label: string;
  title?: string;
  collapseAfter?: number;
  /** Receives the number of hidden rows. */
  moreLabel?: (hidden: number) => string;
};

export default function EssentialsList({ data, label, title, collapseAfter, moreLabel }: Props) {
  const essentials = data.map((d) => readFragment(EssentialFragment, d));
  const hidden = collapseAfter !== undefined ? essentials.length - collapseAfter : 0;
  return (
    <WidgetList
      items={essentials}
      tone="rust"
      label={label}
      title={title}
      collapseAfter={collapseAfter}
      moreLabel={moreLabel && hidden > 0 ? moreLabel(hidden) : undefined}
    />
  );
}
