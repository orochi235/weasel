/** Values for every field of a chart page, its chart, and the records in it, for `sweepPlots` to set one at a time. */
import type { GitCommand, GitCommitType, PlotData, XyBandAxis, XyRangeAxis, GanttEnd, GanttStart, GanttTag, GanttUnit } from '@weasel-js/plot';
import { membersOf, type Samples } from '@weasel-js/registry/testing/sweepCoverage';
import type { PlotPage } from '../document';
import type { PlotRecords } from '../plotCoverage';

/** A record to start from, the chart that holds one, and values for its fields. */
export interface PlotSample<T extends object> {
  base: T;
  samples: Samples<T>;
  within(item: T): PlotData;
}
type ByKind<U extends { kind: string }> = { readonly [K in U['kind']]: PlotSample<Omit<Extract<U, { kind: K }>, 'kind'>> };

const TITLE = { changes: ['Plan', 'Two\nlines', '# a: b; "c"'] } as const;
const NAME = { changes: ['Z', 'Two\nlines', 'title x', '%% x', '"q": #1;'] } as const;
const NAN = Number.NaN;
const TYPES = membersOf<GitCommitType>({ NORMAL: true, REVERSE: true, HIGHLIGHT: true });
const day = { kind: 'date', date: '2026-01-05' } as const;
const long = { kind: 'duration', amount: 3, unit: 'd' } as const;
const task = { name: 'T', start: day, end: long };
const point = { name: 'P', x: 0.5, y: 0.5 };
const axes = [{ id: 'a' }, { id: 'b' }];
const curve = { id: 'c', values: [1, 2] };

const chart = <K extends PlotData['kind']>(
  kind: K, base: Omit<Extract<PlotData, { kind: K }>, 'kind'>, samples: Samples<Omit<Extract<PlotData, { kind: K }>, 'kind'>>,
): PlotSample<Omit<Extract<PlotData, { kind: K }>, 'kind'>> => ({ base, samples, within: (data) => ({ kind, ...data }) as unknown as PlotData });

