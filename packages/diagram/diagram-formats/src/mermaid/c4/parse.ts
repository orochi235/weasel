/** A Mermaid C4 diagram's grammar: macro calls, boundaries opened by `{`, and a title, each with its line. */
import { lineError } from '../../lineError';
import { statementsOf, type MermaidSource } from '../common/lines';

/** One argument of a macro call: a value in its place, or a `$name=value` one, which takes its place among the others
 *  and names the parameter it sets. A bare blank one has no value, and so gives nothing; a quoted empty one gives `''`. */
export interface C4Arg {
  name?: string;
  value?: string;
}

/** A macro call's arguments, in order. */
export type C4Args = readonly C4Arg[];

export type C4Stmt =
  | { kind: 'call'; macro: string; args: C4Args; body?: C4Stmt[]; line: number }
  | { kind: 'title'; text: string; line: number };

/** A whole C4 diagram, and the header naming which of the five it is. */
export interface C4Diagram {
  source: MermaidSource;
  header: C4Header;
  stmts: C4Stmt[];
}

/** The five C4 headers. */
export const C4_HEADERS = ['C4Context', 'C4Container', 'C4Component', 'C4Dynamic', 'C4Deployment'] as const;
export type C4Header = (typeof C4_HEADERS)[number];

/** Splits a macro's arguments on commas outside quotes, each a quoted string, a bare word, or `$name=value`. */
export function argsOf(text: string): C4Args {
  const parts: string[] = [];
  let at = '';
  let quoted = false;
  for (const c of text) {
    if (c === '"') quoted = !quoted;
    if (c === ',' && !quoted) {
      parts.push(at);
      at = '';
    } else at += c;
  }
  if (at.trim() !== '' || parts.length > 0) parts.push(at);
  const value = (v: string) => (/^".*"$/s.test(v) ? { value: v.slice(1, -1) } : v === '' ? {} : { value: v });
  return parts.map((s) => s.trim()).map((p) => {
    const named = /^\$(\w+)\s*=\s*(.*)$/s.exec(p);
    return named !== null ? { name: named[1]!, ...value(named[2]!.trim()) } : value(p);
  });
}

const CALL = /^(\w+)\s*\((.*)\)\s*(\{)?$/s;

/** How far `text` leaves a macro call's parentheses open, counting only those outside double quotes, as argsOf reads
 *  quotes. */
function openParens(text: string): number {
  let depth = 0;
  let quoted = false;
  for (const c of text) {
    if (c === '"') quoted = !quoted;
    else if (!quoted && c === '(') depth++;
    else if (!quoted && c === ')') depth--;
  }
  return depth;
}

/** The statement starting at `lines[at.i]`: one line, or a macro call wrapped over several, its lines joined by line
 *  breaks until its parenthesis closes, with the first line's number. Throws, naming that line, on a call never closed. */
function statementAt(lines: MermaidSource['body'], at: { i: number }): { text: string; line: number } {
  const { line } = lines[at.i]!;
  let { text } = lines[at.i++]!;
  if (!/^\w+\s*\(/.test(text)) return { text, line };
  while (openParens(text) > 0) {
    if (at.i >= lines.length) throw lineError('Mermaid', line, 'a macro call opened here is never closed');
    text += `\n${lines[at.i++]!.text}`;
  }
  return { text, line };
}

/** Statements up to the `}` closing a boundary opened on line `opened`, or to the end when `opened` is null. */
function block(lines: MermaidSource['body'], at: { i: number }, opened: number | null): C4Stmt[] {
  const out: C4Stmt[] = [];
  while (at.i < lines.length) {
    const { text, line } = statementAt(lines, at);
    if (text === '}') {
      if (opened === null) throw lineError('Mermaid', line, '"}" closes no boundary');
      return out;
    }
    const title = /^title\s+(.*)$/s.exec(text);
    if (title !== null) {
      out.push({ kind: 'title', text: title[1]!.trim(), line });
      continue;
    }
    const call = CALL.exec(text);
    if (call === null) throw lineError('Mermaid', line, `cannot read "${text}" as a C4 statement`);
    const args = argsOf(call[2]!);
    out.push({ kind: 'call', macro: call[1]!, args, line, ...(call[3] !== undefined ? { body: block(lines, at, line) } : {}) });
  }
  if (opened !== null) throw lineError('Mermaid', opened, 'a boundary opened here is never closed');
  return out;
}

/** Parses a Mermaid C4 diagram. Throws, naming the line, on text that is not one. */
export function parseC4(text: string): C4Diagram {
  const source = statementsOf(text);
  const header = C4_HEADERS.find((h) => h === source.header.text);
  if (header === undefined) throw lineError('Mermaid', source.header.line, `expected a C4 header, found "${source.header.text}"`);
  return { source, header, stmts: block(source.body, { i: 0 }, null) };
}
