/** A comment, a CDATA section, a processing instruction, a tag with any `>` inside a quoted attribute value kept in
 *  it, or a run of character data. */
const TOKEN = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<(?:[^>"']|"[^"]*"|'[^']*')*>|[^<]+/g;

const isCData = (t: string) => t.startsWith('<![CDATA[');
/** Markup rather than character data: a CDATA section is character data. */
const isTag = (t: string | undefined): t is string => t !== undefined && t.startsWith('<') && !isCData(t);
const isClose = (t: string) => t.startsWith('</');
/** A tag that opens nothing: a self-closing element, a comment, a declaration, or a processing instruction. */
const isSelfClosing = (t: string) => t.endsWith('/>') || t.startsWith('<!') || t.startsWith('<?');
const preservesSpace = (t: string) => /\sxml:space\s*=\s*(?:"preserve"|'preserve')/.test(t);
/** The elements whose white space is laid out as text, by local name: a prefix may name SVG's namespace. */
const LAID_OUT: ReadonlySet<string> = new Set(['text', 'foreignObject']);
const laysOutSpace = (t: string) => LAID_OUT.has(/^<(?:[^\s/>:]+:)?([^\s/>]+)/.exec(t)![1]);

/** Index of the close tag matching the open tag at `open`. */
function matchingClose(tokens: readonly string[], open: number): number {
  let depth = 0;
  for (let i = open; i < tokens.length; i++) {
    const t = tokens[i];
    if (!isTag(t) || isSelfClosing(t)) continue;
    depth += isClose(t) ? -1 : 1;
    if (depth === 0) return i;
  }
  return tokens.length - 1;
}

/**
 * Indent the compact XML `serializeSvg` writes, one element per line. An
 * element with direct character data (a CDATA section included), an empty
 * element, a `<text>` or `<foreignObject>`, or one under `xml:space="preserve"` is written whole
 * because added whitespace would be read as content.
 * Expects no whitespace between elements.
 */
export function prettyXml(xml: string): string {
  const tokens = xml.match(TOKEN) ?? [];
  const open: number[] = [];
  const characterData = new Set<number>();
  for (const [i, token] of tokens.entries()) {
    if (!isTag(token)) {
      const parent = open.at(-1);
      if (parent !== undefined) characterData.add(parent);
    } else if (isClose(token)) {
      open.pop();
    } else if (!isSelfClosing(token)) {
      open.push(i);
    }
  }
  const lines: string[] = [];
  let depth = 0;
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (!isTag(t) || isSelfClosing(t)) {
      lines.push('  '.repeat(depth) + t);
    } else if (isClose(t)) {
      depth--;
      lines.push('  '.repeat(depth) + t);
    } else if (laysOutSpace(t) || characterData.has(i) || preservesSpace(t) || isClose(tokens[i + 1] ?? '')) {
      const close = matchingClose(tokens, i);
      lines.push('  '.repeat(depth) + tokens.slice(i, close + 1).join(''));
      i = close;
    } else {
      lines.push('  '.repeat(depth) + t);
      depth++;
    }
  }
  return lines.join('\n');
}