/** Each kind of chart. A default that a writer may state is in `same`. */
export const PLOT_SAMPLES: ByKind<PlotData> = {
  xychart: chart('xychart', { series: [{ kind: 'bar', values: [1] }] }, {
    title: TITLE, orientation: { changes: ['horizontal'], same: ['vertical'] }, series: { changes: [[], [{ kind: 'line', values: [1] }]] },
    x: { changes: [{ kind: 'band', categories: ['a'] }, { kind: 'range', min: 0, max: 5 }], same: [{ kind: 'band', categories: [] }] },
    y: { changes: [{ title: 'Y' }], same: [{}] },
  }),
  gantt: chart('gantt', { sections: [{ tasks: [task] }] }, {
    title: TITLE, dateFormat: { changes: ['DD/MM/YYYY'], same: ['YYYY-MM-DD'] }, axisFormat: { changes: ['%H:%M'] },
    excludes: { changes: [['weekends'], ['sunday', '2026-01-06'], ['6 Jan 2026']], same: [[]] }, todayMarker: { changes: ['off', 'stroke:#0f0'] },
    sections: { changes: [[], [{ name: 'S', tasks: [task] }], [{ tasks: [task] }, { tasks: [task] }]] },
  }),
  timeline: chart('timeline', { sections: [{ periods: [{ label: 'P', events: [] }] }] }, {
    title: TITLE, sections: { changes: [[], [{ name: 'S', periods: [] }]] },
  }),
  pie: chart('pie', { slices: [{ label: 'S', value: 1 }] }, {
    title: TITLE, showData: { changes: [true], same: [false] }, slices: { changes: [[], [{ label: 'S', value: 1 }, { label: 'S', value: 2 }]] },
  }),
  quadrant: chart('quadrant', { points: [point] }, {
    title: TITLE, x: { changes: [{ low: 'l' }, { high: 'h' }], same: [{}] }, y: { changes: [{ low: 'l' }, { high: 'h' }], same: [{}] },
    quadrants: { changes: [['a'], [undefined, 'b'], ['a', 'b', 'c', 'd']], same: [[]] }, points: { changes: [[], [point, point]] },
    classes: { changes: [{ k: { radius: 4 } }, { 'not a name': { radius: 4 } }], same: [{}] },
    classOrder: { changes: [['l', 'k']], same: [['k', 'l'], ['nobody']], given: { classes: { k: { radius: 4 }, l: { radius: 5 } } } },
  }),
  journey: chart('journey', { sections: [{ tasks: [{ name: 'T', score: 3, actors: [] }] }] }, {
    title: TITLE, sections: { changes: [[], [{ name: 'S', tasks: [] }], [{ tasks: [] }, { tasks: [] }]] },
  }),
  gitgraph: chart('gitgraph', { commands: [{ kind: 'commit' }] }, {
    title: TITLE, orientation: { changes: ['TB', 'BT'], same: ['LR'] }, mainBranch: { changes: ['trunk', 'a "b"'], same: ['main'] }, commands: { changes: [[]] },
  }),
  sankey: chart('sankey', { links: [{ source: 'a', target: 'b', value: 1 }] }, { title: TITLE, links: { changes: [[]] } }),
  packet: chart('packet', { fields: [{ start: 0, end: 7, label: 'F' }] }, {
    title: TITLE, bitsPerRow: { changes: [16, 1.5, 0, NAN], same: [32] }, fields: { changes: [[], [{ start: 0, end: 7, label: 'F' }, { start: 2, end: 9, label: 'G' }]] },
  }),
  radar: chart('radar', { axes, curves: [curve] }, {
    title: TITLE, axes: { changes: [[{ id: 'a' }], [{ id: 'not an id' }, { id: 'b' }]] }, curves: { changes: [[]] },
    min: { changes: [1, NAN], same: [0] }, max: { changes: [9, NAN] }, graticule: { changes: ['polygon'], same: ['circle'] }, ticks: { changes: [3, NAN], same: [5] },
    showLegend: { changes: [false], same: [true] },
  }),
};

/** A chart page, over a pie. */
export const BASE_PLOT_PAGE: Omit<PlotPage, 'kind'> = { id: 'p', width: 800, height: 500, data: { kind: 'pie', title: 'Pie', slices: [{ label: 'S', value: 1 }] } };
export const PLOT_PAGE_SAMPLES: Samples<Omit<PlotPage, 'kind'>> = {
  id: { changes: ['q'] }, name: { changes: ['Another'], same: ['Pie', ''] }, width: { changes: [900] }, height: { changes: [600] },
  data: { changes: [{ kind: 'pie', title: 'Pie', slices: [] }] },
};

const xAxis = (x: XyBandAxis | XyRangeAxis): PlotData => ({ kind: 'xychart', x, series: [] });
export const X_AXIS_SAMPLES: ByKind<XyBandAxis | XyRangeAxis> = {
  band: {
    base: { categories: ['a'] }, within: (x) => xAxis({ kind: 'band', ...x }),
    samples: { title: TITLE, categories: { changes: [[], ['a', 'b c'], ['x\ny']] } },
  },
  range: {
    base: { min: 0, max: 5 }, within: (x) => xAxis({ kind: 'range', ...x }),
    samples: { title: TITLE, min: { changes: [1, NAN] }, max: { changes: [9, NAN] } },
  },
};

