/** Mermaid text and ids, read and written alike by every diagram kind. */
import { ENTITY_NAME, markupLines } from '../../graphRead';
import { freshId } from '@weasel-js/registry';

const isSpace = (c: string | undefined): boolean => c === undefined || /\s/.test(c);
const isWord = (c: string | undefined): boolean => c !== undefined && /[\p{L}\p{N}]/u.test(c);

/** Markdown `text` with its `**` and `__` emphasis delimiters dropped where Markdown reads them as such: in matched
 *  pairs, outside code spans, an opener before text and a closer after it, and a `__` only at a word's edge, so
 *  `snake__case__name` keeps its underscores. A code span keeps its backticks. */
export function withoutEmphasis(text: string): string {
  const cuts: number[] = [];
  const open: Record<string, number[]> = { '**': [], __: [] };
  for (let i = 0; i < text.length;) {
    if (text[i] === '`') {
      const run = /`+/y;
      run.lastIndex = i;
      const ticks = run.exec(text)![0];
      const close = new RegExp(`(?<!\`)${ticks}(?!\`)`, 'g');
      close.lastIndex = i + ticks.length;
      const end = close.exec(text);
      i = end === null ? i + ticks.length : end.index + ticks.length;
      continue;
    }
    const d = text.slice(i, i + 2);
    if (d !== '**' && d !== '__') {
      i++;
      continue;
    }
    const [before, after] = [text[i - 1], text[i + 2]];
    const canClose = !isSpace(before) && (d === '**' || !isWord(after));
    const canOpen = !isSpace(after) && (d === '**' || !isWord(before));
    const opener = open[d]!;
    if (canClose && opener.length > 0) cuts.push(opener.pop()!, i);
    else if (canOpen) opener.push(i);
    i += 2;
  }
  const at = new Set(cuts);
  let out = '';
  for (let i = 0; i < text.length; i++) {
    if (at.has(i)) i++;
    else out += text[i];
  }
  return out;
}

/** Mermaid's text: markdown string quotes and bold dropped, entities and `<br>` read. */
export function textLines(text: string): string[] {
  const md = /^`([\s\S]*)`$/.exec(text);
  const plain = md !== null ? withoutEmphasis(md[1]!) : text;
  const lines = markupLines(plain, true);
  return lines.every((l) => l === '') ? [] : lines;
}

/** A label's lines with the blank ones at its ends dropped and those between its text kept, as breaks it was given. */
export function labelLines(text: string): string[] {
  const lines = textLines(text);
  let [first, last] = [0, lines.length];
  while (first < last && lines[first] === '') first++;
  while (last > first && lines[last - 1] === '') last--;
  return lines.slice(first, last);
}

/** `text` broken at spaces, but not at a no-break one, into lines of at most `width` characters, a longer word on a line of its own: how a
 *  kind whose renderer wraps its text reads it into rows. */
export function wrapped(text: string, width = 32): string[] {
  const out: string[] = [];
  for (const word of text.split(/[^\S\u00a0]+/).filter((w) => w !== '')) {
    const last = out.at(-1);
    if (last !== undefined && last.length + 1 + word.length <= width) out[out.length - 1] = `${last} ${word}`;
    else out.push(word);
  }
  return out;
}

/** `text` on one line, as a kind that holds no line break in some text writes it: each break and the space around it
 *  as one space. `warn` hears, naming `kind`, when there was one. */
export function oneLine(text: string, kind: string, warn: (message: string) => void): string {
  if (!/[\r\n]/.test(text)) return text;
  warn(`Mermaid ${kind} text holds one line; line breaks were written as spaces.`);
  return text.replace(/\s*[\r\n]+\s*/g, ' ');
}

/** `label` as the name of a field a kind reads only some characters in: each run of those `other` matches written as one
 *  `_`. `warn` hears, naming `kind`, when that changed it. */
export function fieldName(label: string, other: RegExp, kind: string, warn: (message: string) => void): string {
  const name = label.replace(other, '_') || '_';
  if (name !== label) warn(`Mermaid ${kind} field names are one word; other characters in them were written as underscores.`);
  return name;
}

/** Text a kind that splits its lines on `:` and ends its text at `#` or `;` writes, as a gantt and a timeline do: on one
 *  line, with each of those, a no-break space, and the whitespace at the ends of text that is not blank spelled `#n;`.
 *  {@link numberedText} trims before it reads those back, so the spelled whitespace survives, and blank text stays blank. */
