import { describe, expect, it } from 'vitest';
import { describePresets } from '@weasel-js/core';
import type { PresetDescription } from '@weasel-js/prefs-schema';
import * as corePresets from '@weasel-js/core/presets';
import { FEATURE_PRESETS } from '@weasel-js/editing';
import { addNode, aliasNodes, BUNDLE_LINKS, bundleLoads, bundleProblems, bundleTree, copyNodes, nodeAt, removeNodes, renameBundle } from '@weasel-js/prefs/edit';

const d = (id: string, more: Partial<PresetDescription> = {}): PresetDescription =>
  ({ id, label: id, package: 'pkg', atom: false, actions: [], tools: [], includes: [], ...more });

describe('bundleProblems', () => {
  it("finds nothing wrong with the kit's presets as they stand", () => {
    const kit = describePresets({ '@weasel-js/core': [corePresets.view, corePresets.viewTools], '@weasel-js/editing': Object.values(FEATURE_PRESETS) });
    expect(bundleProblems(bundleTree(kit))).toEqual(new Map());
  });

  it('leaves an atom two bundles include, as it leaves a bundle two include', () => {
    const tree = bundleTree([
      d('base', { atom: true }), d('inner'), d('a', { includes: ['base', 'inner'] }), d('b', { includes: ['base', 'inner'] }),
      d('top', { includes: ['a', 'b'] }),
    ]);
    expect(bundleProblems(tree)).toEqual(new Map());
  });

  it('marks a bundle that includes itself, and the link that closes the loop', () => {
    const tree = bundleTree([d('a'), d('b', { includes: ['a'] })]);
    const looped = aliasNodes(tree, ['pkg/b'], { parentPath: 'pkg/a', index: 0 }, BUNDLE_LINKS).root;
    const problems = bundleProblems(looped);
    expect(problems.get('pkg/a')).toEqual({ cycle: true });
    expect(problems.get('pkg/b')).toEqual({ cycle: true });
    expect(problems.get('pkg/a/b')).toEqual({ cycle: true });
    expect(problems.get('pkg/b/a')).toEqual({ cycle: true });
  });

  it('marks an atom whose includes close a loop back to the bundle holding it', () => {
    const tree = bundleTree([d('at', { atom: true, includes: ['draw'] }), d('draw')]);
    const looped = copyNodes(tree, ['pkg/at'], { parentPath: 'pkg/draw', index: 0 }).root;
    const problems = bundleProblems(looped);
    expect(problems.get('pkg/draw')).toEqual({ cycle: true });
    expect(problems.get('pkg/draw/at')).toEqual({ cycle: true });
  });

  it('keeps a cycle on the copy that closes it, where a copy still shares its original\'s id', () => {
    const tree = bundleTree([d('a', { actions: ['x'] })]);
    const copied = copyNodes(tree, ['pkg/a'], { parentPath: 'pkg', index: 1 }).root;
    const looped = aliasNodes(copied, ['pkg/a2'], { parentPath: 'pkg/a2', index: 0 }, BUNDLE_LINKS).root;
    const problems = bundleProblems(looped);
    expect(problems.get('pkg/a2')).toMatchObject({ cycle: true });
    expect(problems.get('pkg/a')?.cycle).toBeUndefined();
    expect(problems.get('pkg/a')?.sameId).toBeDefined();
  });

  it('keeps what an atom row loads when a bundle is renamed to the atom\'s id, which is taken', () => {
    const tree = bundleTree([d('resize', { atom: true, actions: ['r'] }), d('top', { includes: ['resize'] }), d('other', { actions: ['o'] })]);
    const renamed = renameBundle(tree, 'pkg/other', 'resize');
    expect(nodeAt(renamed, 'pkg/resize2')).toBeDefined();
    expect(bundleLoads(renamed, 'top').names).toEqual(['atom:resize', 'action:r']);
  });

  it('marks two bundles in different packages that hold one id', () => {
    const tree = addNode(bundleTree([d('a', { package: 'p' }), d('b', { package: 'q' })]), 'q', 'a', { name: 'New bundle', description: '', children: {} });
    const problems = bundleProblems(tree);
    expect(problems.get('p/a')?.sameId).toBe('A bundle in q has the id a too');
    expect(problems.get('q/a')?.sameId).toBe('A bundle in p has the id a too');
    expect(problems.get('q/b')).toBeUndefined();
  });

  it('marks an id two bundles name where one bundle loads both, and not where none does', () => {
    const apart = bundleTree([d('a', { actions: ['x'] }), d('b', { actions: ['y'] })]);
    const both = copyNodes(apart, ['pkg/a/x'], { parentPath: 'pkg/b', index: 0 }).root;
    expect(bundleProblems(both).size).toBe(0);
    const together = bundleTree([d('a', { actions: ['x'] }), d('b', { actions: ['x'] }), d('top', { includes: ['a', 'b'] })]);
    const problems = bundleProblems(together);
    expect(problems.get('pkg/a/x')?.twice).toMatch(/a and b both name it, and top loads them together/);
    expect(problems.get('pkg/b/x')?.twice).toBeDefined();
  });

  it('leaves a bundle naming an id two others clash over, where nothing loads it with them', () => {
    const tree = bundleTree([d('a', { actions: ['x'] }), d('b', { actions: ['x'] }), d('top', { includes: ['a', 'b'] }), d('w', { actions: ['x'] })]);
    const problems = bundleProblems(tree);
    expect(problems.get('pkg/a/x')?.twice).toBeDefined();
    expect(problems.get('pkg/w/x')).toBeUndefined();
  });

  it('marks an atom whose nested atom names what the bundle holding it names', () => {
    const tree = bundleTree([d('c', { atom: true, actions: ['x'] }), d('b', { atom: true, includes: ['c'] }), d('a', { actions: ['x'], includes: ['b'] })]);
    const problems = bundleProblems(tree);
    expect(problems.get('pkg/a/x')?.twice).toBeDefined();
    expect(problems.get('pkg/a/b')?.twice).toMatch(/a and c both name it/);
  });

  it("marks an atom whose own action a bundle loaded with it names", () => {
    const tree = bundleTree([d('resize', { atom: true, actions: ['resize'] }), d('top', { actions: ['resize'], includes: ['resize'] })]);
    const problems = bundleProblems(tree);
    expect(problems.get('pkg/top/resize')?.twice).toBeDefined();
    expect(problems.get('pkg/top/resize2')?.twice).toBeDefined();
  });
});

