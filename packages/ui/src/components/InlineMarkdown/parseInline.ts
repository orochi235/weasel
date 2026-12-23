import { InlineScan } from './inlineScan';

/** One piece of a line of inline markdown, as {@link parseInline} reads it. */
export type InlineToken =
  | { type: 'text'; text: string }
  | { type: 'code'; text: string }
  /** A shortcut, as `keyLegendsFromChord` reads one. */
  | { type: 'keys'; chord: string }
  | { type: 'strong' | 'em' | 'del'; children: InlineToken[] }
  | { type: 'link'; href: string; children: InlineToken[] };

// No scheme is a relative link. A browser drops leading control characters and spaces before it reads the scheme.
const SAFE_HREF = /^(?:https?:|mailto:|(?![\x00-\x20]|[a-z][a-z0-9+.-]*:))/i;

/**
 * Reads a line of inline markdown: code spans in backticks, a shortcut in `<kbd>Mod+Z</kbd>`, `**strong**`, `*emphasis*`,
 * `~~strikethrough~~`, and `[label](href)` links, with a backslash keeping a mark literal. Nothing
 * block-level. A link whose `href` is not http(s), mailto, or relative comes back as its label alone.
 */
export function parseInline(source: string): InlineToken[] {
  return new InlineScan(source, (href) => SAFE_HREF.test(href)).read();
}

/** The words of a line of inline markdown with its marks taken off, for a label or a description
 *  a screen reader speaks. */
export function inlineMarkdownText(source: string): string {
  const flat = (tokens: InlineToken[]): string =>
    tokens.map((t) => ('text' in t ? t.text : 'chord' in t ? t.chord : flat(t.children))).join('');
  return flat(parseInline(source));
}
