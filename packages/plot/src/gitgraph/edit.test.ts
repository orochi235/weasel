import { describe, expect, it } from 'vitest';
import { setGitTag } from './edit';
import type { GitCommand, GitGraphData } from './types';

const graph = (commands: GitCommand[]): GitGraphData => ({ kind: 'gitgraph', commands });

describe('setGitTag', () => {
  it('removes a tag held as empty text', () => {
    const d = graph([{ kind: 'commit', tag: '' }]);
    expect(setGitTag(d, 0, '').commands[0]).toEqual({ kind: 'commit' });
    expect(setGitTag(d, 0, '  ').commands[0]).toEqual({ kind: 'commit' });
    expect(setGitTag(graph([{ kind: 'commit' }]), 0, '').commands[0]).toEqual({ kind: 'commit' });
  });
});