export function spelledLine(text: string, kind: string, warn: (message: string) => void): string {
  const line = oneLine(text, kind, warn).replace(/[#:;\u00a0]/g, (c) => `#${c.codePointAt(0)};`);
  if (line.trim() === '') return line;
  return line.replace(/^\s+|\s+$/g, (run) => Array.from(run, (c) => `#${c.codePointAt(0)};`).join(''));
}

/** Text {@link spelledLine} wrote, trimmed, its numbered references `#n;` read back as their characters. */
export const numberedText = (s: string): string =>
  s.trim().replace(/#(\d+);/g, (whole, n: string) => (Number(n) <= 0x10ffff ? String.fromCodePoint(Number(n)) : whole));

/** `text` as it opens a line, its first character spelled `#n;` where the line would otherwise read as a comment,
 *  accessibility text, or a statement opening with one of `words`. `after` is what the line holds past `text`. */
export function lineOpening(text: string, words: readonly string[], after = ''): string {
  const statement = words.some((w) => text === w || (text.startsWith(w) && /\s/.test(text[w.length]!)));
  return statement || /^%%|^acc(?:Title|Descr)\s*[:{]/.test(`${text}${after}`) ? `#${text.codePointAt(0)};${text.slice(String.fromCodePoint(text.codePointAt(0)!).length)}` : text;
}

/** `text` without the double quotes around it, if it has them. */
export const unquote = (text: string): string => (/^".*"$/s.test(text) ? text.slice(1, -1) : text);

/** An `&` that opens an entity reference the reader decodes, counting one the `&`s after it open once spelled. */
const OPENS_ENTITY = new RegExp(`&(?=&*(?:${ENTITY_NAME});)`, 'gi');

const RESERVED = new Set(['end', 'subgraph', 'graph', 'flowchart', 'style', 'classDef', 'class', 'click', 'linkStyle', 'direction', 'default', 'call', 'href']);
const ASCII = { id: /^[A-Za-z_]\w*$/, other: /\W+/g };
const UNICODE = { id: /^[\p{L}_][\p{L}\p{N}_]*$/u, other: /[^\p{L}\p{N}_]+/gu };

/** An id Mermaid reads for each of `ids`: itself where it can be, else a cleaned spelling no other id takes. `unicode`
 *  says the kind reads letters and digits of any script in an id, as a flowchart does; else only ASCII ones. `keywords`
 *  are the words a kind reads as keywords, a flowchart's unless given, and `reserved` names more; `id`, where a kind
 *  reads more than those, matches every id it reads. `anyCase: false` says the kind reads its keywords in their own case
 *  only, as a flowchart does, so `End` is no keyword there. `renamed` hears each id given another spelling, and that
 *  spelling, so a writer can warn of it. */
export function mermaidIds(
  ids: readonly string[],
  { unicode = false, keywords = RESERVED, reserved = [] as readonly string[], id: own, anyCase = true, renamed }:
    {
      unicode?: boolean; keywords?: Iterable<string>; reserved?: readonly string[]; id?: RegExp; anyCase?: boolean;
      renamed?: (id: string, to: string) => void;
    } = {},
): Map<string, string> {
  const chars = unicode ? UNICODE : ASCII;
  const fold = (w: string) => (anyCase ? w.toLowerCase() : w);
  const words = new Set([...keywords, ...reserved].map(fold));
  const valid = (id: string) => (own ?? chars.id).test(id) && !words.has(fold(id));
  const out = new Map<string, string>();
  const asIs = new Set(ids.filter(valid));
  const taken = new Set(asIs);
  for (const id of ids) {
    if (asIs.has(id)) { out.set(id, id); continue; }
    let base = id.replace(chars.other, '_').replace(/^_+(?=[\p{L}\p{N}_])|(?<=[\p{L}\p{N}_])_+$/gu, '') || 'n';
    if (/^\d/.test(base)) base = `n${base}`;
    if (!valid(base)) base = `${base}_`;
    const pick = freshId(base, { has: (c) => taken.has(c) || words.has(fold(c)) }, { from: 2, sep: '_', bare: true });
    taken.add(pick);
    out.set(id, pick);
    renamed?.(id, pick);
  }
  return out;
}

/** `text` with its line ends spelled `#10;` and `#13;`, for a string a kind reads Mermaid's entities in, and an `&`
 *  spelled `#38;` where it would open an entity, one of those among them. */
export const spelledBreaks = (text: string): string => text
  .replace(/[\r\n]/g, (c) => `#${c.codePointAt(0)};`)
  .replace(OPENS_ENTITY, '#38;');

/** Text with the characters Mermaid reads as syntax spelled as entities, line ends within a line among them, and a no-break
 *  space, which a reader trims off the ends of a label where it stands as itself, lines
 *  joined by `<br>`: an `&` only where
 *  it opens an entity, counting one the `&` after it opens once spelled, and a backtick only where the text opens and
 *  closes with one, as a markdown string does. `also` matches more characters for a kind to spell as entities. */
export function mermaidEscaped(lines: readonly string[], { also }: { also?: RegExp } = {}): string {
  const text = lines.map((l) => l
    .replace(/#/g, '#35;').replace(/\u00a0/g, '#160;').replace(also ?? /(?!)/g, (c) => `#${c.codePointAt(0)};`)
    .replace(/[\r\n]/g, (c) => `#${c.codePointAt(0)};`)
    .replace(OPENS_ENTITY, '#38;')
    .replace(/"/g, '#quot;').replace(/</g, '#lt;').replace(/>/g, '#gt;')).join('<br>');
  return /^`[\s\S]*`$/.test(text) ? `#96;${text.slice(1)}` : text;
}

/** One line of text as a Mermaid string: {@link mermaidEscaped}, in double quotes. */
export const mermaidQuoted = (text: string): string => `"${mermaidEscaped([text])}"`;

/** Text as Mermaid quotes it: {@link mermaidEscaped}, in double quotes, never empty. */
export function mermaidText(lines: readonly string[]): string {
  const text = mermaidEscaped(lines);
  return `"${text === '' ? ' ' : text}"`;
}
