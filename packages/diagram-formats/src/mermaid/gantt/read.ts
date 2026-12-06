/** A Mermaid gantt as a one-page document holding a plot page. */
import type { GanttData, GanttTask } from '@weasel-js/plot';
import type { ImportResult, PlotPage } from '../../document';
import { Warnings } from '../../graphRead';
import { lineError } from '../../lineError';
import { readPageName, statementsOf } from '../common/lines';
import { parseGanttTask } from './parse';
import { numberedText } from '../common/text';

/** The page a gantt is read onto. */
export const GANTT_PAGE = { width: 1000, height: 500 } as const;

/** Statements read and dropped: what a chart does not hold. */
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
  const settings: { title?: string; dateFormat?: string; axisFormat?: string; excludes?: string[]; todayMarker?: string } = {};
  const sections: { name?: string; tasks: GanttTask[] }[] = [{ tasks: [] }];
  // A task's end reads in the file's dateFormat wherever its line stands.
  const dateFormat = src.body.reduce<string | undefined>((at, s) => {
    const { keyword, rest } = statementOf(s.text);
    return keyword === 'dateFormat' ? rest || undefined : at;
  }, undefined);
  for (const s of src.body) {
    const { keyword, rest } = statementOf(s.text);
    // A colon makes the line a task named for the word, except after `click` and `call`, whose links hold colons.
    if (DROPPED.has(keyword) && (keyword === 'click' || keyword === 'call' || !s.text.includes(':'))) {
      warnings.list('Mermaid gantt statements were dropped', keyword);
      continue;
    }
    switch (keyword) {
      case 'title': settings.title = numberedText(rest); continue;
      case 'dateFormat': settings.dateFormat = rest; continue;
      case 'axisFormat': settings.axisFormat = rest; continue;
      case 'excludes': settings.excludes = rest.split(/[\s,]+/).filter((e) => e !== ''); continue;
      case 'todayMarker': settings.todayMarker = rest; continue;
      case 'section': sections.push({ name: numberedText(rest), tasks: [] }); continue;
    }
    const task = parseGanttTask(s.text, s.line, dateFormat);
    if (task === 'vert') warnings.add('Mermaid gantt vertical markers were dropped.');
    else sections[sections.length - 1]!.tasks.push(task);
  }
  const { title, ...rest } = settings;
  const name = readPageName(src, warnings, title);
  const chartTitle = title || src.title;
  const data: GanttData = {
    kind: 'gantt',
    ...(chartTitle ? { title: chartTitle } : {}),
    ...rest,
    sections: sections.filter((sec, i) => i > 0 || sec.tasks.length > 0),
  };
  const pageName = chartTitle || name;
  const page: PlotPage = { kind: 'plot', id: 'page-1', ...(pageName ? { name: pageName } : {}), ...GANTT_PAGE, data };
  return { document: { pages: [page] }, warnings: warnings.all() };
}
