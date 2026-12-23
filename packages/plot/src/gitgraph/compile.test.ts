import { describe, expect, it } from 'vitest';
import { PLOT_THEME, seriesColor } from '../theme';
import { compileGitGraph } from './compile';
import type { GitCommand, GitGraphData } from './types';

const measure = (text: string) => ({ width: text.length * 7, height: 14 });
const compile = (data: GitGraphData, size: { width: number; height: number }) => compileGitGraph(data, size, PLOT_THEME, measure);
const graph = (commands: GitCommand[], more: Partial<GitGraphData> = {}): GitGraphData => ({ kind: 'gitgraph', commands, ...more });

describe('compileGitGraph layout', () => {
  it('keeps the commits inside the chart, in order, past an overlong branch name', () => {
    const { layout } = compile(graph([{ kind: 'commit' }, { kind: 'commit' }], { mainBranch: 'm'.repeat(50) }), { width: 300, height: 200 });
    const [a, b] = layout.points;
    expect(a!.x).toBeGreaterThan(0);
    expect(b!.x).toBeGreaterThan(a!.x);
    expect(b!.x).toBeLessThan(300);
  });

  it('spaces lanes running down so their names do not overlap, where the width allows', () => {
    const { marks } = compile(graph([
      { kind: 'commit' }, { kind: 'branch', name: 'release-candidate' }, { kind: 'commit' }, { kind: 'branch', name: 'integration-tests' },
      { kind: 'commit' },
    ], { orientation: 'TB' }), { width: 800, height: 300 });
    const [, a, b] = [0, 1, 2].map((i) => marks.find((m) => m.key === `branch:${i}:label`)!.pose);
    expect(a!.x + a!.width).toBeLessThanOrEqual(b!.x);
  });

  it('keeps tags and ids inside the chart when running down', () => {
    for (const orientation of ['TB', 'BT'] as const) {
      const { marks } = compile(graph([{ kind: 'commit', id: 'a-long-commit-id', tag: 'v1.2.30' }], { orientation }), { width: 800, height: 300 });
      const tag = marks.find((m) => m.key === 'commit:0:tag')!.pose;
      const id = marks.find((m) => m.key === 'commit:0:id')!.pose;
      expect(tag.x).toBeGreaterThanOrEqual(0);
      expect(id.x + id.width).toBeLessThanOrEqual(800);
    }
  });

  it('draws a cherry-pick\'s link straight from its source, not along the source\'s lane past later commits', () => {
    const { marks, layout } = compile(graph([
      { kind: 'commit', id: 'A' }, { kind: 'branch', name: 'dev' }, { kind: 'commit', id: 'B' }, { kind: 'commit', id: 'C' },
      { kind: 'checkout', name: 'main' }, { kind: 'cherry-pick', id: 'B' },
    ]), { width: 800, height: 300 });
    const link = marks.find((m) => m.key === 'pick:5')!;
    const coords = (link.data.path as { coords: Float32Array }).coords;
    expect(coords).toHaveLength(4);
    expect(layout.points[2]!.y).toBe(layout.points[1]!.y);
  });

  it('runs a merge\'s link along the merged branch\'s lane when that branch has no commit of its own', () => {
    const check = (commands: GitCommand[], merged: number, head: number) => {
      const { marks, layout } = compile(graph(commands), { width: 800, height: 300 });
      const at = commands.length - 1;
      const link = marks.find((m) => m.key === `merge:${at}`)!;
      const { coords } = link.data.path as { coords: Float32Array };
      const [from, to] = [layout.points[head]!, layout.points.at(-1)!];
      const lane = layout.lanes[merged]!;
      expect(layout.history.error).toBeUndefined();
      expect([...coords]).toEqual([from.x, from.y, from.x, lane, to.x, lane, to.x, to.y].map(Math.fround));
      expect(link.data.stroke).toMatchObject({ paint: { color: seriesColor(PLOT_THEME, merged) } });
    };
    const main: GitCommand = { kind: 'checkout', name: 'main' };
    check([{ kind: 'commit' }, { kind: 'branch', name: 'dev' }, main, { kind: 'commit' }, { kind: 'merge', branch: 'dev' }], 1, 0);
    check([
      { kind: 'commit' }, { kind: 'branch', name: 'dev' }, { kind: 'commit' }, { kind: 'branch', name: 'late' }, main, { kind: 'commit' },
      { kind: 'merge', branch: 'late' },
    ], 2, 1);
  });

  const labels = (marks: ReturnType<typeof compile>['marks'], kind: 'tag' | 'id') => marks.filter((m) => m.key.endsWith(`:${kind}`)).map((m) => m.pose);

  it('spaces commits running across so their tags and ids stay apart and inside the chart, where the width allows', () => {
    const { marks } = compile(graph([
      { kind: 'commit', id: 'a-rather-long-commit-id', tag: 'release-candidate-1' }, { kind: 'commit', id: 'another-long-commit-id', tag: 'release-candidate-2' },
    ]), { width: 600, height: 200 });
    for (const kind of ['tag', 'id'] as const) {
      const [a, b] = labels(marks, kind);
      expect(a!.x).toBeGreaterThanOrEqual(0);
      expect(a!.x + a!.width).toBeLessThan(b!.x);
      expect(b!.x + b!.width).toBeLessThanOrEqual(600);
    }
    const ordinary = compile(graph([{ kind: 'commit' }, { kind: 'commit', tag: 'v1' }]), { width: 600, height: 200 }).layout.points;
    expect(ordinary[1]!.x - ordinary[0]!.x).toBeCloseTo(50);
  });

  it('gives a tag running down the room it needs when the lanes leave some over', () => {
    const { marks } = compile(graph([{ kind: 'commit', tag: 't'.repeat(27) }], { orientation: 'TB', mainBranch: 'm'.repeat(20) }), { width: 400, height: 300 });
    expect(labels(marks, 'tag')[0]!.x).toBeGreaterThanOrEqual(0);
    const name = marks.find((m) => m.key === 'branch:0:label')!.pose;
    expect(name.x + name.width).toBeLessThanOrEqual(400);
  });

  it('keeps commits and lanes inside a chart too narrow for their labels, in order', () => {
    const long = { id: 'i'.repeat(40), tag: 't'.repeat(40) };
    for (const orientation of ['LR', 'TB', 'BT'] as const) {
      const { layout } = compile(graph([
        { kind: 'commit', ...long }, { kind: 'commit', ...long }, { kind: 'branch', name: 'dev' }, { kind: 'commit', ...long },
      ], { orientation }), { width: 200, height: 200 });
      const run = layout.points.map((p) => (orientation === 'LR' ? p.x : orientation === 'TB' ? p.y : -p.y));
      expect(run).toEqual([...run].sort((a, b) => a - b));
      expect(new Set(run).size).toBe(3);
      expect(layout.lanes[1]!).toBeGreaterThan(layout.lanes[0]!);
      for (const p of layout.points) for (const v of [p.x, p.y]) { expect(v).toBeGreaterThan(0); expect(v).toBeLessThan(200); }
    }
  });
});
