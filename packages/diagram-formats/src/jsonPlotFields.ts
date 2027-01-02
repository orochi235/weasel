/** Every field of a chart and a sequence as Diagram JSON holds them, which is all of them, and the check for a field in a file that is none of these. */
import type { PlotKind } from '@weasel-js/plot';
import type { PlotCoverage, SequenceCoverage } from './plotCoverage';

const PAGE = { id: 'kept', name: 'kept', width: 'kept', height: 'kept', data: 'kept' } as const;
const COLORS = { fill: 'kept', stroke: 'kept', text: 'kept', strokeWidth: 'kept', dash: 'kept', header: 'kept', headerText: 'kept' } as const;
const MARK = { participant: 'kept' } as const;

/** The Diagram JSON writer's tables for a chart. `jsonPlotFields.test.ts` holds it to them. */
export const JSON_PLOTS: PlotCoverage = {
  page: PAGE,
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

/** The Diagram JSON writer's tables for a sequence. */
export const JSON_SEQUENCE: SequenceCoverage = {
  page: PAGE,
  data: { participants: 'kept', steps: 'kept', boxes: 'kept', autonumber: 'kept' },
  participant: { id: 'kept', label: 'kept', outline: 'kept', style: 'kept', colors: 'kept' },
  steps: {
    message: {
      id: 'kept', from: 'kept', to: 'kept', text: 'kept', line: 'kept', head: 'kept', both: 'kept', async: 'kept', activate: 'kept', deactivate: 'kept',
    },
    note: { id: 'kept', over: 'kept', side: 'kept', text: 'kept' },
    activate: MARK, deactivate: MARK, create: MARK, destroy: MARK,
    fragment: { id: 'kept', type: 'kept', sections: 'kept', colors: 'kept' },
  },
  section: { id: 'kept', label: 'kept', steps: 'kept' },
  box: { id: 'kept', label: 'kept', members: 'kept', colors: 'kept' },
  boxColors: COLORS,
  regionColors: COLORS,
};

/** A function reporting each field of an item that `table` does not name, `kind` excepted. */
export type CheckerOf = (table: object) => (item: Item) => void;
type Item = Readonly<Record<string, unknown>>;
type Check = (item: Item) => void;

const listOf = (v: unknown): readonly Item[] => (Array.isArray(v) ? v : []);
const each = (list: unknown, check: Check): void => { for (const item of listOf(list)) check(item); };
/** `check` run on `value` where it is a record, which nothing has held an optional field to being. */
export const ifRecord = (value: unknown, check: Check): void => { if (value !== null && typeof value === 'object') check(value as Item); };

const R = JSON_PLOTS.records;

const anyNull = (item: unknown, ...fields: readonly ('min' | 'max' | 'ticks' | 'bitsPerRow')[]): boolean =>
  item !== null && typeof item === 'object' && fields.some((f) => (item as Item)[f] === null);

/** What to check of each kind of chart beside its own fields. Each answers whether a number it holds outside the lists it is drawn
 *  from, or a quadrant's label, is `null`. */
const PARTS: { readonly [K in PlotKind]: (data: Item, of: CheckerOf) => boolean } = {
  xychart: (d, of) => {
    ifRecord(d.x, (x) => of(x.kind === 'range' ? JSON_PLOTS.xAxis.range : JSON_PLOTS.xAxis.band)(x));
    ifRecord(d.y, of(R.xyValueAxis));
    each(d.series, of(R.xySeries));
    return anyNull(d.x, 'min', 'max') || anyNull(d.y, 'min', 'max');
  },
  gantt: (d, of) => {
    const [section, task] = [of(R.ganttSection), of(R.ganttTask)];
    const starts = byKind(JSON_PLOTS.ganttStart, of);
    const ends = byKind(JSON_PLOTS.ganttEnd, of);
    each(d.sections, (s) => {
      section(s);
      for (const t of listOf(s.tasks)) {
        task(t);
        starts(t.start as Item);
        ends(t.end as Item);
      }
    });
    return false;
  },
  timeline: (d, of) => {
    const [section, period] = [of(R.timelineSection), of(R.timelinePeriod)];
    each(d.sections, (s) => { section(s); each(s.periods, period); });
    return false;
  },
  pie: (d, of) => {
    each(d.slices, of(R.pieSlice));
    return false;
  },
  quadrant: (d, of) => {
    const [axis, point, style] = [of(R.quadrantAxis), of(R.quadrantPoint), of(R.quadrantStyle)];
    let nulls = Array.isArray(d.quadrants) && d.quadrants.includes(null);
    const styled = (s: Item) => {
      style(s);
      if (s.radius === null || s.strokeWidth === null) nulls = true;
    };
    ifRecord(d.x, axis);
    ifRecord(d.y, axis);
    each(d.points, (p) => { point(p); ifRecord(p.style, styled); });
    ifRecord(d.classes, (classes) => { for (const c of Object.values(classes)) ifRecord(c, styled); });
    return nulls;
  },
  journey: (d, of) => {
    const [section, task] = [of(R.journeySection), of(R.journeyTask)];
    each(d.sections, (s) => { section(s); each(s.tasks, task); });
    return false;
  },
  gitgraph: (d, of) => {
    const command = byKind(JSON_PLOTS.gitCommand, of);
    let nulls = false;
    each(d.commands, (c) => {
      command(c);
      if (c.order === null) nulls = true;
    });
    return nulls;
  },
  sankey: (d, of) => {
    each(d.links, of(R.sankeyLink));
    return false;
  },
  packet: (d, of) => {
    each(d.fields, of(R.packetField));
    return anyNull(d, 'bitsPerRow');
  },
  radar: (d, of) => {
    each(d.axes, of(R.radarAxis));
    each(d.curves, of(R.radarCurve));
    return anyNull(d, 'min', 'max', 'ticks');
  },
};

/** A check of items told apart by `kind`, each of one `tables` names. */
function byKind(tables: Readonly<Record<string, object>>, of: CheckerOf): Check {
  const checks: Readonly<Record<string, Check>> = Object.fromEntries(Object.entries(tables).map(([kind, table]) => [kind, of(table)]));
  let last: unknown;
  let check: Check | undefined;
  // Most items are of the kind of the one before.
  return (item) => {
    if (item.kind !== last) check = checks[(last = item.kind) as string];
    check!(item);
  };
}

/** Checks every field of a chart's `data`, which `plotDataProblem` has found drawable. Answers whether a number or a label in it
 *  is `null`. */
export function checkPlotFields(data: object, of: CheckerOf): boolean {
  const kind = (data as { kind: PlotKind }).kind;
  of(JSON_PLOTS.data[kind])(data as Item);
  return PARTS[kind](data as Item, of);
}

/** A check for each record of a sequence. */
export type SequenceChecks = Readonly<Record<'data' | 'participant' | 'message' | 'note' | 'mark' | 'fragment' | 'section' | 'box' | 'colors', Check>>;

/** The checks of a sequence's records, which `sequenceDataProblem` runs as it walks one. */
export const sequenceChecks = (of: CheckerOf): SequenceChecks => ({
  data: of(JSON_SEQUENCE.data), participant: of(JSON_SEQUENCE.participant), message: of(JSON_SEQUENCE.steps.message), note: of(JSON_SEQUENCE.steps.note),
  mark: of(MARK), fragment: of(JSON_SEQUENCE.steps.fragment), section: of(JSON_SEQUENCE.section), box: of(JSON_SEQUENCE.box), colors: of(COLORS),
});
