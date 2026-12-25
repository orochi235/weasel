import { describe, expect, it } from 'vitest';
import { containerParents, resolveContainers, type RefusedClaim } from './dataContainers';
import type { DataContainer } from './dataTypes';

const CONTAINERS: DataContainer[] = [
  { id: 'box', role: 'container', members: ['pool', 'l2', 'n', 'inner', 'ghost'] },
  { id: 'inner', role: 'container', members: ['n', 'box'] },
  { id: 'pool', role: 'pool', lanes: [{ id: 'l1', members: ['m'] }] },
  { id: 'other', role: 'pool', lanes: [{ id: 'l2' }] },
];

describe('containerParents', () => {
  it('settles lanes first, passes over pools, lanes, and unknown ids, and tells of a member taken twice and a loop', () => {
    const heard: [string, string, RefusedClaim][] = [];
    const parents = containerParents(CONTAINERS, new Set(['n', 'm']), (id, holder, why) => heard.push([id, holder, why]));
    expect(Object.fromEntries(parents)).toEqual({ l1: 'pool', l2: 'other', n: 'box', inner: 'box', m: 'l1' });
    expect(heard).toEqual([['n', 'inner', 'taken'], ['box', 'inner', 'loop']]);
  });

  it('is the membership resolveContainers draws', () => {
    const { parentOf } = resolveContainers(CONTAINERS, new Set(['n', 'm']), new Set(['n', 'm']));
    expect(parentOf).toEqual(containerParents(CONTAINERS, new Set(['n', 'm'])));
  });
});
