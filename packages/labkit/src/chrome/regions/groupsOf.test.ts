import { describe, expect, it } from 'vitest';
import type { ContributionBase } from '../types';
import { groupsOf, inLayoutOrder } from './groupsOf';

const c = (id: string, over: Partial<ContributionBase> = {}): ContributionBase => ({ id, ...over });

describe('groupsOf', () => {
  it('pushes a group to the far end when a later member asks', () => {
    const groups = groupsOf([
      c('loupe', { group: 'view' }),
      c('grid', { group: 'view', end: true }),
    ]);
    expect(groups.map((g) => [g.key, g.end])).toEqual([['view', true]]);
  });

  it('keeps a group at the far end when a later member leaves end unset', () => {
    const groups = groupsOf([
      c('export', { group: 'trial', end: true }),
      c('share', { group: 'trial' }),
    ]);
    expect(groups.map((g) => [g.key, g.end])).toEqual([['trial', true]]);
  });

  it('lays a start-marked entry ahead of a group none of whose members is marked so', () => {
    const ids = inLayoutOrder([
      c('pen', { group: 'tools' }),
      c('solo', { start: true }),
      c('brush', { group: 'tools' }),
    ]).map((e) => e.id);
    expect(ids).toEqual(['solo', 'pen', 'brush']);
  });

  it('leads with a group that has both a start and an end member', () => {
    const ids = inLayoutOrder([
      c('a'),
      c('near', { group: 'near-end' }),
      c('x', { group: 'both', start: true }),
      c('y', { group: 'both', end: true }),
      c('far', { end: true }),
    ]).map((e) => e.id);
    expect(ids).toEqual(['x', 'y', 'a', 'near', 'far']);
  });
});