describe('bundleLoads', () => {
  it('gathers what a bundle reaches through its includes and its atoms', () => {
    const tree = bundleTree([d('atom', { atom: true, actions: ['z'] }), d('inner', { actions: ['y'] }), d('top', { actions: ['x'], includes: ['inner', 'atom'] })]);
    expect(bundleLoads(tree, 'top')).toEqual({ holders: ['top', 'inner', 'atom'], names: ['atom:atom', 'action:x', 'action:y', 'action:z'] });
  });

  it('keeps an atom reached only through another atom once its last row is removed', () => {
    const tree = bundleTree([d('second', { atom: true, actions: ['s'] }), d('first', { atom: true, includes: ['second'] }), d('b', { includes: ['first', 'second'] })]);
    const loads = bundleLoads(removeNodes(tree, ['pkg/b/second']), 'b');
    expect(loads.holders).toEqual(['b', 'first', 'second']);
    expect(loads.names).toContain('action:s');
  });

  it('follows an atom\'s include of a bundle to the id that bundle was renamed to', () => {
    const tree = bundleTree([d('c', { actions: ['x'] }), d('atom', { atom: true, includes: ['c'] }), d('a', { includes: ['atom'] })]);
    const loads = bundleLoads(renameBundle(tree, 'pkg/c', 'd'), 'a');
    expect(loads.holders).toEqual(['a', 'atom', 'd']);
    expect(loads.names).toContain('action:x');
  });
});
