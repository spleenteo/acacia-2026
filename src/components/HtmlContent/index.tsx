type Props = {
  html: string | null | undefined;
  className?: string;
};

/**
 * Renders HTML content from DatoCMS text fields queried with `markdown: true`.
 * Content comes from a trusted source (DatoCMS), so dangerouslySetInnerHTML is safe.
 *
 * This component will be replaced with a Structured Text renderer
 * when the DatoCMS schema migrates from markdown to Structured Text.
 */
// A link with no text (a leftover in some CMS records, e.g. a district
// description ending in `<a href="…"></a>`) renders as a 0×0 stop that
// keyboard users land on and screen readers announce with no name.
const EMPTY_LINK = /<a\b[^>]*>\s*<\/a>/gi;

export default function HtmlContent({ html, className }: Props) {
  if (!html) return null;

  return (
    <div
      className={`prose prose-acacia ${className ?? ''}`}
      dangerouslySetInnerHTML={{ __html: html.replace(EMPTY_LINK, '') }}
    />
  );
}
