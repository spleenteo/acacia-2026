import type { StructuredText } from 'react-datocms/structured-text';
import type { ComponentProps } from 'react';
import SafeStructuredText from './SafeStructuredText';

type StructuredTextProps = ComponentProps<typeof StructuredText>;

type Props = {
  /** A DatoCMS structured-text field response — at minimum `{ value }`, plus
   *  `links` / `blocks` when the field allows them. */
  data?: { value: unknown } | null;
  className?: string;
  renderLinkToRecord?: StructuredTextProps['renderLinkToRecord'];
  renderInlineRecord?: StructuredTextProps['renderInlineRecord'];
  renderBlock?: StructuredTextProps['renderBlock'];
};

/**
 * Renders a DatoCMS Structured Text field via react-datocms. Mirrors the
 * `prose prose-acacia` wrapper used by `HtmlContent`, so editorial copy keeps
 * the same typographic rhythm whether it comes from a legacy markdown field or
 * the new structured-text field. Renders through `SafeStructuredText`, so links
 * or blocks without a renderer degrade to text instead of breaking the page.
 */
export default function StructuredTextContent({
  data,
  className,
  renderLinkToRecord,
  renderInlineRecord,
  renderBlock,
}: Props) {
  if (!data?.value) return null;

  return (
    <div className={`prose prose-acacia ${className ?? ''}`}>
      <SafeStructuredText
        data={data}
        renderLinkToRecord={renderLinkToRecord}
        renderInlineRecord={renderInlineRecord}
        renderBlock={renderBlock}
      />
    </div>
  );
}
