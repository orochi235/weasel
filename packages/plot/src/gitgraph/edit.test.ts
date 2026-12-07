import { describe, expect, it } from 'vitest';
import { setGitTag } from './edit';
import { gitgraphEditor } from './editor';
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

describe('gitgraphEditor.text', () => {
  it('leaves the graph as it is for a tag whose command no longer makes a commit', () => {
    const removed = graph([{ kind: 'commit' }]);
    expect(gitgraphEditor.text!(removed, { edit: 'tag', command: 1 }, 'v1')).toBe(removed);
    const nowCheckout = graph([{ kind: 'commit' }, { kind: 'checkout', name: 'main' }]);
    expect(gitgraphEditor.text!(nowCheckout, { edit: 'tag', command: 1 }, 'v1')).toBe(nowCheckout);
    expect(gitgraphEditor.text!(removed, { edit: 'tag', command: 0 }, 'v1').commands[0]).toEqual({ kind: 'commit', tag: 'v1' });
  });
});
