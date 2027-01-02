/** A YAML scalar as Mermaid's front matter and `@{ … }` metadata write one: one reader, so that where a value ends and
 *  what it holds are decided in one place. */
import { getOwn } from '@weasel-js/registry';

/** A scalar read from text: its value, where it ends, whether it was quoted, and, for a quoted one, whether it closed. */
export interface Scalar {
  value: string;
  /** Just past its closing quote, or where a plain one stopped: at a stop character, a comment, or the end. */
  end: number;
  quoted: boolean;
  closed: boolean;
}

/** The characters a YAML double-quoted scalar reads after a backslash. */
const ESCAPES: Readonly<Record<string, string>> = {
  '0': '\0', a: '\x07', b: '\b', t: '\t', '\t': '\t', n: '\n', v: '\v', f: '\f', r: '\r', e: '\x1b', ' ': ' ',
  '"': '"', '/': '/', '\\': '\\', N: '\u0085', _: '\u00a0', L: '\u2028', P: '\u2029',
};
const HEX_DIGITS: Readonly<Record<string, number>> = { x: 2, u: 4, U: 8 };

function doubleQuoted(text: string, from: number): Scalar {
  let value = '';
  for (let i = from + 1; i < text.length; i++) {
    const c = text[i]!;
    if (c === '"') return { value, end: i + 1, quoted: true, closed: true };
    if (c !== '\\' || i + 1 >= text.length) {
      value += c;
      continue;
    }
    const e = text[++i]!;
    const digits = getOwn(HEX_DIGITS, e);
    const hex = digits === undefined ? undefined : text.slice(i + 1, i + 1 + digits);
    if (hex !== undefined && /^[\da-f]+$/i.test(hex) && hex.length === digits && Number.parseInt(hex, 16) <= 0x10ffff) {
      value += String.fromCodePoint(Number.parseInt(hex, 16));
      i += digits!;
    } else value += getOwn(ESCAPES, e) ?? `\\${e}`; // YAML refuses any other escape; its text is kept
  }
  return { value, end: text.length, quoted: true, closed: false };
}

function singleQuoted(text: string, from: number): Scalar {
  let value = '';
  for (let i = from + 1; i < text.length; i++) {
    if (text[i] !== "'") value += text[i];
    else if (text[i + 1] === "'") value += text[i++];
    else return { value, end: i + 1, quoted: true, closed: true };
  }
  return { value, end: text.length, quoted: true, closed: false };
}

/** The scalar starting at `from` (after any spaces or tabs): double-quoted with backslash escapes, single-quoted with
 *  `''` as one quote, or plain, running to one of `stops`, a line end, or a `#` after whitespace, which starts a
 *  comment, its trailing whitespace trimmed. A quote opens a quoted value only at its start, so an apostrophe inside a
 *  plain one is text, and so is a `#` with no space before it, as in `C#`. */
export function scalarAt(text: string, from: number, stops = ''): Scalar {
  let i = from;
  while (text[i] === ' ' || text[i] === '\t') i++;
  if (text[i] === '"') return doubleQuoted(text, i);
  if (text[i] === "'") return singleQuoted(text, i);
  const start = i;
  for (; i < text.length; i++) {
    const c = text[i]!;
    if (c === '\n' || stops.includes(c)) break;
    if (c === '#' && (i === start || /\s/.test(text[i - 1]!))) break;
  }
  return { value: text.slice(start, i).trimEnd(), end: i, quoted: false, closed: true };
}

/** Whether `text` from `at` holds nothing but whitespace and a comment, which a `#` after whitespace starts. */
export const onlyComment = (text: string, at: number): boolean => /^(?:\s*|\s+#.*)$/s.test(text.slice(at));

/** A front matter value as YAML reads it, `raw` being the text after its key's colon: a quoted one decoded, a plain one
 *  as written, a comment after either dropped. A quoted value followed by text other than a comment is not one YAML
 *  reads, so it is kept whole, as written, rather than losing that text. */
export function yamlValue(raw: string): string {
  const s = scalarAt(raw, 0);
  return !s.quoted || (s.closed && onlyComment(raw, s.end)) ? s.value : raw.trim();
}
