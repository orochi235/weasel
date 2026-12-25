/** What every Mermaid diagram starts with: front matter, then a header naming its kind. */
import { yamlValue } from './scalar';

/** A Mermaid file's text as every reader reads it: one leading byte order mark dropped, line ends as `\n`. */
export const sourceText = (text: string): string => text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');

/** A `---` block before the diagram: its `title`, the rest of its lines, and how many characters and lines it takes. */
export interface FrontMatter {
  title?: string;
  /** Its lines other than the title, such as a `config:` block, when there are any. */
  config?: string;
  length: number;
  lines: number;
}

/** A front matter `title:` value as YAML reads it ({@link yamlValue}): quoted ones decoded, comments dropped. */
export const frontTitle = (raw: string): string => yamlValue(raw);

/** The front matter at the start of `text`, `length` 0 when there is none. Newlines are `\n`. */
export function frontMatter(text: string): FrontMatter {
  const front = /^---[ \t]*\n(?:([\s\S]*?)\n)?---[ \t]*(?:\n|$)/.exec(text);
  if (front === null) return { length: 0, lines: 0 };
  const body = front[1] ?? '';
  const t = /^title:[ \t]*([^\n]*)$/m.exec(body)?.[1];
  const title = t === undefined ? undefined : frontTitle(t);
  const config = body.split('\n').filter((l) => l.trim() !== '' && !/^title:/.test(l)).join('\n');
  return {
    ...(title !== undefined ? { title } : {}),
    ...(config !== '' ? { config } : {}),
    length: front[0].length,
    lines: front[0].split('\n').length - (front[0].endsWith('\n') ? 1 : 0),
  };
}

/** An accessibility statement read from raw line `k` on: an `accTitle:` or `accDescr:` line, or an `accDescr { … }`
 *  block, which may run over several lines, with its text and the index of its last line. `{ error }` for an
 *  `accTitle {` block, which Mermaid does not have, and for a block never closed; `undefined` for any other line. */
export type AccStatement = { of: 'Title' | 'Descr'; text: string; last: number } | { error: 'title block' | 'unclosed' };

/** The accessibility statement at raw line `k`, as {@link AccStatement} says. Mermaid reads one off wherever it stands,
 *  before a diagram's header as well as after it. */
export function accStatement(raw: readonly string[], k: number): AccStatement | undefined {
  const acc = /^acc(Title|Descr)\s*(?::\s*(.*)|\{\s*(.*))$/s.exec(raw[k]!.trim());
  if (acc === null) return undefined;
  const of = acc[1] as 'Title' | 'Descr';
  const block = acc[3];
  if (block === undefined) return { of, text: acc[2]!.trim(), last: k };
  if (of === 'Title') return { error: 'title block' };
  if (block.includes('}')) return { of, text: block.slice(0, block.indexOf('}')).trim(), last: k };
  const lines = [block];
  let j = k + 1;
  for (; j < raw.length && !raw[j]!.includes('}'); j++) lines.push(raw[j]!.trim());
  if (j >= raw.length) return { error: 'unclosed' };
  lines.push(raw[j]!.slice(0, raw[j]!.indexOf('}')).trim());
  return { of, text: lines.filter((l) => l !== '').join('\n'), last: j };
}

/** The first statement's line, its first word, and its line number, read before lexing so another diagram kind's syntax
 *  is never lexed. Blank lines, comments, directives and accessibility statements before it are passed over, as every
 *  reader passes them; `null` where there is no statement, or one of those never closes. */
export function headerWord(text: string): { word: string; text: string; line: number } | null {
  const source = sourceText(text);
  const lines = source.split('\n');
  let k = frontMatter(source).lines;
  let directive = false;
  for (; k < lines.length; k++) {
    const l = lines[k]!.trim();
    if (directive || l.startsWith('%%{')) {
      directive = !l.includes('}%%');
      continue;
    }
    if (l === '' || l.startsWith('%%')) continue;
    const acc = accStatement(lines, k);
    if (acc !== undefined) {
      if ('error' in acc) return null;
      k = acc.last;
      continue;
    }
    return { word: /^[^\s;]*/.exec(l)![0], text: l, line: k + 1 };
  }
  return null;
}

/** Every Mermaid diagram kind's header word but a flowchart's, whose `graph` a DOT file starts with too, so a file of a
 *  kind not read is still recognized and named. */
export const MERMAID_KINDS = /^(sequenceDiagram|classDiagram(-v2)?|stateDiagram(-v2)?|erDiagram|journey|gantt|pie|quadrantChart|requirementDiagram|gitGraph|C4\w*|mindmap|timeline|zenuml|sankey(-beta)?|xychart(-beta)?|block(-beta)?|packet(-beta)?|kanban|architecture(-beta)?|radar(-beta)?|treemap(-beta)?)$/;
