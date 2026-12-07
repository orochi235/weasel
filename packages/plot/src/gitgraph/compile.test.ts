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
});
