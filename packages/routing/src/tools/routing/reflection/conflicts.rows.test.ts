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

describe('findConflicts — drops whose MIME globs overlap', () => {
  it('flags `image/*` against `image/png`', () => {
    const c = findConflicts([tool('a', [bind({ kind: 'drop', types: ['image/*'] })]), tool('b', [bind({ kind: 'drop', types: ['image/png'] })])]);
    expect(c.map((x) => x.ownerIds.join(','))).toEqual(['a,b']);
  });

  it('does not flag `image/*` against `text/plain`', () => {
    expect(findConflicts([tool('a', [bind({ kind: 'drop', types: ['image/*'] })]), tool('b', [bind({ kind: 'drop', types: ['text/plain'] })])])).toEqual([]);
  });

  it('flags a `*` glob against an untyped drop', () => {
    expect(findConflicts([tool('a', [bind({ kind: 'drop', types: ['*'] })]), tool('b', [bind({ kind: 'drop' })])])).toHaveLength(1);
  });
});

describe('findScopedConflicts — rules belong to actions, not ids', () => {
  it('reads a tool sharing an action\'s id as always eligible', () => {
    const escape = { kind: 'key', key: 'Escape' };
    const c = findScopedConflicts({
      registry: [],
      ambient: [tool('text', [bind(escape, 'text.exit')]), tool('b', [bind(escape, 'b.exit')])],
      actions: [action('text', { kind: 'key', key: 'T' }, { mode: 'review' })],
      modes: [activeModeOf(mode('focus'))],
    });
    expect(c.map((x) => x.ownerIds.join(','))).toEqual(['text,b']);
  });
});

describe('findScopedConflicts — one report per set of bindings', () => {
  const escape = { kind: 'key', key: 'Escape' };
  const modes = [activeModeOf(mode('m1')), activeModeOf(mode('m2'))];

  it('reports two ties that share one spec object but no binding', () => {
    const c = findScopedConflicts({
      registry: [],
      actions: [action('a', escape, { mode: 'm1' }), action('b', escape, { mode: 'm1' }), action('c', escape, { mode: 'm2' }), action('d', escape, { mode: 'm2' })],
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

  it('flags a click on a kind against one on an affordance of equal rank, which one press over a handle hits', () => {
    const c = findConflicts([tool('a', [bind(click('kind:rect'))]), tool('b', [bind(click('affordance:handle:nw'))])]);
    expect(c.map((x) => x.ownerIds.join(','))).toEqual(['a,b']);
  });

  it('says nothing of two bodies or two kinds no press hits together', () => {
    expect(findConflicts([tool('a', [bind(click('empty'))]), tool('b', [bind(click('selected-body'))])])).toEqual([]);
    expect(findConflicts([tool('a', [bind(click('kind:rect'))]), tool('b', [bind(click('kind:ellipse'))])])).toEqual([]);
  });
});