const gantt = (over: object): PlotData => ({ kind: 'gantt', sections: [{ tasks: [{ ...task, id: 'a' }, { ...task, name: 'U', ...over }] }] });
const IDS = { changes: [['a'], ['a', 'b'], ['not an id']] } as const;
export const GANTT_START_SAMPLES: ByKind<GanttStart> = {
  date: { base: { date: '2026-01-05' }, within: (s) => gantt({ start: { kind: 'date', ...s } }), samples: { date: { changes: ['2026-01-06'] } } },
  after: { base: { ids: ['z'] }, within: (s) => gantt({ start: { kind: 'after', ...s } }), samples: { ids: IDS } },
  previous: { base: {}, within: () => gantt({ start: { kind: 'previous' } }), samples: {} },
};
const UNITS = membersOf<GanttUnit>({ ms: true, s: true, m: true, h: true, d: true, w: true, M: true, y: true });
export const GANTT_END_SAMPLES: ByKind<GanttEnd> = {
  date: { base: { date: '2026-01-07' }, within: (s) => gantt({ end: { kind: 'date', ...s } }), samples: { date: { changes: ['2026-01-08'] } } },
  duration: {
    base: { amount: 2, unit: 'd' }, within: (s) => gantt({ end: { kind: 'duration', ...s } }),
    samples: { amount: { changes: [0, 1.5] }, unit: { changes: UNITS.filter((u) => u !== 'd') } },
  },
  until: { base: { ids: ['z'] }, within: (s) => gantt({ end: { kind: 'until', ...s } }), samples: { ids: IDS } },
};

const git = (c: GitCommand): PlotData => ({ kind: 'gitgraph', commands: [{ kind: 'commit', id: 'one' }, c] });
const TEXT = { changes: ['v1', 'two words', 'a "b"', 'x\ny'] } as const;
const TYPE = { changes: TYPES.filter((t) => t !== 'NORMAL'), same: ['NORMAL'] } as const;
export const GIT_COMMAND_SAMPLES: ByKind<GitCommand> = {
  commit: { base: {}, within: (c) => git({ kind: 'commit', ...c }), samples: { id: TEXT, type: TYPE, tag: TEXT, message: TEXT } },
  branch: { base: { name: 'dev' }, within: (c) => git({ kind: 'branch', ...c }), samples: { name: TEXT, order: { changes: [2, 1.5, -1, NAN] } } },
  checkout: { base: { name: 'dev' }, within: (c) => git({ kind: 'checkout', ...c }), samples: { name: TEXT } },
  merge: { base: { branch: 'dev' }, within: (c) => git({ kind: 'merge', ...c }), samples: { branch: TEXT, id: TEXT, type: TYPE, tag: TEXT } },
  'cherry-pick': { base: { id: 'one' }, within: (c) => git({ kind: 'cherry-pick', ...c }), samples: { id: TEXT, tag: TEXT, parent: TEXT } },
};

const TAGS = membersOf<GanttTag>({ done: true, active: true, crit: true, milestone: true });
const AMOUNT = { changes: [2.5, 0, -1, NAN] } as const;

const styled = (style: object): PlotData => ({ kind: 'quadrant', points: [{ ...point, style }] });

