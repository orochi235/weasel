/** A cell's `value` as lines of text: plain, or HTML laid out as a browser lays it out. */

/** The elements a browser lays out as blocks, each on lines of its own. */
const BLOCKS: ReadonlySet<string> = new Set([
  'address', 'article', 'aside', 'blockquote', 'caption', 'center', 'dd', 'details', 'dialog', 'div', 'dl', 'dt', 'fieldset', 'figcaption',
  'figure', 'footer', 'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hr', 'li', 'main', 'nav', 'ol', 'p', 'pre', 'section', 'summary',
  'table', 'tbody', 'tfoot', 'thead', 'tr', 'ul',
]);
/** The elements a browser shows nothing of. */
const UNSHOWN: ReadonlySet<string> = new Set(['script', 'style', 'template', 'head', 'title']);
/** HTML's whitespace, which folds; a no-break space is not among it. */
const SPACE = /[ \t\n\r\f]/;

/** Text as it is laid out line by line: a run of whitespace is one space, held back until text follows on the same line,
 *  so none is left at either end of a line, whatever stands between. */
class Layout {
  out = '';
  private pending = false;
  private atLineStart = (): boolean => this.out === '' || this.out.endsWith('\n');
  text(text: string): void {
    for (const ch of text) {
      if (SPACE.test(ch)) this.pending = true;
      else {
        if (this.pending && !this.atLineStart()) this.out += ' ';
        this.pending = false;
        this.out += ch;
      }
    }
  }
  /** Whitespace kept as written, as inside a `pre`. */
  kept(text: string): void {
    if (this.pending && !this.atLineStart() && text !== '') this.out += ' ';
    this.pending = false;
    this.out += text;
  }
  space(): void { this.pending = true; }
  lineBreak(): void {
    this.out += '\n';
    this.pending = false;
  }
  /** Ends the line, unless one has just ended. */
  block(): void {
    if (!this.atLineStart()) this.out += '\n';
    this.pending = false;
  }
}

function walk(node: Node, layout: Layout, inPre: boolean): void {
  for (let child = node.firstChild; child !== null; child = child.nextSibling) {
    if (child.nodeType === 3) {
      const data = (child as Text).data;
      if (inPre) layout.kept(data);
      else layout.text(data);
      continue;
    }
    if (child.nodeType !== 1) continue;
    const name = (child as Element).localName;
    if (UNSHOWN.has(name)) continue;
    if (name === 'br') {
      layout.lineBreak();
      continue;
    }
    if (name === 'td' || name === 'th') layout.space();
    const block = BLOCKS.has(name);
    if (block) layout.block();
    walk(child, layout, inPre || name === 'pre');
    if (block) layout.block();
  }
}

/** HTML as text, where a break is a line break, a block starts and ends a line, table cells sit a space apart, and a run
 *  of whitespace is one space, dropped at either end of a line, except inside a `pre`, as a browser lays it out. Comments,
 *  scripts and styles show nothing, and entities read as an HTML parser reads them. */
function htmlText(html: string): string {
  const layout = new Layout();
  // Text with no tag and no entity is laid out as it is, rather than parsed.
  if (!html.includes('<') && !html.includes('&')) {
    layout.text(html);
    return layout.out;
  }
  const doc = new DOMParser().parseFromString(html, 'text/html');
  walk(doc.body, layout, false);
  // A document a DOMParser made is kept alive by jsdom unless its tree is taken out (docs/traps/testing.md).
  doc.documentElement.remove();
  return layout.out;
}

/** `value` as lines. With `html`, it is laid out as a browser lays out HTML: tags show nothing, whitespace folds, `<br>`
 *  and block elements break lines, and entities are decoded. Empty lines at either end are dropped. */
export function cellLines(value: string, html: boolean): string[] {
  const lines = (html ? htmlText(value) : value).replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').split('\n');
  while (lines.length > 0 && lines[0]!.trim() === '') lines.shift();
  while (lines.length > 0 && lines[lines.length - 1]!.trim() === '') lines.pop();
  return lines;
}
