import { describe, it, expect } from 'vitest';
import { findScopedConflicts } from './conflicts';
import type { Tool } from '../../types';

const bind = (spec: unknown, actionId: string, opts?: unknown) => ({ spec, actionId, ...(opts ? { opts } : {}) });
const entry = (id: string, eligibility: unknown, bindings: unknown[]): Tool => ({ id, eligibility, bindings } as unknown as Tool);
const owners = (c: ReturnType<typeof findScopedConflicts>) => c.map((x) => `${x.ownerIds.join(',')}${x.shadows ? ' shadows' : ''}`);

describe('findScopedConflicts — held tools, walked newest hold first', () => {
  const drag = { kind: 'drag' };
  const held = (id: string, key: string, yields: boolean) =>
    entry(id, { focus: true, offhand: key }, [bind(drag, `${id}.drag`, yields ? { yields: true } : undefined)]);

  it('reports two held tools on one drag when only the first registered yields', () => {
    expect(owners(findScopedConflicts({ registry: [held('a', 'space', true), held('b', 'h', false)] }))).toEqual(['a,b']);
  });

  it('says nothing when both yield', () => {
    expect(findScopedConflicts({ registry: [held('a', 'space', true), held('b', 'h', true)] })).toEqual([]);
  });
});

describe('findScopedConflicts — a tool held on a modifier key', () => {
  const enter = { kind: 'key', key: 'Enter' };
  const action = { id: 'h', label: 'h', scope: 'hotkey', defaultBinding: enter, invoker: { timing: 'immediate', run: () => {} } } as never;

  it('compares its bindings only with that key down, where a hotkey action forbidding it never fires', () => {
    const tool = entry('t', { focus: true, offhand: 'shift' }, [bind(enter, 't.go')]);
    expect(owners(findScopedConflicts({ registry: [tool], actions: [action] }))).toEqual(['h,t shadows']);
  });

  it('still reports one that ties with that key down', () => {
    const tool = entry('t', { focus: true, offhand: 'shift' }, [bind(enter, 't.go')]);
    const shifted = { id: 'h', label: 'h', scope: 'hotkey', defaultBinding: { kind: 'key', key: 'Enter', mods: { shift: 'optional' } }, invoker: { timing: 'immediate', run: () => {} } } as never;
    expect(owners(findScopedConflicts({ registry: [tool], actions: [shifted] }))).toEqual(['t,h']);
  });
});
