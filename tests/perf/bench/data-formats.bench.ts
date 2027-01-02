/** Writing and reading charts of 5,000 items, and a sequence of 5,000 steps, in the two formats that hold them. `BENCH_ONLY` is a pattern of the cases to run. */
import type { SeqStep, SequenceData } from '@weasel-js/diagram';
import { DIAGRAM_JSON, DIAGRAM_MERMAID, type DiagramDocument, type DiagramFormat } from '@weasel-js/diagram-formats';
import type { GanttTask, GitCommand, PlotData, QuadrantPoint } from '@weasel-js/plot';
import { group } from './group';

const N = 5000;
const list = <T>(n: number, item: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => item(i));
const chart = (data: PlotData): DiagramDocument => ({ pages: [{ kind: 'plot', id: 'p', width: 1000, height: 500, data }] });

const gantt = chart({
  kind: 'gantt', title: 'Plan', dateFormat: 'YYYY-MM-DD', excludes: ['weekends'],
  sections: list(50, (s) => ({
    name: `Section ${s}`,
    tasks: list(N / 50, (t): GanttTask => ({
      name: `Task ${t}`, id: `t${s}_${t}`, ...(t % 4 === 0 ? { tags: ['crit', 'done'] } : {}),
      start: t === 0 ? { kind: 'date', date: '2026-01-05' } : { kind: 'after', ids: [`t${s}_${t - 1}`] }, end: { kind: 'duration', amount: 1 + (t % 5), unit: 'd' },
    })),
  })),
});
const quadrant = chart({
  kind: 'quadrant', title: 'Reach', x: { low: 'Low', high: 'High' }, classes: { hot: { color: '#ff3300', radius: 6 } },
  points: list(N, (i): QuadrantPoint => ({
    name: `Point ${i}`, x: (i % 100) / 100, y: (i % 89) / 89, ...(i % 3 === 0 ? { className: 'hot' } : {}),
    ...(i % 4 === 0 ? { style: { radius: 8, strokeColor: '#10f0f0', strokeWidth: 2 } } : {}),
  })),
});
const gitgraph = chart({
  kind: 'gitgraph', title: 'History',
  commands: [{ kind: 'commit', id: 'root' }, { kind: 'branch', name: 'dev' }, ...list(N - 2, (i): GitCommand => ({
    kind: 'commit', id: `c${i}`, ...(i % 3 === 0 ? { tag: `v${i}` } : {}), ...(i % 5 === 0 ? { type: 'HIGHLIGHT' } : {}),
  }))],
});
const step = (i: number): SeqStep => (i % 10 === 9
  ? { kind: 'note', id: `n${i}`, over: [`P${i % 20}`], text: `Note ${i}` }
  : {
    kind: 'message', id: `m${i}`, from: `P${i % 20}`, to: `P${(i * 7 + 1) % 20}`, line: i % 2 === 0 ? 'solid' : 'dashed', head: i % 6 === 0 ? 'open' : 'arrow',
    ...(i % 6 === 0 ? { async: true } : {}), text: `Call ${i}`,
  });
const steps: SequenceData = {
  participants: list(20, (i) => ({ id: `P${i}`, label: `Part ${i}`, ...(i % 3 === 0 ? { outline: 'actor' } : {}) })),
  boxes: [{ id: 'b', label: 'Front', members: ['P0', 'P1'] }],
  steps: list(N / 10, (k): SeqStep => (k % 4 === 0
    ? { kind: 'fragment', id: `f${k}`, type: 'alt', sections: [{ id: '0', label: 'yes', steps: list(5, (i) => step(k * 10 + i)) }, { id: '1', label: 'no', steps: list(5, (i) => step(k * 10 + 5 + i)) }] }
    : { kind: 'fragment', id: `f${k}`, type: 'region', colors: { fill: '#ddeeff' }, sections: [{ id: '0', steps: list(10, (i) => step(k * 10 + i)) }] })),
};
const sequence: DiagramDocument = { pages: [{ kind: 'sequence', id: 'p', width: 800, height: 600, data: steps }] };

const only = process.env.BENCH_ONLY === undefined ? null : new RegExp(process.env.BENCH_ONLY);

group('charts and sequences, 5,000 items', (register) => {
  const bench = (name: string, fn: () => void): void => { if (only === null || only.test(name)) register(name, {}, fn); };
  for (const [what, doc] of [['gantt', gantt], ['quadrant chart', quadrant], ['git graph', gitgraph], ['sequence', sequence]] as const) {
    for (const format of [DIAGRAM_MERMAID, DIAGRAM_JSON] as DiagramFormat[]) {
      const { text } = format.write!(doc);
      bench(`${format.name} ${what} write`, () => { format.write!(doc); });
      bench(`${format.name} ${what} read`, () => { void format.read!(text); });
    }
  }
}, { time: 1500, warmupTime: 400 });
