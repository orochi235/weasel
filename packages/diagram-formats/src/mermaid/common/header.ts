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

/** The first statement's line, its first word, and its line number, read before lexing so another diagram kind's syntax is never lexed. */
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
    return { word: /^[^\s;]*/.exec(l)![0], text: l, line: k + 1 };
  }
  return null;
}

/** Every Mermaid diagram kind's header word but a flowchart's, whose `graph` a DOT file starts with too, so a file of a
 *  kind not read is still recognized and named. */
export const MERMAID_KINDS = /^(sequenceDiagram|classDiagram(-v2)?|stateDiagram(-v2)?|erDiagram|journey|gantt|pie|quadrantChart|requirementDiagram|gitGraph|C4\w*|mindmap|timeline|zenuml|sankey(-beta)?|xychart(-beta)?|block(-beta)?|packet(-beta)?|kanban|architecture(-beta)?|radar(-beta)?|treemap(-beta)?)$/;
