import { describe, expect, it } from 'vitest';
import { PLOT_THEME } from '../theme';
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
});
