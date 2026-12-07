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

  it('throws on a command the replay makes no commit of', () => {
    const badMerge = graph([{ kind: 'commit' }, { kind: 'merge', branch: 'nope' }]);
    expect(() => setGitTag(badMerge, 1, 'v1')).toThrow(/command 1 makes no commit/);
    const afterFailedCheckout = graph([{ kind: 'commit' }, { kind: 'checkout', name: 'nope' }, { kind: 'commit' }]);
    expect(() => setGitTag(afterFailedCheckout, 2, 'v1')).toThrow(/command 2 makes no commit/);
  });
});
