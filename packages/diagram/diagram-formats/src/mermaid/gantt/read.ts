/** A Mermaid gantt as a one-page document holding a plot page. */
import type { GanttData, GanttTask } from '@weasel-js/plot';
import type { ImportResult, PlotPage } from '../../document';
import { bagOf, vocabulary, Warnings } from '@weasel-js/registry';
import { lineError } from '../../lineError';
import { readPageName, statementsOf, type Statement } from '../common/lines';
import { parseGanttTask } from './parse';
import { numberedText } from '../common/text';

/** The page a gantt is read onto. */
export const GANTT_PAGE = { width: 1000, height: 500 } as const;

/** The statements a gantt's settings are read from. */
export const GANTT_KEYS = vocabulary({ title: 'read', dateFormat: 'read', axisFormat: 'read', excludes: 'read', todayMarker: 'read' });

/** Statements Mermaid knows and a chart holds nothing of, told from a task, whose line can open with any word. */
const DROPPED = new Set(['click', 'call', 'inclusiveEndDates', 'topAxis', 'tickInterval', 'weekday', 'displayMode', 'weekend', 'vert', 'includes']);

/** A statement's opening word and the trimmed text after it. */
function statementOf(text: string): { keyword: string; rest: string } {
  const m = /^(\S+)(?:\s+(.*))?$/s.exec(text)!;
  return { keyword: m[1]!, rest: m[2]?.trim() ?? '' };
}

/** Reads a Mermaid `gantt`. Throws, naming the line, on text that is not one. */
export function readMermaidGantt(text: string): ImportResult {
  const src = statementsOf(text);
  const warnings = new Warnings();
  if (src.header.text !== 'gantt') throw lineError('Mermaid', src.header.line, `"${src.header.text}" is not a gantt header`);
  const pairs: [string, string][] = [];
  const rows: { s: Statement; keyword: string; rest: string }[] = [];
  for (const s of src.body) {
    const { keyword, rest } = statementOf(s.text);
    // A colon makes the line a task named for the word, except after `click` and `call`, whose links hold colons.
    const dropped = DROPPED.has(keyword) && (keyword === 'click' || keyword === 'call' || !s.text.includes(':'));
    if (dropped || GANTT_KEYS.silent.has(keyword)) pairs.push([keyword, rest]);
    else rows.push({ s, keyword, rest });
  }
  const settings = bagOf(GANTT_KEYS, pairs, (v) => v, warnings, 'Mermaid gantt statements were dropped');
  const [dateFormat, axisFormat, todayMarker] = [settings.get('dateFormat'), settings.get('axisFormat'), settings.get('todayMarker')];
  const excludes = settings.get('excludes')?.split(/[\s,]+/).filter((e) => e !== '');
  const sections: { name?: string; tasks: GanttTask[] }[] = [{ tasks: [] }];
  for (const { s, keyword, rest } of rows) {
    if (keyword === 'section') {
      sections.push({ name: numberedText(rest), tasks: [] });
      continue;
    }
    const task = parseGanttTask(s.text, s.line, dateFormat || undefined);
    if (task === 'vert') warnings.add('Mermaid gantt vertical markers were dropped.');
    else sections[sections.length - 1]!.tasks.push(task);
  }
  const title = settings.has('title') ? numberedText(settings.get('title')!) : undefined;
  const name = readPageName(src, warnings, title);
  const chartTitle = title || src.title;
  const data: GanttData = {
    kind: 'gantt',
    ...(chartTitle ? { title: chartTitle } : {}),
    ...(dateFormat !== undefined ? { dateFormat } : {}), ...(axisFormat !== undefined ? { axisFormat } : {}), ...(excludes !== undefined ? { excludes } : {}),
    ...(todayMarker !== undefined ? { todayMarker } : {}),
    sections: sections.filter((sec, i) => i > 0 || sec.tasks.length > 0),
  };
  const pageName = chartTitle || name;
  const page: PlotPage = { kind: 'plot', id: 'page-1', ...(pageName ? { name: pageName } : {}), ...GANTT_PAGE, data };
  return { document: { pages: [page] }, warnings: warnings.all() };
}