/** Each other record, in a chart holding one. */
export const RECORD_SAMPLES: { readonly [K in keyof PlotRecords]: PlotSample<PlotRecords[K]> } = {
  xyValueAxis: {
    base: { min: 0, max: 5 }, within: (y) => ({ kind: 'xychart', y, series: [] }), samples: { title: TITLE, min: { changes: [1, NAN] }, max: { changes: [9, NAN] } },
  },
  xySeries: {
    base: { kind: 'bar', values: [1, 2] }, within: (s) => ({ kind: 'xychart', series: [s] }),
    samples: { kind: { changes: ['line'] }, name: { changes: ['S', 'Two\nlines'] }, values: { changes: [[], [1], [1, NAN], [-1.5, 2]] } },
  },
  ganttSection: {
    base: { name: 'S', tasks: [task] }, within: (s) => ({ kind: 'gantt', sections: [{ tasks: [task] }, s] }), samples: { name: NAME, tasks: { changes: [[]] } },
  },
  ganttTask: {
    base: task, within: (t) => ({ kind: 'gantt', sections: [{ tasks: [t] }] }),
    samples: {
      name: NAME, id: { changes: ['t1', 'not an id', 'crit'] }, tags: { changes: [...TAGS.map((t) => [t]), ['done', 'crit'] as GanttTag[]], same: [[]] },
      start: { changes: [{ kind: 'previous' }, { kind: 'after', ids: ['a'] }] }, end: { changes: [{ kind: 'date', date: '2026-01-07' }, { kind: 'until', ids: ['a'] }] },
    },
  },
  timelineSection: {
    base: { name: 'S', periods: [] }, within: (s) => ({ kind: 'timeline', sections: [s] }), samples: { name: NAME, periods: { changes: [[{ label: 'P', events: [] }]] } },
  },
  timelinePeriod: {
    base: { label: 'P', events: [] }, within: (p) => ({ kind: 'timeline', sections: [{ periods: [p] }] }),
    samples: { label: { changes: [...NAME.changes, ''] }, events: { changes: [['e'], ['e', 'f'], ['']] } },
  },
  pieSlice: { base: { label: 'S', value: 1 }, within: (s) => ({ kind: 'pie', slices: [s] }), samples: { label: NAME, value: AMOUNT } },
  quadrantAxis: {
    base: { low: 'l' }, within: (x) => ({ kind: 'quadrant', x, points: [] }), samples: { low: NAME, high: NAME },
  },
  quadrantPoint: {
    base: point, within: (p) => ({ kind: 'quadrant', points: [p] }),
    samples: {
      name: NAME, x: { changes: [0.1, 2, NAN] }, y: { changes: [0.1, 2, NAN] }, className: { changes: ['k', 'not a name'] },
      style: { changes: [{ radius: 4 }], same: [{}] },
    },
  },
  quadrantStyle: {
    base: {}, within: styled,
    samples: {
      radius: { changes: [4, NAN] }, color: { changes: ['#123456', 'rgb(1, 2, 3)', 'var(--x, red)'] }, strokeColor: { changes: ['#123456', 'rgb(1, 2, 3)'] }, strokeWidth: { changes: [2, NAN] },
    },
  },
  journeySection: {
    base: { name: 'S', tasks: [] }, within: (s) => ({ kind: 'journey', sections: [s] }), samples: { name: NAME, tasks: { changes: [[{ name: 'T', score: 3, actors: [] }]] } },
  },
  journeyTask: {
    base: { name: 'T', score: 3, actors: [] }, within: (t) => ({ kind: 'journey', sections: [{ tasks: [t] }] }),
    samples: { name: { changes: [...NAME.changes, ''] }, score: { changes: [5, 2.5, 9, NAN] }, actors: { changes: [['Me'], ['Me', 'You'], ['a, b'], ['']] } },
  },
  sankeyLink: {
    base: { source: 'a', target: 'b', value: 1 }, within: (l) => ({ kind: 'sankey', links: [l] }), samples: { source: NAME, target: NAME, value: AMOUNT },
  },
  packetField: {
    base: { start: 0, end: 7, label: 'F' }, within: (f) => ({ kind: 'packet', fields: [f] }),
    samples: { start: { changes: [4, 9, 0.5] }, end: { changes: [3, 15, -1] }, label: NAME, relative: { changes: [true], same: [false] } },
  },
  radarAxis: {
    base: { id: 'b' }, within: (a) => ({ kind: 'radar', axes: [{ id: 'a' }, a], curves: [curve] }), samples: { id: { changes: ['z', 'not an id'] }, label: { changes: ['L', 'a "b"', 'x\ny'] } },
  },
  radarCurve: {
    base: curve, within: (c) => ({ kind: 'radar', axes, curves: [c] }),
    samples: { id: { changes: ['z', 'not an id'] }, label: { changes: ['L', 'a "b"', 'x\ny'] }, values: { changes: [[3, 4], [1], [1, NAN], [1, 2, 3]] } },
  },
};
