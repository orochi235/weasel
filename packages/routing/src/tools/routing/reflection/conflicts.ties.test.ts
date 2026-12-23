import { describe, it, expect } from 'vitest';
import { findConflicts, findScopedConflicts } from './conflicts';
import { activeModeOf } from '@weasel-js/modes';
import { phasesTie } from './conflictKeys';
import type { RegistryEntry } from './registry';
import type { Tool } from '../../types';

const tool = (id: string, views: string[]) =>
  ({ id, bindings: [{ spec: { kind: 'key', key: 'k' }, actionId: id, opts: { views } }] }) as unknown as Tool;

describe('findConflicts: one bucket holding separate ties', () => {
  it('reports each set of bindings that tie with each other, not one conflict naming all', () => {
    const c = findConflicts([tool('a', ['x']), tool('b', ['x']), tool('c', ['y']), tool('d', ['y'])]);
    expect(c.map((x) => x.ownerIds)).toEqual([['a', 'b'], ['c', 'd']]);
  });

  it('reports each pair of a chain of ties, never naming two that do not tie', () => {
    const c = findConflicts([tool('a', ['x']), tool('b', ['x', 'y']), tool('c', ['y'])]);
    expect(c.map((x) => x.ownerIds)).toEqual([['a', 'b'], ['b', 'c']]);
  });

  it('reports three bindings whose views overlap only pairwise as three pairs, since no view routes to all three', () => {
    const c = findConflicts([tool('a', ['main', 'detail']), tool('b', ['detail', 'preview']), tool('c', ['preview', 'main'])]);
    expect(c.map((x) => x.ownerIds.join(',')).sort()).toEqual(['a,b', 'a,c', 'b,c']);
  });

  it('reports three bindings sharing one view as one conflict', () => {
    const c = findConflicts([tool('a', ['main', 'detail']), tool('b', ['main', 'preview']), tool('c', ['main'])]);
    expect(c.map((x) => x.ownerIds)).toEqual([['a', 'b', 'c']]);
  });
});

describe('findScopedConflicts: one bucket across modes', () => {
  const run = { timing: 'immediate', run: () => {} };
  const gated = (id: string, ...modes: string[]) =>
    ({ id, label: id, defaultBinding: { kind: 'key', key: 'k' }, eligible: { any: modes.map((mode) => ({ mode })) }, invoker: run }) as never;
  const modes = ['x', 'y', 'z'].map((id) => activeModeOf({ id, allows: [] } as never));

  it('reports three actions whose modes overlap only pairwise as three pairs', () => {
    const c = findScopedConflicts({ registry: [], actions: [gated('a', 'x', 'y'), gated('b', 'y', 'z'), gated('c', 'z', 'x')], modes });
    expect(c.map((x) => x.ownerIds.join(',')).sort()).toEqual(['a,b', 'a,c', 'b,c']);
  });

  it('reports three actions live in one mode as one conflict', () => {
    const c = findScopedConflicts({ registry: [], actions: [gated('a', 'x', 'y'), gated('b', 'x', 'z'), gated('c', 'x')], modes });
    expect(c.map((x) => x.ownerIds)).toEqual([['a', 'b', 'c']]);
  });
});

describe('findConflicts: phases naming many channels', () => {
  const phased = (id: string, phase: unknown) =>
    ({ id, bindings: [{ spec: { kind: 'key', key: 'k', phase }, actionId: id }] }) as unknown as Tool;

  it('ties two bindings with the same phase list however many channels it names', () => {
    const phase = Array.from({ length: 29 }, (_, i) => ({ channel: `c${i}`, phase: 'engaged' }));
    expect(findConflicts([phased('a', phase), phased('b', phase)]).map((x) => x.ownerIds)).toEqual([['a', 'b']]);
  });

  it('ties two phases only where one engagement state meets both', () => {
    const entry = (ownerId: string, phase: unknown) => ({ ownerId, spec: { kind: 'key', key: 'k', phase } }) as unknown as RegistryEntry;
    const x = (phase: string) => [{ channel: 'x', phase }];
    const anyCh = (phase: string) => [{ channel: '*', phase }];
    expect(phasesTie(entry('a', x('engaged')), entry('b', x('initial')))).toBe(false);
    expect(phasesTie(entry('a', x('engaged')), entry('b', [...x('initial'), ...anyCh('engaged')]))).toBe(true);
    expect(phasesTie(entry('a', anyCh('initial')), entry('b', 'engaged'))).toBe(false);
    expect(phasesTie(entry('a', anyCh('engaged')), entry('b', 'initial'))).toBe(true);
    expect(phasesTie(entry('a', 'engaged'), entry('a', [{ channel: 'a', phase: 'initial' }]))).toBe(false);
    expect(phasesTie(entry('a', anyCh('initial')), entry('b', anyCh('engaged')))).toBe(false);
    expect(phasesTie(entry('a', []), entry('b', x('*')))).toBe(true);
  });
});
