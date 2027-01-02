// The text of a settings file, changed a key at a time: what is not changed
// stays as the person typed it, layout and all.

import { sameStored } from '@weasel-js/storage';

/** One key and its value, as they stand in the text. */
interface TextEntry {
  key: string;
  value: unknown;
  after: string;
  /** The white space before the key. */
  lead: string;
  /** From the key's opening quote to the end of the value. */
  text: string;
}

/** The text of a file holding one JSON object, taken apart. */
export interface FileText {
  ordered: readonly TextEntry[];
  /** The last entry of each key, in file order. */
  entries: ReadonlyMap<string, TextEntry>;
  /** What comes before the object, such as a byte-order mark. */
  head: string;
  /** The white space before its closing brace. */
  tail: string;
}

/** The text of a file not made yet. */
export const NEW_TEXT: FileText = { ordered: [], entries: new Map(), head: '', tail: '\n' };

const STRING = String.raw`"[^"\\]*(?:\\.[^"\\]*)*"`;
const TOKEN = new RegExp(String.raw`${STRING}|[{}[\]:,]|[^\s{}[\]:,"]+`, 'g');
const KEY = new RegExp(String.raw`^${STRING}(\s*:\s*)`);

/** Takes `text` apart. Throws where it is not one JSON object. */
export function parseFileText(text: string): FileText {
  const head = /^\uFEFF?\s*/.exec(text)![0];
  const values: unknown = JSON.parse(text.slice(head.length));
  if (values === null || typeof values !== 'object' || Array.isArray(values)) throw new SyntaxError('it holds no JSON object');
  const held = new Map(Object.entries(values));

  const entries = new Map<string, TextEntry>();
  const ordered: TextEntry[] = [];
  let depth = 0;
  /** Where the last comma, or the opening brace, ended; where the entry being read starts, -1 before it does; and the end of its last token. */
  let [after, start, end] = [0, -1, 0];
  for (const { 0: token, index } of text.slice(head.length).matchAll(TOKEN)) {
    const at = head.length + index;
    if (token === '{' || token === '[') depth++;
    else if (token === '}' || token === ']') depth--;
    const isOpening = depth === 1 && at === head.length;
    if (!isOpening && depth > 0 && !(depth === 1 && token === ',')) {
      if (start < 0) start = at;
      end = at + token.length;
      continue;
    }
    if (start >= 0) {
      const entry = text.slice(start, end);
      const key = JSON.parse(entry.slice(0, KEY.exec(entry)![0].lastIndexOf('"') + 1)) as string;
      // Of two alike the last counts, as `JSON.parse` has it.
      entries.delete(key);
      const part = { key, value: held.get(key), lead: text.slice(after, start), text: entry, after: depth === 0 ? '' : text.slice(end, at) };
      entries.set(key, part);
      ordered.push(part);
      start = -1;
    }
    if (depth === 0) return { ordered, entries, head, tail: text.slice(end > after ? end : after, at) };
    after = at + 1;
  }
  throw new SyntaxError('it ends too soon');
}

/** `file`'s text with `changes` made to it, `undefined` taking a key out, and a new key put last; `undefined` where they
 *  change nothing. It is laid out as the file is, and ends in a new line. */
export function withEntries(file: FileText, changes: ReadonlyMap<string, unknown>): string | undefined {
  const entries = new Map(file.entries);
  const last = file.ordered.at(-1);
  const newLine = /\r?\n/.exec(last?.lead ?? '')?.[0] ?? '\n';
  const isOneLine = last !== undefined && !last.lead.includes('\n');
  const indent = last ? /[^\n]*$/.exec(last.lead)![0] : '  ';
  const colon = last && isOneLine ? KEY.exec(last.text)![1]! : ': ';
  const printed = (value: unknown): string =>
    (isOneLine ? JSON.stringify(value) : JSON.stringify(value, null, indent).replaceAll('\n', newLine + indent));

  let isChanged = false;
  for (const [key, value] of changes) {
    const was = entries.get(key);
    if (sameStored(was?.value, value)) continue;
    isChanged = true;
    if (value === undefined) entries.delete(key);
    else entries.set(key, { key, value, after: was?.after ?? '', lead: was?.lead ?? (isOneLine ? indent : newLine + indent), text: `${JSON.stringify(key)}${colon}${printed(value)}` });
  }
  if (!isChanged) return undefined;
  const kept = file.ordered.flatMap((entry) => {
    const winner = entries.get(entry.key);
    if (!winner) return [];
    return file.entries.get(entry.key) === entry ? [winner] : [entry];
  });
  for (const [key, entry] of entries) if (!file.entries.has(key)) kept.push(entry);
  const body = kept.map(({ lead, text, after }) => lead + text + after).join(',');
  return `${file.head}{${body}${last || entries.size === 0 ? file.tail : '\n'}}${newLine}`;
}
