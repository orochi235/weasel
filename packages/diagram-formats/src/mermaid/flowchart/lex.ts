/** A Mermaid flowchart's tokens: ids, node shapes, links, and the raw rest of keyword lines. */
import { lineError } from '../../lineError';
import { frontMatter } from '../common/header';
import { metaEnd } from '../common/meta';

/** A node shape's syntax, by the brackets around its text. */
export type MermaidShape =
  | 'rect' | 'rounded' | 'stadium' | 'subroutine' | 'cylinder' | 'circle' | 'double-circle' | 'asymmetric'
  | 'diamond' | 'hexagon' | 'lean-right' | 'lean-left' | 'trapezoid' | 'inv-trapezoid';

/** A link end: an arrow, a circle, or a cross. */
export type LinkHead = '<' | '>' | 'o' | 'x';

export type MermaidToken = { line: number } & (
  | { kind: 'word' | 'rest' | 'pipe' | 'class' | 'meta' | 'amp' | 'edge-id'; value: string }
  | { kind: 'shape'; shape: MermaidShape; text: string }
  | { kind: 'link'; stroke: 'normal' | 'thick' | 'dotted' | 'invisible'; start?: LinkHead; end?: LinkHead; text?: string }
  | { kind: 'sep' }
);

/** A flowchart's tokens, and what came before them. */
export interface MermaidLex {
  tokens: MermaidToken[];
  /** The front matter's `title`. */
  title?: string;
  /** The front matter's lines other than its title. */
  frontConfig?: string;
  /** How many `%%{…}%%` directives there were. */
  directives: number;
  /** The line the text ends on, counting every line break the lexer reads as one. */
  lastLine: number;
}

/** Keywords whose line runs to its end as one `rest` token. */
export const REST_KEYWORDS: ReadonlySet<string> = new Set([
  'flowchart', 'graph', 'flowchart-elk', 'subgraph', 'style', 'classDef', 'class', 'linkStyle', 'click', 'direction',
  'accTitle', 'accDescr',
]);

/** Keywords whose statement holds colors, where `#f00;` is a color then a separator and no character reference. */
const STYLE_KEYWORDS: ReadonlySet<string> = new Set(['style', 'classDef', 'linkStyle']);

/** Each shape's openers, longest first, and the closers each may end with. */
export const SHAPES: readonly (readonly [string, readonly (readonly [string, MermaidShape])[]])[] = [
  ['(((', [[')))', 'double-circle']]], ['([', [['])', 'stadium']]], ['((', [['))', 'circle']]], ['(', [[')', 'rounded']]],
  ['[[', [[']]', 'subroutine']]], ['[(', [[')]', 'cylinder']]],
  ['[/', [['/]', 'lean-right'], ['\\]', 'trapezoid']]], ['[\\', [['\\]', 'lean-left'], ['/]', 'inv-trapezoid']]],
  ['[', [[']', 'rect']]], ['{{', [['}}', 'hexagon']]], ['{', [['}', 'diamond']]], ['>', [[']', 'asymmetric']]],
];

/**
 * A word: an id, a keyword or a class name. It starts with a letter, a digit or `_`, then may take combining marks, so a
 * decomposed accent or a script that needs marks stays one word, and keeps a `-` or `.` only between word characters.
 */
export const WORD_PATTERN = '[\\p{L}\\p{N}_](?:[\\p{L}\\p{M}\\p{N}_]|[-.](?=[\\p{L}\\p{M}\\p{N}_]))*';
const WORD = new RegExp(WORD_PATTERN, 'uy');
const LINK = /([<ox])?(-{2,}|={2,}|-\.+-?|~{3,})([>ox])?/uy;
const CLOSERS: Readonly<Record<'-' | '=' | '.', RegExp>> = { '-': /[ \t]*(--+[>ox]|---+)/y, '=': /[ \t]*(==+[>ox]|===+)/y, '.': /[ \t]*(\.+-+[>ox]?)/y };

const fail = (line: number, message: string) => lineError('Mermaid', line, message);

const strokeOf = (body: string) => (body.startsWith('~') ? 'invisible' : body.startsWith('=') ? 'thick' : body.includes('.') ? 'dotted' : 'normal');


class MermaidLexer {
  readonly tokens: MermaidToken[] = [];
  readonly text: string;
  i = 0;
  line = 1;
  title: string | undefined;
  frontConfig: string | undefined;
  directives = 0;

  constructor(source: string) {
    this.text = source.replace(/\r\n?/g, '\n');
  }

