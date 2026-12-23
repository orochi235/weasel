import { describe, it, expect } from 'vitest';
import { activeModeOf, type ModeDefinition } from '@weasel-js/modes';
import { findConflicts, findScopedConflicts } from './conflicts';
import type { Tool } from '../../types';

const tool = (id: string, bindings: unknown[]): Tool => ({ id, bindings } as unknown as Tool);
const bind = (spec: unknown, actionId = 'x', opts?: unknown) => ({ spec, actionId, ...(opts ? { opts } : {}) });
const action = (id: string, spec: unknown, eligible?: unknown) => ({
  id, label: id, defaultBinding: spec, ...(eligible ? { eligible } : {}),
  invoker: { timing: 'immediate', run: () => {} },
} as never);
const mode = (id: string): ModeDefinition => ({ id, kind: 'soft', allows: [], scoping: false });

describe('findConflicts — duplicated `mod` bindings', () => {
  it('flags one binding declared twice with `mod`, as it does with `ctrl`', () => {
    const spec = { kind: 'key', key: 'z', mods: { mod: true } };
    expect(findConflicts([tool('a', [bind(spec, 'undo'), bind(spec, 'undo')])])).toHaveLength(1);
  });

  it('still folds a `mod` copy against a `ctrl` copy of one binding', () => {
    const c = findConflicts([tool('a', [bind({ kind: 'wheel', mods: { mod: true } }, 'zoom'), bind({ kind: 'wheel', mods: { ctrl: true } }, 'zoom')])]);
    expect(c).toEqual([]);
  });
});

describe('findConflicts — drops one event can pass both of', () => {
  it('flags `image/*` against `image/png`', () => {
    const c = findConflicts([tool('a', [bind({ kind: 'drop', types: ['image/*'] })]), tool('b', [bind({ kind: 'drop', types: ['image/png'] })])]);
    expect(c.map((x) => x.ownerIds.join(','))).toEqual(['a,b']);
  });

  it('flags `image/png` against `image/jpeg`, which a drop of one of each passes', () => {
    const c = findConflicts([tool('a', [bind({ kind: 'drop', types: ['image/png'] })]), tool('b', [bind({ kind: 'drop', types: ['image/jpeg'] })])]);
    expect(c.map((x) => x.ownerIds.join(','))).toEqual(['a,b']);
  });

  it('flags pastes of disjoint types, which a clipboard holding both passes', () => {
    const c = findConflicts([tool('a', [bind({ kind: 'paste', types: ['image/*'] })]), tool('b', [bind({ kind: 'paste', types: ['text/plain'] })])]);
    expect(c).toHaveLength(1);
  });

  it('flags a `*` glob against an untyped drop', () => {
    expect(findConflicts([tool('a', [bind({ kind: 'drop', types: ['*'] })]), tool('b', [bind({ kind: 'drop' })])])).toHaveLength(1);
  });
});

describe('findConflicts — a carry brings one item', () => {
  it('leaves carries of disjoint types apart, since no one item passes both', () => {
    const c = findConflicts([tool('a', [bind({ kind: 'carry', types: ['image/png'] })]), tool('b', [bind({ kind: 'carry', types: ['text/plain'] })])]);
    expect(c).toEqual([]);
  });

  it('flags carries one type passes both of', () => {
    const c = findConflicts([tool('a', [bind({ kind: 'carry', types: ['image/*'] })]), tool('b', [bind({ kind: 'carry', types: ['text/plain', 'image/png'] })])]);
    expect(c.map((x) => x.ownerIds.join(','))).toEqual(['a,b']);
  });
});

describe('findScopedConflicts — rules belong to actions, not ids', () => {
  it('reads a tool sharing an action\'s id as always eligible', () => {
    const esc = { kind: 'key', key: 'Escape' };
    const c = findScopedConflicts({
      registry: [],
      ambient: [tool('text', [bind(esc, 'text.exit')]), tool('b', [bind(esc, 'b.exit')])],
      actions: [action('text', { kind: 'key', key: 'T' }, { mode: 'review' })],
      modes: [activeModeOf(mode('focus'))],
    });
    expect(c.map((x) => x.ownerIds.join(','))).toEqual(['text,b']);
  });
});

