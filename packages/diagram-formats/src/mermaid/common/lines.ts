/**
 * A line-oriented Mermaid diagram as its statements: one per line, each with
 * its line number and indent, front matter, `%%` comments, `%%{…}%%`
 * directives, and `accTitle`/`accDescr` read off first. Every kind but the
 * flowchart, whose statements run several to a line, reads its text this way.
 */
import type { Warnings } from '@weasel-js/registry';
import { lineError } from '../../lineError';
import { frontMatter, sourceText } from './header';

/** One statement, trimmed. */
export interface Statement {
  text: string;
  line: number;
  /** Its leading whitespace's width, a tab counting as four. */
  indent: number;
}

/** A diagram's statements, and what came before and around them. */
export interface MermaidSource {
  /** The header line: the diagram's kind, and anything after it. */
  header: Statement;
  body: Statement[];
  title?: string;
  /** The front matter's lines other than its title. */
  frontConfig?: string;
  accTitle?: string;
  accDescr?: string;
  /** How many `%%{…}%%` directives there were. */
  directives: number;
  /** Each directive's text between `%%{` and `}%%`. */
  directiveTexts: string[];
}

const widthOf = (lead: string): number => [...lead].reduce((n, c) => n + (c === '\t' ? 4 : 1), 0);

/** A kind's claim on the raw lines from index `k` (`line` is its line number) as one statement of its own grammar, tried
 *  before {@link statementsOf} reads a line as accessibility text: the statement's text, trimmed, and the index of the
 *  last raw line it takes, or `undefined` to leave the line to statementsOf. It is asked about every line past front
 *  matter that is not blank, a `%%` comment, or a directive, in order, the header's among them. */
export type LineClaim = (raw: readonly string[], k: number, line: number) => { text: string; last: number } | undefined;

/** Splits `text` into statements. `claim` lets a kind take lines as its own statements first. Throws, naming the line,
 *  on an `accDescr { … }` or a `%%{ … }%%` never closed, or a diagram with no header. */
export function statementsOf(text: string, claim?: LineClaim): MermaidSource {
  const source = sourceText(text);
  const front = frontMatter(source);
  const raw = source.slice(front.length).split('\n');
  const out: Statement[] = [];
  let directives = 0;
  const directiveTexts: string[] = [];
  let accTitle: string | undefined;
  let accDescr: string | undefined;
  for (let k = 0; k < raw.length; k++) {
    const line = front.lines + k + 1;
    const full = raw[k]!;
    const trimmed = full.trim();
    if (trimmed.startsWith('%%{')) {
      directives++;
      const from = k;
      while (!raw[k]!.includes('}%%') && k < raw.length - 1) k++;
      if (!raw[k]!.includes('}%%')) throw lineError('Mermaid', line, 'a directive opened here is never closed');
      const whole = raw.slice(from, k + 1).join('\n');
      directiveTexts.push(whole.slice(whole.indexOf('%%{') + 3, whole.indexOf('}%%')));
      continue;
    }
    if (trimmed === '' || trimmed.startsWith('%%')) continue;
    const claimed = claim?.(raw, k, line);
    if (claimed !== undefined) {
      out.push({ text: claimed.text, line, indent: widthOf(/^\s*/.exec(full)![0]) });
      k = claimed.last;
      continue;
    }
    const acc = /^acc(Title|Descr)\s*(?::\s*(.*)|\{\s*(.*))$/s.exec(trimmed);
    if (acc !== null && acc[1] === 'Title' && acc[3] !== undefined) throw lineError('Mermaid', line, 'accTitle takes one line after a colon; only accDescr opens a block');
    if (acc !== null && acc[3] === undefined) {
      if (acc[1] === 'Title') accTitle = acc[2]!.trim();
      else accDescr = acc[2]!.trim();
      continue;
    }
    if (acc !== null && acc[3]!.includes('}')) {
      accDescr = acc[3]!.slice(0, acc[3]!.indexOf('}')).trim();
      continue;
    }
    if (acc !== null) {
      const lines = [acc[3]!];
      for (k++; k < raw.length && !raw[k]!.includes('}'); k++) lines.push(raw[k]!.trim());
      if (k >= raw.length) throw lineError('Mermaid', line, 'an accDescr block is never closed');
      lines.push(raw[k]!.slice(0, raw[k]!.indexOf('}')).trim());
      accDescr = lines.filter((l) => l !== '').join('\n');
      continue;
    }
    out.push({ text: trimmed, line, indent: widthOf(/^\s*/.exec(full)![0]) });
  }
  const [header, ...body] = out;
  if (header === undefined) throw lineError('Mermaid', front.lines + 1, 'the diagram has no header');
  return {
    header, body, directives, directiveTexts,
    ...(front.title !== undefined ? { title: front.title } : {}),
    ...(front.config !== undefined ? { frontConfig: front.config } : {}),
    ...(accTitle !== undefined ? { accTitle } : {}),
    ...(accDescr !== undefined ? { accDescr } : {}),
  };
}

/** Words Mermaid reads a line opening with as an accessibility statement, so no written id may be one. */
export const ACC_WORDS: readonly string[] = ['accTitle', 'accDescr'];

/** Whether `text`, written as a line of its own, reads back as a statement rather than as a blank line, a comment, a
 *  directive, or an accessible title or description, which {@link statementsOf} reads off first. */
export function readsAsStatement(text: string): boolean {
  const t = text.trim();
  return t !== '' && !t.startsWith('%%') && !/^acc(?:Title|Descr)\s*[:{]/.test(t);
}

/** The page name `src` gives: the first that is not empty of `own` (a title statement's text), its front matter title,
 *  and its accessible title. Warns of what a page does not hold, a front matter title `own` replaces among it. */
export function readPageName(
  src: Pick<MermaidSource, 'title' | 'frontConfig' | 'accTitle' | 'accDescr' | 'directives'>,
  warnings: Warnings,
  own?: string,
): string | undefined {
  if (src.frontConfig !== undefined) warnings.add('Mermaid front matter other than the title was dropped.');
  if (src.directives > 0) warnings.add('Mermaid configuration directives were dropped.');
  if (src.accDescr !== undefined) warnings.add('Mermaid accessible descriptions were dropped.');
  const title = [own, src.title].find((t) => t !== undefined && t !== '');
  if (own !== undefined && own !== '' && src.title !== undefined && src.title !== '' && own !== src.title) {
    warnings.add('The front matter title was dropped; the title statement names the chart.');
  }
  if (title !== undefined && src.accTitle !== undefined) warnings.add('Mermaid accessible titles were dropped; the page is named by the title.');
  return title ?? src.accTitle;
}

/** A chart's own title: `own` (a title statement's text), else the front matter's title, whichever first is not empty.
 *  An empty one titles nothing, so it never stands over the page name {@link readPageName} gives. */
export function chartTitle(src: Pick<MermaidSource, 'title'>, own?: string): string | undefined {
  return [own, src.title].find((t) => t !== undefined && t !== '');
}

/** The front matter naming a page, as lines to start a diagram with. */
export const titleLines = (name: string | undefined): string[] => (name === undefined ? [] : ['---', `title: ${JSON.stringify(name)}`, '---']);

/** The directions a Mermaid `direction` statement names. */
export type MermaidDirection = 'TB' | 'TD' | 'BT' | 'LR' | 'RL';