  push(t: MermaidToken): void {
    const last = this.tokens[this.tokens.length - 1];
    if (t.kind === 'sep' && (last === undefined || last.kind === 'sep')) return;
    this.tokens.push(t);
  }

  atStart(): boolean {
    const last = this.tokens[this.tokens.length - 1];
    return last === undefined || last.kind === 'sep';
  }

  sticky(re: RegExp): RegExpExecArray | null {
    re.lastIndex = this.i;
    return re.exec(this.text);
  }

  lineEnd(): number {
    const end = this.text.indexOf('\n', this.i);
    return end < 0 ? this.text.length : end;
  }

  frontMatter(): void {
    const front = frontMatter(this.text);
    this.title = front.title;
    this.frontConfig = front.config;
    this.i = front.length;
    this.line += front.lines;
  }

  run(): MermaidLex {
    this.frontMatter();
    const { text } = this;
    while (this.i < text.length) {
      const c = text[this.i]!;
      if (c === '\n' || c === ';') {
        this.push({ kind: 'sep', line: this.line });
        if (c === '\n') this.line++;
        this.i++;
      } else if (c === ' ' || c === '\t') {
        this.i++;
      } else if (text.startsWith('%%{', this.i)) {
        this.directive();
      } else if (text.startsWith('%%', this.i)) {
        this.i = this.lineEnd();
      } else if (!this.mark(c) && !this.link()) {
        this.word(c);
      }
    }
    return {
      tokens: this.tokens,
      ...(this.title !== undefined ? { title: this.title } : {}),
      ...(this.frontConfig !== undefined ? { frontConfig: this.frontConfig } : {}),
      directives: this.directives,
      lastLine: this.line,
    };
  }

  directive(): void {
    const end = this.text.indexOf('}%%', this.i);
    if (end < 0) throw fail(this.line, 'a directive opened here is never closed');
    const stop = end + 3;
    for (let k = this.i; k < stop; k++) if (this.text[k] === '\n') this.line++;
    this.i = stop;
    this.directives++;
  }

  /** `&`, `:::class`, `@{ … }`, or `|text|`: whether one was read. */
  mark(c: string): boolean {
    const { text, line } = this;
    if (c === '&') {
      this.push({ kind: 'amp', value: '&', line });
      this.i++;
    } else if (text.startsWith(':::', this.i)) {
      this.i += 3;
      const m = this.sticky(WORD);
      if (m === null) throw fail(line, 'a class name must follow ":::"');
      this.i += m[0].length;
      this.push({ kind: 'class', value: m[0], line });
    } else if (text.startsWith('@{', this.i)) {
      const end = metaEnd(text, this.i + 2);
      if (end < 0) throw fail(line, 'node metadata is never closed');
      const value = text.slice(this.i + 2, end);
      this.push({ kind: 'meta', value, line });
      for (const ch of value) if (ch === '\n') this.line++;
      this.i = end + 1;
    } else if (c === '|') {
      this.push({ kind: 'pipe', value: this.delimited('|', '|'), line });
    } else {
      return false;
    }
    return true;
  }

