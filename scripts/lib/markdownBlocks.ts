import { Marked, type Token, type Tokens, type TokensList } from 'marked';
import type { MarkdownBlock } from '../../apps/shared/markdown.ts';

/** How a document's links and headings are addressed where it is shown, rather than where it was written. */
export interface DocumentAddresses {
  /** The id a heading gets, given its GitHub-style slug; without it headings get none. */
  readonly headingId?: (slug: string) => string;
  /** Where a link written in the source file as `href` goes. */
  readonly href: (href: string) => string;
}

type IdentifiedHeading = Tokens.Heading & { id?: string };

const escapeAttribute = (text: string) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

const md = new Marked({
  renderer: {
    heading(token) {
      const { id } = token as IdentifiedHeading;
      const inner = this.parser.parseInline(token.tokens);
      return `<h${token.depth}${id ? ` id="${escapeAttribute(id)}"` : ''}>${inner}</h${token.depth}>\n`;
    },
  },
});

/** The text a run of inline tokens reads as, markup dropped. */
function plainText(tokens: readonly Token[]): string {
  return tokens.map((token) => {
    if ('tokens' in token && token.tokens) return plainText(token.tokens);
    return 'text' in token ? String(token.text) : '';
  }).join('');
}

/**
 * The slug GitHub gives a heading: its text lowercased, punctuation dropped, spaces as hyphens. A repeat
 * of an earlier slug in the document takes `-1`, `-2` and so on.
 */
export function headingSlugger(): (text: string) => string {
  const seen = new Map<string, number>();
  return (text) => {
    const base = text.trim().toLowerCase().replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, '').replace(/ /g, '-');
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base}-${count}`;
  };
}

/**
 * Markdown as prose and code blocks, in document order. Rendered where the
 * site is built, so the client bundle carries no markdown parser.
 *
 * @param headingShift how many levels to lower every heading by, for a document
 *   shown under a page that already has headings of its own
 * @param addresses where its links go and what its headings are called on the page showing it;
 *   without it links are left as written and headings get no id
 */
export function blocksOf(markdown: string, headingShift = 0, addresses?: DocumentAddresses): MarkdownBlock[] {
  const tokens = md.lexer(markdown);
  const slug = headingSlugger();
  for (const token of tokens) {
    if (token.type !== 'heading') continue;
    token.depth = Math.min(6, token.depth + headingShift);
    if (addresses?.headingId) (token as IdentifiedHeading).id = addresses.headingId(slug(plainText(token.tokens ?? [])));
  }
  if (addresses) {
    md.walkTokens(tokens, (token) => {
      if (token.type === 'link') token.href = addresses.href(token.href);
    });
  }
  const blocks: MarkdownBlock[] = [];
  let prose: Token[] = [];

  const flush = () => {
    // The parser reads link definitions off the list it is handed.
    const html = md.parser(Object.assign(prose, { links: tokens.links }) as TokensList).trim();
    if (html) blocks.push({ kind: 'html', html });
    prose = [];
  };

  for (const token of tokens) {
    if (token.type !== 'code') {
      prose.push(token);
      continue;
    }
    flush();
    blocks.push({ kind: 'code', code: token.text, language: token.lang ?? '' });
  }
  flush();
  return blocks;
}

/**
 * A document's `# ` title and the markdown under it. The pages that show a
 * README or a guide draw the title themselves.
 */
export function splitTitle(markdown: string): { title: string | null; body: string } {
  const match = /^\s*# +(.+?) *\n/.exec(markdown);
  if (!match) return { title: null, body: markdown };
  return { title: match[1], body: markdown.slice(match[0].length) };
}
