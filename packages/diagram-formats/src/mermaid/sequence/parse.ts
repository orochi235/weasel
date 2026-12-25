/**
 * A Mermaid `sequenceDiagram` as a list of statements, one per line, each
 * with its line number. Says nothing about whether the statements make sense
 * together; `readMermaidSequence` does.
 */
import { lineError } from '../../lineError';
import { frontTitle, sourceText } from '../common/header';
import { metaEnd, metaOf } from '../common/meta';
import { ARROWS, type Arrow } from './syntax';
import { bagOf, hasOwnKey, vocabulary, type Warnings } from '@weasel-js/registry';

/** Fragment keywords and the section keyword each continues with. */
export const FRAGMENTS = { loop: null, alt: 'else', opt: null, par: 'and', critical: 'option', break: null } as const;
export type FragmentWord = keyof typeof FRAGMENTS;

/** One statement of a sequence diagram. */
export type SeqStmt = { line: number } & (
  | { kind: 'participant'; id: string; type: string; label?: string; create: boolean }
  | { kind: 'message'; from: string; to: string; arrow: Arrow; mark: '+' | '-' | ''; text: string }
  | { kind: 'note'; place: 'left of' | 'right of' | 'over'; over: string[]; text: string }
  | { kind: 'activate' | 'deactivate' | 'destroy'; participant: string }
  | { kind: 'fragment'; word: FragmentWord; label: string }
  | { kind: 'section'; word: 'else' | 'and' | 'option'; label: string }
  | { kind: 'rect'; color: string }
  | { kind: 'box'; rest: string }
  | { kind: 'end' }
  | { kind: 'autonumber'; args: string[] }
  | { kind: 'title'; text: string }
  | { kind: 'accTitle'; text: string }
  | { kind: 'dropped'; what: string }
);

/** What {@link parseSequence} reads: the statements, and the front matter's title. */
export interface ParsedSequence {
  stmts: SeqStmt[];
  title?: string;
}

/** The fields of a participant's `@{ … }` metadata a diagram is read from. */
export const PARTICIPANT_KEYS = vocabulary({ type: 'read', alias: 'read' });

/** What follows a message's arrow: an activation mark, the recipient, and the text after a colon. */
const RECIPIENT = /^\s*([+-]?)\s*([^:]+?)\s*(?::(.*))?$/s;
const NOTE = /^note\s+(left of|right of|over)\s+([^:]+?)\s*:(.*)$/is;
const DECLARE = /^(create\s+)?(participant|actor)\s+(.+)$/is;

/** `text` as a participant id: one word, as a declaration takes it. Throws, naming `line`, on anything else. */
function idAt(text: string, line: number, shown = text): string {
  if (text === '' || /\s/.test(text)) throw lineError('Mermaid', line, `"${shown}" is not a participant id`);
  return text;
}

/** A declaration's id, its `@{ ... }` type and alias, and its `as` label, read in that order, so a ` as ` or a `}` inside a
 *  quoted metadata value is text. The `as` label wins over an alias. */
