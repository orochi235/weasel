/** Graphviz DOT's tokens: identifiers in their four spellings, punctuation, and edge operators. */
import { lineError } from '../lineError';

/** One token. An `id` is a name, a numeral, a quoted string, or an HTML string. */
export interface DotToken {
  kind: 'id' | 'punct' | 'edgeop';
  value: string;
  line: number;
  quoted?: boolean;
  html?: boolean;
}

const NAME = /[A-Za-z_\u0080-￿][\w\u0080-￿]*/y;
const NUMERAL = /-?(?:\.\d+|\d+(?:\.\d*)?)/y;
const PUNCT = '{}[];,=:';

const fail = (line: number, message: string) => lineError('DOT', line, message);

/** Splits DOT source into tokens, skipping comments. Throws, naming the line, on text it cannot read. */
export const lexDot = (text: string): DotToken[] => [...dotTokens(text)];

/** {@link lexDot}'s tokens one at a time, reading only as far as the caller takes them. */
export function* dotTokens(text: string): Generator<DotToken, void, undefined> {
  let i = 0;
  let line = 1;
  let lineStart = true;
  const advance = (to: number) => {
    for (let k = i; k < to; k++) if (text[k] === '\n') line++;
    i = to;
  };
  const end = (marker: string, from: number) => {
    const at = text.indexOf(marker, from);
    return at < 0 ? text.length : at;
  };
  while (i < text.length) {
    const c = text[i]!;
    if (c === '\n') { line++; i++; lineStart = true; continue; }
    if (/\s/.test(c)) { i++; continue; }
    if (c === '#' && lineStart) { advance(end('\n', i)); continue; }
    lineStart = false;
    if (text.startsWith('//', i)) { advance(end('\n', i)); continue; }
    if (text.startsWith('/*', i)) {
      const close = text.indexOf('*/', i + 2);
      if (close < 0) throw fail(line, 'a block comment is never closed');
      advance(close + 2);
      continue;
    }
    if (text.startsWith('->', i) || text.startsWith('--', i)) {
      yield { kind: 'edgeop', value: text.slice(i, i + 2), line };
      i += 2;
      continue;
    }
    if (PUNCT.includes(c)) { yield { kind: 'punct', value: c, line }; i++; continue; }
    if (c === '"') { yield quoted(); continue; }
    if (c === '<') { yield html(); continue; }
    const word = match(NUMERAL) ?? match(NAME);
    if (word === null) throw fail(line, `cannot read "${c}"`);
    yield { kind: 'id', value: word, line };
  }

  function match(re: RegExp): string | null {
    re.lastIndex = i;
    const m = re.exec(text);
    if (m === null) return null;
    i += m[0].length;
    return m[0];
  }

  function quotedPart(): string {
    const start = line;
    let out = '';
    i++;
    while (i < text.length && text[i] !== '"') {
      if (text[i] === '\\' && text[i + 1] === '"') { out += '"'; i += 2; continue; }
      const join = text[i] !== '\\' ? 0 : text.startsWith('\n', i + 1) ? 2 : text.startsWith('\r\n', i + 1) ? 3 : 0;
      if (join > 0) { line++; i += join; continue; }
      if (text[i] === '\\' && i + 1 < text.length) { out += text.slice(i, i + 2); i += 2; continue; }
      if (text[i] === '\n') line++;
      out += text[i];
      i++;
    }
    if (i >= text.length) throw fail(start, 'a quoted string is never closed');
    i++;
    return out;
  }

  function quoted(): DotToken {
    const start = line;
    let value = quotedPart();
    for (;;) {
      const rest = /\s*\+\s*"/y;
      rest.lastIndex = i;
      const m = rest.exec(text);
      if (m === null) break;
      advance(i + m[0].length - 1);
      value += quotedPart();
    }
    return { kind: 'id', value, line: start, quoted: true };
  }

  function html(): DotToken {
    const start = line;
    let depth = 0;
    let k = i;
    for (; k < text.length; k++) {
      if (text[k] === '<') depth++;
      else if (text[k] === '>' && --depth === 0) break;
    }
    if (k >= text.length) throw fail(start, 'an HTML string is never closed');
    const value = text.slice(i + 1, k);
    advance(k + 1);
    return { kind: 'id', value, line: start, html: true };
  }
}