describe('findScopedConflicts — a binding is ruled by the action it fires', () => {
  const esc = { kind: 'key', key: 'Escape' };
  const modes = [activeModeOf(mode('m1')), activeModeOf(mode('m2'))];
  const actions = [action('m1.exit', { kind: 'key', key: 'F1' }, { mode: 'm1' }), action('m2.exit', { kind: 'key', key: 'F2' }, { mode: 'm2' })];

  it('does not flag a tool binding one key to two actions no mode lets hold together', () => {
    const t = tool('t', [bind(esc, 'm1.exit'), bind(esc, 'm2.exit')]);
    expect(findScopedConflicts({ registry: [t], actions, modes })).toEqual([]);
  });

  it('flags a tool binding one key to two actions one mode lets hold together', () => {
    const both = [action('a.exit', { kind: 'key', key: 'F1' }, { mode: 'm1' }), action('b.exit', { kind: 'key', key: 'F2' }, { mode: 'm1' })];
    const t = tool('t', [bind(esc, 'a.exit'), bind(esc, 'b.exit')]);
    expect(findScopedConflicts({ registry: [t], actions: both, modes }).map((x) => x.ownerIds.join(','))).toEqual(['t,t']);
  });

  it('does not flag a gated action\'s binding against an ungated one of its tier, which it outranks', () => {
    const t = tool('t', [bind(esc, 'm1.exit'), bind(esc, 'plain')]);
    expect(findScopedConflicts({ registry: [t], actions, modes })).toEqual([]);
  });

  it('flags an ambient tool\'s binding of a gated action against that action\'s own', () => {
    const own = [action('a.exit', esc, { mode: 'm1' })];
    const c = findScopedConflicts({ registry: [], ambient: [tool('t', [bind(esc, 'b.exit')])], actions: [...own, action('b.exit', { kind: 'key', key: 'F2' }, { mode: 'm1' })], modes });
    expect(c.map((x) => x.ownerIds.join(','))).toEqual(['t,a.exit']);
  });
});

describe('findScopedConflicts — one report per set of bindings', () => {
  const esc = { kind: 'key', key: 'Escape' };
  const modes = [activeModeOf(mode('m1')), activeModeOf(mode('m2'))];

  it('reports two ties that share one spec object but no binding', () => {
    const c = findScopedConflicts({
      registry: [],
      actions: [action('a', esc, { mode: 'm1' }), action('b', esc, { mode: 'm1' }), action('c', esc, { mode: 'm2' }), action('d', esc, { mode: 'm2' })],
      modes,
    });
    expect(c.map((x) => x.ownerIds.join(','))).toEqual(['a,b', 'c,d']);
  });
});

describe('findConflicts — the press a conflict names', () => {
  it('names the key two bindings share, not the first binding\'s whole list', () => {
    const c = findConflicts([tool('a', [bind({ kind: 'key', key: ['Delete', 'Backspace'] })]), tool('b', [bind({ kind: 'key', key: 'Backspace' })])]);
    expect(c.map((x) => x.arg)).toEqual(['Backspace']);
  });
});

describe('findConflicts — one binding copied on both platforms', () => {
  it('flags bare K beside Mod-optional K for one action and params, which tie on both platforms', () => {
    const c = findConflicts([tool('a', [bind({ kind: 'key', key: 'k' }, 'go'), bind({ kind: 'key', key: 'k', mods: { mod: 'optional' } }, 'go')])]);
    expect(c.map((x) => x.ownerIds.join(','))).toEqual(['a,a']);
  });
});

describe('findConflicts — targets of different forms', () => {
  const click = (target: string) => ({ kind: 'click', target });

  it('says nothing of a kind against an affordance of equal rank, whose claim only dispatch knows', () => {
    expect(findConflicts([tool('a', [bind(click('kind:rect'))]), tool('b', [bind(click('affordance:handle:nw'))])])).toEqual([]);
  });
});
