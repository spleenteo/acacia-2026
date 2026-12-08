import { StructuredText } from 'react-datocms/structured-text';
import type { ComponentProps } from 'react';
import { sanitizeStructuredText, type StructuredTextResponse } from './sanitizeStructuredText';

type StructuredTextProps = ComponentProps<typeof StructuredText>;

type Props = Omit<StructuredTextProps, 'data'> & {
  /** A DatoCMS structured-text field response: `{ value }`, plus `links`,
   *  `blocks`, `inlineBlocks` when the field allows them. gql.tada types these
   *  loosely (JsonField scalar, masked fragments), so any shape is accepted. */
  data: StructuredTextResponse | null | undefined;
};

/**
 * Drop-in for react-datocms' `<StructuredText>` that never throws on content:
 * links, embeds or blocks it can't render are reduced to their text or left
 * out (see `sanitizeStructuredText`). Use it for every structured-text field,
 * so an editor adding a link to a new model can't break a page. No hooks, so
 * it works in server and client components alike.
 */
export default function SafeStructuredText({ data, ...props }: Props) {
  if (!data) return null;

  const safe = sanitizeStructuredText(data, {
    linkToRecord: Boolean(props.renderLinkToRecord),
    inlineRecord: Boolean(props.renderInlineRecord),
    block: Boolean(props.renderBlock),
    inlineBlock: Boolean(props.renderInlineBlock),
  });
  if (!safe) return null;

  return <StructuredText {...props} data={safe as StructuredTextProps['data']} />;
}