function declaration(rest: string, word: string, create: boolean, line: number, warnings: Warnings): SeqStmt {
  const id = /^\S+?(?=@\{|\s|$)/.exec(rest)![0];
  const typed = rest.startsWith('@{', id.length);
  const close = typed ? metaEnd(rest, id.length + 2) : id.length - 1;
  if (close < 0) throw lineError('Mermaid', line, `the metadata of "${id}" is never closed with }`);
  const meta = typed ? bagOf(PARTICIPANT_KEYS, metaOf(rest.slice(id.length + 2, close), line, 'participant metadata'), (v) => v, warnings, 'Mermaid participant metadata a diagram does not hold was dropped') : null;
  const tail = rest.slice(close + 1);
  const as = (meta === null ? /^\s+as\s+(.+)$/is : /^\s*as\s+(.+)$/is).exec(tail);
  if (as === null && tail.trim() !== '') idAt(rest.trim(), line);
  const type = meta?.get('type') ?? word.toLowerCase();
  const label = as?.[1]!.trim() ?? meta?.get('alias');
  return { kind: 'participant', id: idAt(id, line), type, ...(label !== undefined ? { label } : {}), create, line };
}

/** One line's statement, or `null` for a blank or a comment. */
function readStatement(text: string, line: number, warnings: Warnings): SeqStmt | null {
  const t = text.trim();
  if (t === '' || t.startsWith('%%')) {
    if (/^%%\{.*\}%%$/s.test(t)) warnings.add('Mermaid configuration directives were dropped.');
    return null;
  }
  const word = /^\S+/.exec(t)![0].toLowerCase();
  const rest = t.slice(word.length).trim();
  const declare = DECLARE.exec(t);
  if (declare) return declaration(declare[3]!, declare[2]!, declare[1] !== undefined, line, warnings);
  if (word === 'end') return { kind: 'end', line };
  if (hasOwnKey(FRAGMENTS, word)) return { kind: 'fragment', word, label: rest, line };
  if (word === 'else' || word === 'and' || word === 'option') return { kind: 'section', word, label: rest, line };
  if (word === 'rect') return { kind: 'rect', color: rest, line };
  if (word === 'box') return { kind: 'box', rest, line };
  if (word === 'activate' || word === 'deactivate' || word === 'destroy') return { kind: word, participant: idAt(rest, line), line };
  if (word === 'autonumber') return { kind: 'autonumber', args: rest === '' ? [] : rest.split(/\s+/), line };
  // Each keyword is told by the separator it takes, so a participant named for one still sends: `title->>API` is a message.
  if (/^title(?=\s|:|$)/i.test(t)) return { kind: 'title', text: t.replace(/^title\s*:?\s*/i, ''), line };
  const acc = /^accTitle\s*:\s*(.*)$/s.exec(t);
  if (acc !== null) return { kind: 'accTitle', text: acc[1]!.trim(), line };
  if (/^acc(Title|Descr)\s*[:{]/.test(t)) return { kind: 'dropped', what: 'Accessibility titles and descriptions were dropped.', line };
  if (/^(links?|properties|details)\s/i.test(t)) return { kind: 'dropped', what: 'Participant menus (links, properties, details) were dropped.', line };
  const note = NOTE.exec(t);
  if (note) {
    const over = note[2]!.split(',').map((s) => s.trim()).filter((s) => s !== '').map((s) => idAt(s, line));
    return { kind: 'note', place: note[1]!.toLowerCase() as 'over', over, text: note[3]!, line };
  }
  const msg = message(t, line);
  if (msg !== null) return msg;
  throw lineError('Mermaid', line, `"${t}" is not a sequence diagram statement`);
}

/** `t` as a message, or `null`. Its arrow is the leftmost before the colon that leaves a `<` or a `>`, which no
 *  participant id holds, in neither end, so `api-xray->>DB` is sent by `api-xray` and `A->B-xray` goes to `B-xray`. */
function message(t: string, line: number): SeqStmt | null {
  const colon = t.indexOf(':');
  const head = colon < 0 ? t.length : colon;
  for (let i = 1; i < head; i++) {
    const from = t.slice(0, i).trim();
    if (from === '' || /[<>]/.test(from)) continue;
    for (const [written, arrow] of ARROWS) {
      if (!t.startsWith(written, i)) continue;
      const rest = RECIPIENT.exec(t.slice(i + written.length));
      if (rest === null || /[<>]/.test(rest[2]!)) continue;
      return { kind: 'message', from: idAt(from, line), to: idAt(rest[2]!, line), arrow, mark: rest[1] as '+' | '-' | '', text: rest[3] ?? '', line };
    }
  }
  return null;
}

/** A line's statements: Mermaid ends one at a `;` as at a line end, but not at one closing a `#59;` or `&amp;` reference,
 *  nor at one inside `@{ … }` metadata. A comment, an `accTitle`, and an `accDescr` run to the line's end. */
function statementsOf(raw: string): string[] {
  if (/^\s*(%%|acc(Title|Descr)\s*:)/.test(raw)) return [raw];
  const parts: string[] = [];
  let from = 0;
  for (let i = 0; i < raw.length; i++) {
    if (raw.startsWith('@{', i)) {
      const close = metaEnd(raw, i + 2);
      if (close >= 0) i = close;
    } else if (raw[i] === ';' && !/(?:#|&#?)[\da-z]+$/i.test(raw.slice(from, i))) {
      parts.push(raw.slice(from, i));
      from = i + 1;
    }
  }
  parts.push(raw.slice(from));
  return parts;
}

/** The lines of `text` after its front matter, numbered from the file's first line, and the front matter's title. */
function body(text: string, warnings: Warnings): { lines: string[]; first: number; title?: string } {
  const lines = sourceText(text).split('\n');
  if (!/^---\s*$/.test(lines[0] ?? '')) return { lines, first: 1 };
  const close = lines.findIndex((l, i) => i > 0 && /^---\s*$/.test(l));
  if (close < 0) throw lineError('Mermaid', 1, 'the front matter is never closed with ---');
  const front = lines.slice(1, close);
  const raw = front.map((l) => /^title:\s*(.*)$/s.exec(l)?.[1]).find((t) => t !== undefined);
  if (front.some((l) => l.trim() !== '' && !/^title:/.test(l))) warnings.add('Mermaid front matter other than the title was dropped.');
  const title = raw === undefined ? undefined : frontTitle(raw);
  return { lines: lines.slice(close + 1), first: close + 2, ...(title !== undefined ? { title } : {}) };
}

/** Parses a Mermaid sequence diagram into statements, telling `warnings` what it drops. Throws, naming the line, on text that is
 *  not one. */
export function parseSequence(text: string, warnings: Warnings): ParsedSequence {
  const { lines, first, title } = body(text, warnings);
  const stmts: SeqStmt[] = [];
  let header = false;
  let inDescr: number | null = null;
  let inDirective: number | null = null;
  lines.forEach((raw, k) => {
    const line = first + k;
    if (inDescr !== null) {
      if (raw.includes('}')) inDescr = null;
      return;
    }
    if (inDirective !== null) {
      if (raw.includes('}%%')) inDirective = null;
      return;
    }
    if (/^\s*%%\{/.test(raw) && !raw.includes('}%%')) {
      warnings.add('Mermaid configuration directives were dropped.');
      inDirective = line;
      return;
    }
    if (/^\s*accDescr\s*\{/.test(raw)) {
      warnings.add('Accessibility titles and descriptions were dropped.');
      if (!raw.includes('}')) inDescr = line;
      return;
    }
    for (const part of statementsOf(raw)) {
      let statement = part;
      if (!header) {
        const t = part.trim();
        if (t !== '' && !t.startsWith('%%')) {
          if (!/^sequenceDiagram\b/.test(t)) throw lineError('Mermaid', line, `expected "sequenceDiagram", found "${t}"`);
          header = true;
          // What follows the keyword on its line is a statement, and junk there is named.
          statement = t.slice('sequenceDiagram'.length);
        }
      }
      const stmt = readStatement(statement, line, warnings);
      if (stmt !== null) stmts.push(stmt);
    }
  });
  if (inDirective !== null) throw lineError('Mermaid', inDirective, 'a directive opened here is never closed');
  if (inDescr !== null) throw lineError('Mermaid', inDescr, 'an accDescr block is never closed');
  if (!header) throw lineError('Mermaid', first, 'expected "sequenceDiagram", found the end of the file');
  return { stmts, ...(title !== undefined ? { title } : {}) };
}
