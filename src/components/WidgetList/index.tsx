import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import WidgetTitle from '@/components/WidgetTitle';
import WidgetItemList, { type WidgetItem } from '@/components/WidgetItemList';
import type { Tone } from '@/components/WidgetLabel';

type Props = {
  items: WidgetItem[];
  /** Tone for the label chip + item icons. */
  tone: Tone;
  /** Coloured label chip text. */
  label: ReactNode;
  /** Optional serif title under the chip. */
  title?: ReactNode;
  /** Show only this many rows; the rest sit behind a native disclosure. */
  collapseAfter?: number;
  /** Disclosure label, e.g. "Show all 7". Required with `collapseAfter`. */
  moreLabel?: ReactNode;
};

/**
 * A titled sidebar widget (label chip + optional title + icon list). Shared by
 * the amenities / comforts / essentials lists, which differ only by tone and
 * record type. Renders nothing when there are no items.
 */
export default function WidgetList({ items, tone, label, title, collapseAfter, moreLabel }: Props) {
  if (items.length === 0) return null;

  // Collapse only when it hides at least two rows: a disclosure for a single
  // item costs as much space as the item itself.
  const collapse = collapseAfter !== undefined && moreLabel && items.length > collapseAfter + 1;
  const shown = collapse ? items.slice(0, collapseAfter) : items;
  const rest = collapse ? items.slice(collapseAfter) : [];

  return (
    <div>
      <WidgetTitle tone={tone} label={label} title={title} />
      <WidgetItemList items={shown} tone={tone} />
      {rest.length > 0 && (
        // Native <details>: keyboard, screen readers and find-in-page work
        // without script, and the server-rendered list stays crawlable.
        <details className="group border-t border-border-light">
          <summary className="flex cursor-pointer list-none items-center gap-2 py-2.5 font-body text-caption font-medium text-primary transition-colors hover:text-primary-hover [&::-webkit-details-marker]:hidden">
            {moreLabel}
            <ChevronDown
              aria-hidden
              size={16}
              strokeWidth={1.75}
              className="transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none"
            />
          </summary>
          <WidgetItemList items={rest} tone={tone} />
        </details>
      )}
    </div>
  );
}
