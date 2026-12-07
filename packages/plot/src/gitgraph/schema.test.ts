import { describe, expect, it } from 'vitest';
import { gitgraphSchema } from './schema';
import type { GitGraphData } from './types';

const DEV: GitGraphData = { kind: 'gitgraph', commands: [{ kind: 'commit' }, { kind: 'branch', name: 'dev' }, { kind: 'commit' }] };
const field = (key: string) => gitgraphSchema.fields.find((f) => f.key === key)!;

describe('gitgraphSchema', () => {
  it('reports renaming the main branch to another branch\'s name, as renaming a branch row does', () => {
    expect(() => field('mainBranch').set(DEV, 'dev')).toThrow(/already called "dev"/);
    expect(field('mainBranch').set(DEV, '  ')).toBe(DEV);
    expect(field('mainBranch').set(DEV, 'trunk')).toMatchObject({ mainBranch: 'trunk' });
  });

  it('sets a fractional branch order through the Order column', () => {
    const order = gitgraphSchema.tables[0]!.columns(DEV, [])
      .find((c) => c.key === 'order')!;
    const d = { ...DEV, commands: [DEV.commands[0]!, { kind: 'branch' as const, name: 'dev', order: 1.5 }, DEV.commands[2]!] };
    expect(order.set(d, [], 1, 2.5).commands[1]).toEqual({ kind: 'branch', name: 'dev', order: 2.5 });
    expect(order.set(d, [], 1, Number.NaN)).toBe(d);
  });
});
