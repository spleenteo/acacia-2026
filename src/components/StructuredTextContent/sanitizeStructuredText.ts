/**
 * Makes a DatoCMS Structured Text response safe to hand to react-datocms'
 * `<StructuredText>`, which throws (taking the whole page down) when the
 * document references something the renderer can't resolve: an `itemLink` /
 * `inlineItem` with no `renderLinkToRecord` / `renderInlineRecord`, or whose
 * record is missing from `links`; a `block` / `inlineBlock` with no renderer,
 * or whose record is missing from `blocks` / `inlineBlocks` (e.g. a block model
 * the query doesn't select, which comes back as `{ __typename }` with no id).
 *
 * Its built-in rules run before any `customNodeRules`, so they can't be
 * overridden at render time: the document is cleaned beforehand instead.
 * - an unresolvable `itemLink` is replaced by its children (the text stays);
 * - an unresolvable `inlineItem`, `block` or `inlineBlock` is dropped.
 * Every node dropped or unwrapped is reported with `console.warn` outside
 * production, so a missing query selection or renderer shows up in dev.
 */

type DastNode = {
  type: string;
  item?: string;
  children?: DastNode[];
  [key: string]: unknown;
};

type RecordWithId = { id?: unknown };

export type StructuredTextResponse = {
  value: unknown;
  links?: unknown;
  blocks?: unknown;
  inlineBlocks?: unknown;
};

export type AvailableRenderers = {
  linkToRecord: boolean;
  inlineRecord: boolean;
  block: boolean;
  inlineBlock: boolean;
};

function idsOf(records: unknown): Set<string> {
  if (!Array.isArray(records)) return new Set();
  return new Set(
    (records as RecordWithId[])
      .map((r) => r?.id)
      .filter((id): id is string => typeof id === 'string'),
  );
}

function warn(message: string) {
  if (process.env.NODE_ENV !== 'production') {
    console.warn(`[StructuredText] ${message}`);
  }
}

function isDocument(value: unknown): value is { schema: 'dast'; document: DastNode } {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as { schema?: unknown }).schema === 'dast' &&
    typeof (value as { document?: unknown }).document === 'object'
  );
}

export function sanitizeStructuredText<T extends StructuredTextResponse>(
  data: T,
  renderers: AvailableRenderers,
): T | null {
  if (!isDocument(data.value)) return null;

  const linkIds = idsOf(data.links);
  const blockIds = idsOf(data.blocks);
  const inlineBlockIds = idsOf(data.inlineBlocks);

  const why = (hasRenderer: boolean, id: string | undefined, list: string) =>
    !hasRenderer ? 'no renderer is passed' : `record ${id} is not in data.${list}`;

  function clean(node: DastNode): DastNode[] {
    switch (node.type) {
      case 'itemLink': {
        const children = (node.children ?? []).flatMap(clean);
        if (renderers.linkToRecord && node.item && linkIds.has(node.item)) {
          return [{ ...node, children }];
        }
        warn(
          `itemLink to ${node.item} rendered as plain text: ${why(renderers.linkToRecord, node.item, 'links')}`,
        );
        return children;
      }
      case 'inlineItem':
        if (renderers.inlineRecord && node.item && linkIds.has(node.item)) return [node];
        warn(`inlineItem ${node.item} dropped: ${why(renderers.inlineRecord, node.item, 'links')}`);
        return [];
      case 'block':
        if (renderers.block && node.item && blockIds.has(node.item)) return [node];
        warn(`block ${node.item} dropped: ${why(renderers.block, node.item, 'blocks')}`);
        return [];
      case 'inlineBlock':
        if (renderers.inlineBlock && node.item && inlineBlockIds.has(node.item)) return [node];
        warn(
          `inlineBlock ${node.item} dropped: ${why(renderers.inlineBlock, node.item, 'inlineBlocks')}`,
        );
        return [];
      default:
        return node.children ? [{ ...node, children: node.children.flatMap(clean) }] : [node];
    }
  }

  const [document] = clean(data.value.document);
  return { ...data, value: { ...data.value, document } };
}
