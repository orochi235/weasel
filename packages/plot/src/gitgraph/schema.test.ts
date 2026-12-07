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
});
