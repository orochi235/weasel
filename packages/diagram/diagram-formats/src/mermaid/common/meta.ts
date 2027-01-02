/** Mermaid's `@{ … }` metadata, which flowchart nodes and kanban cards share. */
import { lineError } from '../../lineError';
import { scalarAt } from './scalar';

/** A key at `from` and the place just past its colon: a plain word, or quoted as YAML quotes a key, as in the JSON-style
 *  `"type": "database"` a sequence participant's metadata is written in. `null` where there is none. */
function keyAt(text: string, from: number): { key: string; next: number } | null {
  let i = from;
  while (/\s/.test(text[i] ?? '')) i++;
  let key: string;
  if (text[i] === '"' || text[i] === "'") {
    const s = scalarAt(text, i);
    if (!s.closed) return null;
    key = s.value;
    i = s.end;
  } else {
    key = /^[\w-]*/.exec(text.slice(i))![0];
    if (key === '') return null;
    i += key.length;
  }
  while (text[i] === ' ' || text[i] === '\t') i++;
  return text[i] === ':' ? { key, next: i + 1 } : null;
}

/** `ticket: MC-1, assigned: 'knsv'` as its pairs, values unquoted. A key or a value may be quoted, and a quoted value may
 *  hold commas and braces. Throws, naming `line` and calling the text `what`, on text that is not pairs. */
export function metaOf(meta: string, line: number, what = 'node metadata'): [string, string][] {
  const out: [string, string][] = [];
  const text = meta.trim();
  for (let i = 0; i < text.length;) {
    const k = keyAt(text, i);
    const v = k === null ? undefined : scalarAt(text, k.next, ',');
    let end = v?.end ?? i;
    while (text[end] === ' ' || text[end] === '\t') end++;
    // A comment runs to its line's end.
    if (v !== undefined && text[end] === '#') end = text.indexOf('\n', end) < 0 ? text.length : text.indexOf('\n', end);
    if (k === null || !v!.closed || (end < text.length && text[end] !== ',' && text[end] !== '\n')) {
      throw lineError('Mermaid', line, `cannot read "${text.slice(i).trim()}" as ${what}`);
    }
    out.push([k.key, v!.value]);
    i = end + 1;
    while (i < text.length && /\s/.test(text[i]!)) i++;
  }
  return out;
}

/** Where the `}` closing metadata that opens at `from` stands, past any quoted `}`; -1 for none. A quote opens a
 *  quoted value only where it starts the value, as in YAML, so an apostrophe inside a plain one is text; a quoted value
 *  ends where {@link scalarAt} says, so an escaped quote or a doubled `''` does not end it. */
export function metaEnd(text: string, from: number): number {
  let last = ',';
  for (let i = from; i < text.length; i++) {
    const c = text[i]!;
    if ((c === '"' || c === "'") && (last === ':' || last === ',')) {
      const s = scalarAt(text, i);
      if (!s.closed) return -1;
      i = s.end - 1;
      last = c;
    } else if (c === '}') return i;
    else if (!/\s/.test(c)) last = c;
  }
  return -1;
}
