/** What the Mermaid chart writers do with every field of a chart, and how each of them starts. `plotCoverage.test.ts` holds them to it. */
import type { PlotData, PlotKind } from '@weasel-js/plot';
import { lossesOf, Warnings, type Coverage } from '@weasel-js/registry';
import type { PlotPage } from '../document';
import type { PlotCoverage } from '../plotCoverage';

const SIZE = { inert: 'whatever draws the text picks how large' };

/** Nearly every field is written: what Mermaid holds only some values of, the writers warn of one by one. */
export const MERMAID_PLOTS: PlotCoverage = {
  page: {
    id: { inert: 'a file of one page names it by its name' },
    name: {
      lost: 'Mermaid names a chart by its title; a page name the title does not match was dropped.',
      unless: (v, page) => v === '' || v === page.data.title,
    },
    width: SIZE, height: SIZE, data: 'kept',
  },
  data: {
    xychart: { title: 'kept', orientation: 'kept', x: 'kept', y: 'kept', series: 'kept' },
    gantt: { title: 'kept', dateFormat: 'kept', axisFormat: 'kept', excludes: 'kept', todayMarker: 'kept', sections: 'kept' },
    timeline: { title: 'kept', sections: 'kept' },
    pie: { title: 'kept', showData: 'kept', slices: 'kept' },
    quadrant: { title: 'kept', x: 'kept', y: 'kept', quadrants: 'kept', points: 'kept', classes: 'kept', classOrder: 'kept' },
    journey: { title: 'kept', sections: 'kept' },
    gitgraph: { title: 'kept', orientation: 'kept', mainBranch: 'kept', commands: 'kept' },
    sankey: { title: 'kept', links: 'kept' },
    packet: { title: 'kept', bitsPerRow: 'kept', fields: 'kept' },
    radar: { title: 'kept', axes: 'kept', curves: 'kept', min: 'kept', max: 'kept', graticule: 'kept', ticks: 'kept', showLegend: 'kept' },
  },
  xAxis: { band: { title: 'kept', categories: 'kept' }, range: { title: 'kept', min: 'kept', max: 'kept' } },
  ganttStart: { date: { date: 'kept' }, after: { ids: 'kept' }, previous: {} },
  ganttEnd: { date: { date: 'kept' }, duration: { amount: 'kept', unit: 'kept' }, until: { ids: 'kept' } },
  gitCommand: {
    commit: { id: 'kept', type: 'kept', tag: 'kept', message: 'kept' },
    branch: { name: 'kept', order: 'kept' },
    checkout: { name: 'kept' },
    merge: { branch: 'kept', id: 'kept', type: 'kept', tag: 'kept' },
    'cherry-pick': { id: 'kept', tag: 'kept', parent: 'kept' },
  },
  records: {
    xyValueAxis: { title: 'kept', min: 'kept', max: 'kept' },
    xySeries: { kind: 'kept', name: 'kept', values: 'kept' },
    ganttSection: { name: 'kept', tasks: 'kept' },
    ganttTask: { name: 'kept', id: 'kept', tags: 'kept', start: 'kept', end: 'kept' },
    timelineSection: { name: 'kept', periods: 'kept' },
    timelinePeriod: { label: 'kept', events: 'kept' },
    pieSlice: { label: 'kept', value: 'kept' },
    quadrantAxis: { low: 'kept', high: 'kept' },
    quadrantPoint: { name: 'kept', x: 'kept', y: 'kept', className: 'kept', style: 'kept' },
    quadrantStyle: { radius: 'kept', color: 'kept', strokeColor: 'kept', strokeWidth: 'kept' },
    journeySection: { name: 'kept', tasks: 'kept' },
    journeyTask: { name: 'kept', score: 'kept', actors: 'kept' },
    sankeyLink: { source: 'kept', target: 'kept', value: 'kept' },
    packetField: { start: 'kept', end: 'kept', label: 'kept', relative: 'kept' },
    radarAxis: { id: 'kept', label: 'kept' },
    radarCurve: { id: 'kept', label: 'kept', values: 'kept' },
  },
};

/** `page`'s chart, held to being of `kind`, and the warnings its writer adds to, what {@link MERMAID_PLOTS} drops of the page and
 *  the chart already among them. Throws on a page holding another kind, calling this one `what` (`'a pie'`). */
export function plotToWrite<K extends PlotKind>(page: PlotPage, kind: K, what: string): { data: Extract<PlotData, { kind: K }>; warnings: Warnings } {
  if (page.data.kind !== kind) throw new Error(`Mermaid writes this chart as ${what} only; the page holds a ${page.data.kind}`);
  const data = page.data as Extract<PlotData, { kind: K }>;
  const warnings = new Warnings();
  for (const { lost } of lossesOf(MERMAID_PLOTS.page, page)) warnings.add(lost);
  for (const { lost } of lossesOf(MERMAID_PLOTS.data[kind] as Coverage<object>, data as object)) warnings.add(lost);
  return { data, warnings };
}
