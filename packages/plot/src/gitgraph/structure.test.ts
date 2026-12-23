import { describe, expect, it } from 'vitest';
import { compilePlot } from '../plotData';
import { PLOT_THEME } from '../theme';
import {
  gitBranchNames, insertGitCommand, moveGitCommand, removeGitCommand, setGitCommand, setGitCommandField, setGitCommandKind, setGitMainBranch,
  setGitOrientation,
} from './structure';
import { replayGitGraph } from './replay';
import type { GitGraphData } from './types';

const measure = (text: string) => ({ width: text.length * 7, height: 14 });
const compiles = (d: GitGraphData) => expect(compilePlot(d, { width: 600, height: 400 }, PLOT_THEME, measure).length).toBeGreaterThan(0);
const EMPTY: GitGraphData = { kind: 'gitgraph', commands: [] };

describe('gitgraph structure', () => {
  it('builds a history from nothing: commits, a branch, a checkout, a merge', () => {
    let d = EMPTY;
    for (let i = 0; i < 5; i++) d = insertGitCommand(d, i);
    d = setGitCommandKind(d, 1, 'branch');
    d = setGitCommandField(d, 2, 'id', 'c2');
    d = setGitCommandKind(d, 3, 'checkout');
    d = setGitCommandKind(d, 4, 'merge');
    expect(d.commands).toEqual([
      { kind: 'commit' }, { kind: 'branch', name: 'branch-1' }, { kind: 'commit', id: 'c2' }, { kind: 'checkout', name: 'main' },
      { kind: 'merge', branch: 'branch-1' },
    ]);
    expect(gitBranchNames(d)).toEqual(['main', 'branch-1']);
    compiles(d);
  });

  it('turns a command into another kind, keeping the fields both hold', () => {
    const d: GitGraphData = { kind: 'gitgraph', commands: [{ kind: 'commit', id: 'x', tag: 'v1', message: 'm' }] };
    expect(setGitCommandKind(d, 0, 'merge').commands[0]).toEqual({ kind: 'merge', branch: 'main', id: 'x', tag: 'v1' });
    expect(setGitCommandKind(d, 0, 'cherry-pick').commands[0]).toEqual({ kind: 'cherry-pick', id: '', tag: 'v1' });
  });

  it('sets and drops fields, refusing ones a kind does not hold or needs', () => {
    const d: GitGraphData = { kind: 'gitgraph', commands: [{ kind: 'commit' }, { kind: 'branch', name: 'dev' }] };
    expect(setGitCommandField(d, 0, 'type', 'HIGHLIGHT').commands[0]).toEqual({ kind: 'commit', type: 'HIGHLIGHT' });
    expect(setGitCommandField(setGitCommandField(d, 1, 'order', 2), 1, 'order', undefined)).toEqual(d);
    expect(() => setGitCommandField(d, 0, 'name', 'x')).toThrow(/holds no name/);
    expect(() => setGitCommandField(d, 1, 'name', undefined)).toThrow(/needs its name/);
    expect(() => setGitCommandField(d, 0, 'type', 'ODD')).toThrow(/no commit type/);
    expect(() => setGitCommandField(d, 1, 'order', '2')).toThrow(/takes a number/);
  });

  it('moves and removes commands, and sets the graph\'s options', () => {
    const d: GitGraphData = { kind: 'gitgraph', commands: [{ kind: 'commit', id: 'a' }, { kind: 'commit', id: 'b' }, { kind: 'checkout', name: 'main' }] };
    expect(moveGitCommand(d, 0, 1).commands.map((c) => (c as { id?: string }).id)).toEqual(['b', 'a', undefined]);
    expect(removeGitCommand(d, 0).commands).toHaveLength(2);
    expect(setGitOrientation(setGitOrientation(d, 'TB'), 'LR')).toEqual(d);
    const trunk = setGitMainBranch(d, 'trunk');
    expect(trunk).toMatchObject({ mainBranch: 'trunk', commands: [{}, {}, { kind: 'checkout', name: 'trunk' }] });
    expect(setGitMainBranch(trunk, 'main')).toEqual(d);
    expect(() => setGitMainBranch({ ...d, commands: [{ kind: 'branch', name: 'dev' }] }, 'dev')).toThrow(/already called "dev"/);
    compiles(trunk);
  });

  it('carries a branch\'s new name into the checkouts and merges after it, refusing one another branch holds', () => {
    const d: GitGraphData = { kind: 'gitgraph', commands: [
      { kind: 'commit' }, { kind: 'branch', name: 'dev' }, { kind: 'commit' }, { kind: 'checkout', name: 'main' }, { kind: 'merge', branch: 'dev' },
      { kind: 'checkout', name: 'dev' }, { kind: 'branch', name: 'other' },
    ] };
    const renamed = setGitCommandField(d, 1, 'name', 'feature');
    expect(renamed.commands.slice(4, 6)).toEqual([{ kind: 'merge', branch: 'feature' }, { kind: 'checkout', name: 'feature' }]);
    expect(replayGitGraph(renamed).error).toBeUndefined();
    expect(() => setGitCommandField(d, 1, 'name', 'other')).toThrow(/already called "other"/);
    expect(() => setGitCommandField(d, 1, 'name', 'main')).toThrow(/already called "main"/);
  });

  it('carries a commit\'s new id into the cherry-picks after it, refusing one another commit holds', () => {
    const d: GitGraphData = { kind: 'gitgraph', commands: [
      { kind: 'commit', id: 'root' }, { kind: 'branch', name: 'dev' }, { kind: 'commit', id: 'A' }, { kind: 'checkout', name: 'main' },
      { kind: 'cherry-pick', id: 'A' },
    ] };
    const renamed = setGitCommandField(d, 2, 'id', 'B');
    expect(renamed.commands[4]).toEqual({ kind: 'cherry-pick', id: 'B' });
    expect(replayGitGraph(renamed).error).toBeUndefined();
    const dropped = setGitCommandField(d, 2, 'id', undefined);
    expect(replayGitGraph(dropped).error).toBeUndefined();
    expect(() => setGitCommandField(d, 2, 'id', 'root')).toThrow(/already has id "root"/);
  });

  it('fills a new merge or cherry-pick from the history before it', () => {
    const d: GitGraphData = { kind: 'gitgraph', commands: [
      { kind: 'commit', id: 'm1' }, { kind: 'branch', name: 'dev' }, { kind: 'commit', id: 'd1' }, { kind: 'commit' },
      { kind: 'checkout', name: 'main' }, { kind: 'commit' }, { kind: 'branch', name: 'late' },
    ] };
    expect(setGitCommandKind(d, 3, 'merge').commands[3]).toEqual({ kind: 'merge', branch: 'main' });
    expect(setGitCommandKind(d, 5, 'merge').commands[5]).toEqual({ kind: 'merge', branch: 'dev' });
    expect(setGitCommandKind(d, 3, 'cherry-pick').commands[3]).toEqual({ kind: 'cherry-pick', id: 'm1' });
    expect(setGitCommandKind(d, 5, 'cherry-pick').commands[5]).toEqual({ kind: 'cherry-pick', id: 'd1' });
    for (const [at, kind] of [[3, 'merge'], [5, 'merge'], [3, 'cherry-pick'], [5, 'cherry-pick']] as const) {
      expect(replayGitGraph(setGitCommandKind(d, at, kind)).error).toBeUndefined();
    }
  });

  it('fills a new merge with an older branch over a newer one whose head is the checked-out branch\'s', () => {
    const d: GitGraphData = { kind: 'gitgraph', commands: [
      { kind: 'commit' }, { kind: 'branch', name: 'old' }, { kind: 'commit' }, { kind: 'checkout', name: 'main' }, { kind: 'commit' },
      { kind: 'branch', name: 'fresh' }, { kind: 'checkout', name: 'main' }, { kind: 'commit' },
    ] };
    const merged = setGitCommandKind(d, 7, 'merge');
    expect(merged.commands[7]).toEqual({ kind: 'merge', branch: 'old' });
    expect(replayGitGraph(merged).error).toBeUndefined();
  });

  it('refuses a commit id the replay gives another commit', () => {
    const anon: GitGraphData = { kind: 'gitgraph', commands: [{ kind: 'commit' }, { kind: 'commit' }] };
    expect(() => setGitCommandField(anon, 1, 'id', '#0')).toThrow(/already has id "#0"/);
    const picked: GitGraphData = { kind: 'gitgraph', commands: [
      { kind: 'commit', id: 'A' }, { kind: 'branch', name: 'dev' }, { kind: 'commit' }, { kind: 'checkout', name: 'main' },
      { kind: 'cherry-pick', id: '#1' },
    ] };
    expect(replayGitGraph(picked).error).toBeUndefined();
    expect(() => setGitCommandField(picked, 0, 'id', '#1')).toThrow(/already has id "#1"/);
    expect(setGitCommandField(anon, 1, 'id', '#1').commands[1]).toEqual({ kind: 'commit', id: '#1' });
  });

  it('keeps a later commit\'s explicit id valid when an earlier commit\'s id is cleared', () => {
    const d: GitGraphData = { kind: 'gitgraph', commands: [{ kind: 'commit', id: 'A' }, { kind: 'commit', id: '#0' }] };
    const cleared = setGitCommandField(d, 0, 'id', undefined);
    expect(cleared.commands[0]).toEqual({ kind: 'commit' });
    expect(replayGitGraph(cleared).error).toBeUndefined();
  });

  it('keeps a cherry-pick on the commit it named when a command is inserted, removed, moved, or changes kind', () => {
    const d: GitGraphData = { kind: 'gitgraph', commands: [
      { kind: 'commit', id: 'A' }, { kind: 'branch', name: 'dev' }, { kind: 'commit' }, { kind: 'commit' }, { kind: 'checkout', name: 'main' },
      { kind: 'cherry-pick', id: '#2' },
    ] };
    const sourceOf = (g: GitGraphData) => {
      const h = replayGitGraph(g);
      expect(h.error).toBeUndefined();
      const pick = h.commits.find((c) => c.source !== undefined)!;
      return h.commits.find((c) => c.id === pick.source)!.command;
    };
    expect(sourceOf(d)).toBe(3);
    expect(sourceOf(insertGitCommand(d, 1))).toBe(4);
    expect(sourceOf(insertGitCommand(d, 3))).toBe(4);
    expect(sourceOf(removeGitCommand(d, 2))).toBe(2);
    expect(sourceOf(moveGitCommand(d, 3, 2))).toBe(2);
    expect(sourceOf(setGitCommandKind(d, 2, 'branch'))).toBe(3);
    expect(insertGitCommand(d, 6)).toEqual({ ...d, commands: [...d.commands, { kind: 'commit' }] });
  });

  it('points a cherry-pick whose commit is removed at no commit, not at the one that takes its id', () => {
    const d: GitGraphData = { kind: 'gitgraph', commands: [
      { kind: 'commit', id: 'A' }, { kind: 'branch', name: 'dev' }, { kind: 'commit' }, { kind: 'commit' }, { kind: 'checkout', name: 'main' },
      { kind: 'cherry-pick', id: '#1' },
    ] };
    const removed = removeGitCommand(d, 2);
    const h = replayGitGraph(removed);
    expect(h.commits.some((c) => c.source !== undefined)).toBe(false);
    expect(h.error?.message).toMatch(/no such commit/);
  });

  const pickError = (d: GitGraphData) => replayGitGraph(d).error?.message;

  it('keeps a cherry-pick moved ahead of its commit naming that commit, whatever follows', () => {
    const d: GitGraphData = { kind: 'gitgraph', commands: [
      { kind: 'commit', id: 'A' }, { kind: 'branch', name: 'side' }, { kind: 'commit' }, { kind: 'commit' }, { kind: 'checkout', name: 'main' },
      { kind: 'cherry-pick', id: '#1' },
    ] };
    for (const more of [[], [{ kind: 'commit' as const }]]) {
      const graph = { ...d, commands: [...d.commands, ...more] };
      const last = graph.commands.length - 1;
      const moved = moveGitCommand(graph, 2, last);
      expect(pickError(moved)).toMatch(/no such commit/);
      expect(moveGitCommand(moved, last, 2)).toEqual(graph);
    }
  });

  it('keeps cherry-picks on their commits when an id given elsewhere is changed', () => {
    const d: GitGraphData = { kind: 'gitgraph', commands: [
      { kind: 'commit', id: 'A' }, { kind: 'branch', name: 'side' }, { kind: 'commit' }, { kind: 'commit' }, { kind: 'checkout', name: 'main' },
      { kind: 'cherry-pick', id: '#3' }, { kind: 'commit', id: '#1' },
    ] };
    const renamed = setGitCommandField(d, 6, 'id', 'release');
    expect(renamed.commands[5]).toEqual({ kind: 'cherry-pick', id: '#2' });
    expect(pickError(renamed)).toBeUndefined();
    expect(setGitCommand(d, 6, { kind: 'commit', id: 'release' })).toEqual(renamed);
  });

  it('keeps cherry-picks on a commit turned into a merge', () => {
    const d: GitGraphData = { kind: 'gitgraph', commands: [
      { kind: 'commit', id: 'A' }, { kind: 'branch', name: 'feature' }, { kind: 'commit', id: 'B' }, { kind: 'branch', name: 'side' },
      { kind: 'commit', id: 'S' }, { kind: 'checkout', name: 'main' }, { kind: 'commit', id: 'C' }, { kind: 'merge', branch: 'feature', id: 'D' },
      { kind: 'checkout', name: 'side' }, { kind: 'cherry-pick', id: 'D', parent: 'C' },
    ] };
    expect(pickError(d)).toBeUndefined();
    const merged = setGitCommandKind(d, 6, 'merge');
    expect(merged.commands[9]).toEqual(d.commands[9]);
    expect(pickError(merged)).toBeUndefined();
  });

  it('finds a commit to pick past an earlier pick whose id a later command settles', () => {
    const d: GitGraphData = { kind: 'gitgraph', commands: [
      { kind: 'commit' }, { kind: 'branch', name: 'feature' }, { kind: 'commit' }, { kind: 'checkout', name: 'main' }, { kind: 'cherry-pick', id: '#2' },
      { kind: 'branch', name: 'side' }, { kind: 'commit', id: 'S' }, { kind: 'checkout', name: 'main' }, { kind: 'commit' }, { kind: 'commit', id: '#0' },
    ] };
    expect(pickError(d)).toBeUndefined();
    const picked = setGitCommandKind(d, 8, 'cherry-pick');
    expect(picked.commands[8]).toEqual({ kind: 'cherry-pick', id: 'S' });
    expect(pickError(picked)).toBeUndefined();
  });

  it('fills a new cherry-pick with a commit given no id, then a cherry-pick, then a merge, where the other branches hold no better', () => {
    const last = (commands: GitGraphData['commands']) => {
      const d = setGitCommandKind({ kind: 'gitgraph', commands }, commands.length - 1, 'cherry-pick');
      expect(pickError(d)).toBeUndefined();
      return d.commands.at(-1);
    };
    const side = [{ kind: 'commit' }, { kind: 'branch', name: 'side' }] as const;
    const main = { kind: 'checkout', name: 'main' } as const;
    expect(last([...side, { kind: 'commit' }, main, { kind: 'commit' }])).toEqual({ kind: 'cherry-pick', id: '#1' });
    expect(last([...side, { kind: 'commit' }, main, { kind: 'commit', id: '#1' }])).toEqual({ kind: 'cherry-pick', id: '#1' });
    expect(last([...side, main, { kind: 'commit' }, { kind: 'checkout', name: 'side' }, { kind: 'cherry-pick', id: '#1' }, main, { kind: 'commit' }]))
      .toEqual({ kind: 'cherry-pick', id: '#2' });
    expect(last([...side, main, { kind: 'commit' }, { kind: 'checkout', name: 'side' }, { kind: 'merge', branch: 'main' }, main, { kind: 'commit' }]))
      .toEqual({ kind: 'cherry-pick', id: '#2', parent: '#0' });
  });

  it('turns a checkout into a branch, and back, under a name that works for the new kind', () => {
    const d: GitGraphData = { kind: 'gitgraph', commands: [
      { kind: 'commit' }, { kind: 'branch', name: 'feature' }, { kind: 'checkout', name: 'main' }, { kind: 'checkout', name: 'feature' },
    ] };
    expect(setGitCommandKind(d, 2, 'branch').commands[2]).toEqual({ kind: 'branch', name: 'branch-2' });
    expect(setGitCommandKind(d, 3, 'branch').commands[3]).toEqual({ kind: 'branch', name: 'branch-2' });
    expect(setGitCommandKind(d, 1, 'checkout').commands[1]).toEqual({ kind: 'checkout', name: 'main' });
    const missing: GitGraphData = { ...d, commands: [{ kind: 'commit' }, { kind: 'checkout', name: 'dev' }] };
    expect(setGitCommandKind(missing, 1, 'branch').commands[1]).toEqual({ kind: 'branch', name: 'dev' });
    const twice: GitGraphData = { ...d, commands: [...d.commands, { kind: 'branch', name: 'feature' }] };
    expect(setGitCommandKind(twice, 4, 'checkout').commands[4]).toEqual({ kind: 'checkout', name: 'feature' });
  });

  it('leaves checkouts and merges on the first branch of a name when a second is renamed', () => {
    const d: GitGraphData = { kind: 'gitgraph', commands: [
      { kind: 'commit' }, { kind: 'branch', name: 'feature' }, { kind: 'commit' }, { kind: 'checkout', name: 'main' },
      { kind: 'branch', name: 'feature' }, { kind: 'checkout', name: 'main' }, { kind: 'merge', branch: 'feature' },
    ] };
    const renamed = setGitCommandField(d, 4, 'name', 'experiment');
    expect(renamed.commands[6]).toEqual({ kind: 'merge', branch: 'feature' });
    expect(replayGitGraph(renamed).error).toBeUndefined();
  });
});