  word(c: string): void {
    const word = this.sticky(WORD);
    if (word === null) throw fail(this.line, `cannot read "${c}"`);
    const start = this.atStart();
    const header = this.tokens.length === 0;
    this.i += word[0].length;
    if (this.text[this.i] === '@' && this.linkAt(this.i + 1)) {
      this.i++;
      this.push({ kind: 'edge-id', value: word[0], line: this.line });
      return;
    }
    this.push({ kind: 'word', value: word[0], line: this.line });
    if (start && word[0] === 'accDescr' && /^[ \t]*\{/.test(this.text.slice(this.i, this.lineEnd()))) {
      this.descrBlock();
      return;
    }
    const keyword = start && REST_KEYWORDS.has(word[0]) && /^(?:[ \t:]|$|\n)/.test(this.text.slice(this.i, this.i + 1));
    if (keyword && (header || !this.namesNode())) {
      if (word[0] === 'subgraph') this.subgraph();
      else this.rest(word[0], header);
      return;
    }
    this.shape();
  }

  /** Whether what follows the blanks from here, a link, an edge id and its link, or `&`, makes the word before a node id. */
  namesNode(): boolean {
    const { text } = this;
    const k = this.blanks(this.i);
    if (text[k] === '&' || this.linkAt(k)) return true;
    WORD.lastIndex = k;
    const id = WORD.exec(text);
    return id !== null && text[k + id[0].length] === '@' && this.linkAt(k + id[0].length + 1);
  }

  /**
   * The rest of a keyword's statement as one `rest` token: to the line's end or a `;` outside quotes. A `%%{ … }%%`
   * directive in it is counted as anywhere else and left out of the text, and neither a `;` nor a line break inside
   * one ends the statement. The `;` closing a `#59;` or `#quot;` reference ends nothing either, but in a style, a
   * `classDef` or a `linkStyle`, where `fill:#f00;` is a color then a separator. On the header, a `%%` comment ends it.
   */
  rest(keyword: string, header: boolean): void {
    const { text } = this;
    const line = this.line;
    const references = !STYLE_KEYWORDS.has(keyword);
    let out = '';
    let from = this.i;
    let k = this.i;
    let quoted = false;
    let stop: number | undefined;
    while (k < text.length && text[k] !== '\n') {
      const c = text[k];
      if (c === '"') {
        quoted = !quoted;
      } else if (!quoted && text.startsWith('%%{', k)) {
        out += text.slice(from, k);
        this.i = k;
        this.directive();
        from = k = this.i;
        continue;
      } else if (!quoted && header && text.startsWith('%%', k)) {
        const eol = text.indexOf('\n', k);
        stop = eol < 0 ? text.length : eol;
        break;
      } else if (!quoted && c === ';' && !(references && /#[\p{L}\p{N}]+$/u.test(text.slice(from, k)))) {
        break;
      }
      k++;
    }
    out += text.slice(from, k);
    const rest = out.replace(/^[ \t]*:?/, '').trim();
    if (rest !== '') this.push({ kind: 'rest', value: rest, line });
    this.i = stop ?? k;
  }

  /**
   * A subgraph's declaration: its id alone, its id then a title in brackets, or else its title alone (quoted or not)
   * as a `rest` token. A `;` inside the brackets is text, and anything after them but the end of the statement is an
   * error.
   */
  subgraph(): void {
    const { text } = this;
    const line = this.line;
    const k = this.blanks(this.i);
    WORD.lastIndex = k;
    const id = text[k] === '"' ? null : WORD.exec(text);
    if (id !== null) {
      const after = this.blanks(k + id[0].length);
      if (text[after] === '[') {
        this.push({ kind: 'word', value: id[0], line });
        this.i = after;
        this.push({ kind: 'shape', shape: 'rect', text: this.delimited('[', ']'), line });
        const end = this.blanks(this.i);
        if (!this.endsStatement(end)) throw fail(this.line, `expected the end of the subgraph declaration, found "${text[end]}"`);
        return;
      }
      if (this.endsStatement(after)) {
        this.push({ kind: 'word', value: id[0], line });
        this.i = after;
        return;
      }
    }
    this.rest('subgraph', false);
  }

  /** Whether a statement ends at `k`: the text's end, a line break, a `;`, or a comment or directive. */
  endsStatement(k: number): boolean {
    return k >= this.text.length || this.text[k] === '\n' || this.text[k] === ';' || this.text.startsWith('%%', k);
  }

  /** An `accDescr { … }` block's text, which may run over several lines, as one `rest` token. */
  descrBlock(): void {
    const line = this.line;
    const open = this.text.indexOf('{', this.i);
    const close = this.text.indexOf('}', open);
    if (close < 0) throw fail(line, 'an accDescr block is never closed');
    const body = this.text.slice(open + 1, close);
    for (const c of body) if (c === '\n') this.line++;
    const rest = body.split('\n').map((l) => l.trim()).filter((l) => l !== '').join('\n');
    if (rest !== '') this.push({ kind: 'rest', value: rest, line });
    this.i = close + 1;
  }

  /** Where the spaces and tabs from `k` end. */
  blanks(k: number): number {
    while (this.text[k] === ' ' || this.text[k] === '\t') k++;
    return k;
  }

  /**
   * The quoted string whose opening quote is at `k`, which may run over several lines as Mermaid's quoted and Markdown
   * strings do, and where its closing quote ends. Throws, naming the line it opened on, when it never closes.
   */
  quoted(k: number): { value: string; next: number } {
    const end = this.text.indexOf('"', k + 1);
    if (end < 0) throw fail(this.lineAt(k), 'a quoted string is never closed');
    return { value: this.text.slice(k + 1, end), next: end + 1 };
  }

  /** The line `k` is on, `k` at or past the lexer's place. */
  lineAt(k: number): number {
    let line = this.line;
    for (let at = this.i; at < k; at++) if (this.text[at] === '\n') line++;
    return line;
  }

  /** Moves to `k`, counting the lines passed. */
  advance(k: number): void {
    this.line = this.lineAt(k);
    this.i = k;
  }

  /** Text up to `close` on this line, or a quoted string then, past blanks, `close`. */
  delimited(open: string, close: string): string {
    const { text, line } = this;
    const from = this.blanks(this.i + open.length);
    let out: string;
    if (text[from] === '"') {
      const q = this.quoted(from);
      out = q.value;
      const at = this.blanks(q.next);
      if (!text.startsWith(close, at)) throw fail(this.lineAt(q.next), `expected "${close}" after a quoted string`);
      this.advance(at);
    } else {
      const end = text.indexOf(close, from);
      if (end < 0 || text.slice(from, end).includes('\n')) throw fail(line, `text opened with "${open}" is never closed`);
      out = text.slice(from, end).trim();
      this.i = end;
    }
    this.i += close.length;
    return out;
  }

  shape(): void {
    for (const [open, closers] of SHAPES) {
      if (!this.text.startsWith(open, this.i)) continue;
      const from = this.i + open.length;
      const found = closers
        .map(([close, kind]) => ({ close, kind, at: this.closeAt(from, close) }))
        .filter((f) => f.at >= 0)
        .sort((a, b) => a.at - b.at)[0];
      if (found === undefined) throw fail(this.line, `a shape opened with "${open}" is never closed`);
      const line = this.line;
      this.push({ kind: 'shape', shape: found.kind, text: this.delimited(open, found.close), line });
      return;
    }
  }

  /** Where `close` starts: past blanks after a quoted string, else on this line; -1 when it is not there. */
  closeAt(from: number, close: string): number {
    const { text } = this;
    const k = this.blanks(from);
    if (text[k] === '"') {
      const at = this.blanks(this.quoted(k).next);
      return text.startsWith(close, at) ? at : -1;
    }
    const at = text.indexOf(close, k);
    const eol = text.indexOf('\n', from);
    return at < 0 || (eol >= 0 && at > eol) ? -1 : at;
  }

  /** Whether a link starts at `at`. */
  linkAt(at: number): boolean {
    LINK.lastIndex = at;
    return LINK.test(this.text);
  }

  link(): boolean {
    const m = this.sticky(LINK);
    if (m === null) return false;
    const [whole, lead, body, tail] = m as unknown as [string, LinkHead | undefined, string, LinkHead | undefined];
    const stroke = strokeOf(body);
    const circleOrCross = lead === 'o' || lead === 'x';
    if (tail !== undefined || !(body === '--' || body === '==' || /^-\.+$/.test(body))) {
      if (circleOrCross && tail !== lead) return false;
      this.i += whole.length;
      this.push({ kind: 'link', stroke, ...(lead ? { start: lead } : {}), ...(tail ? { end: tail } : {}), line: this.line });
      return true;
    }
    const closed = this.linkText(body, this.i + whole.length);
    if (circleOrCross && closed?.end !== lead) return false;
    if (closed === undefined) throw fail(this.line, `a link's text after "${body}" is never closed`);
    const line = this.line;
    this.advance(closed.next);
    const { label, end } = closed;
    this.push({ kind: 'link', stroke, ...(lead ? { start: lead } : {}), ...(end ? { end } : {}), text: label, line });
    return true;
  }

  /**
   * The text of a link opened with `body` whose text starts at `from`, the head its closing arrow ends in, and
   * where that arrow ends; undefined when nothing closes unquoted text on its line. Quoted text may run over lines,
   * and its closing arrow must follow its closing quote, past blanks: one that does not is an error, never text.
   */
  linkText(body: string, from: number): { label: string; end: LinkHead | undefined; next: number } | undefined {
    const { text } = this;
    const closer = CLOSERS[body.includes('.') ? '.' : body[0] as '-' | '='];
    const start = this.blanks(from);
    let label: string;
    let k: number;
    if (text[start] === '"') {
      const q = this.quoted(start);
      label = q.value;
      k = q.next;
      closer.lastIndex = k;
      if (!closer.test(text)) throw fail(this.lineAt(k), `expected a closing "${body}" link after a quoted string`);
    } else {
      for (k = start; k < text.length && text[k] !== '\n'; k++) {
        closer.lastIndex = k;
        if (closer.test(text)) break;
      }
      if (k >= text.length || text[k] === '\n') return undefined;
      label = text.slice(start, k).trim();
    }
    closer.lastIndex = k;
    const close = closer.exec(text)!;
    const head = close[1]!.slice(-1);
    return { label, end: '>ox'.includes(head) ? head as LinkHead : undefined, next: k + close[0].length };
  }
}

/** Splits a Mermaid flowchart into tokens. Throws, naming the line, on text it cannot read. */
export function lexFlowchart(source: string): MermaidLex {
  return new MermaidLexer(source).run();
}
