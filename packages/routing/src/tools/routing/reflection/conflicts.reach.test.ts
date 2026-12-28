import { describe, it, expect } from 'vitest';
import { findScopedConflicts } from './conflicts';
import { activeModeOf, type ModeDefinition } from '@weasel-js/modes';
import type { Tool } from '../../types';
import { resolveBindingOverrides } from '../../../interactions/actions/bindingOverrides';
import { buildToolOffhandBindings, createToolOffhandAction } from '../../../interactions/actions/toolOffhand';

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

  it('does not put two tools with the same single hold key in one drag tie', () => {
    const registry = [held('a', 'space', false), held('b', 'Space', false)];
    expect(findScopedConflicts({ registry })).toEqual([]);
    const overrides = resolveBindingOverrides([{ 'tool.offhand.b': { kind: 'keyHeld', key: [' ', 'h'] } }]);
    expect(owners(findScopedConflicts({ registry, overrides }))).toEqual(['a,b']);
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

  it('still reports one that ties with that key down, and the shadow on the bare press the tie never covers', () => {
    const tool = entry('t', { focus: true, offhand: 'shift' }, [bind(enter, 't.go')]);
    const shifted = { id: 'h', label: 'h', scope: 'hotkey', defaultBinding: { kind: 'key', key: 'Enter', mods: { shift: 'optional' } }, invoker: { timing: 'immediate', run: () => {} } } as never;
    expect(owners(findScopedConflicts({ registry: [tool], actions: [shifted] }))).toEqual(['t,h', 'h,t shadows']);
  });

  it('reports a drag shadowed on the bare press beside its tie on Shift', () => {
    const tool = entry('t', { focus: true, offhand: 'shift' }, [bind({ kind: 'drag', mods: { shift: 'optional' } }, 't.drag')]);
    const drag = { id: 'h', label: 'h', scope: 'hotkey', defaultBinding: { kind: 'drag', mods: { shift: 'optional' } }, invoker: { timing: 'ongoing', start: () => ({}) } } as never;
    expect(owners(findScopedConflicts({ registry: [tool], actions: [drag] }))).toEqual(['t,h', 'h,t shadows']);
  });
});

describe('findScopedConflicts — capability-gated tools', () => {
  const mode = (id: string, allows: string[]) => activeModeOf({ id, kind: 'soft', allows, scoping: false } as ModeDefinition);
  const tool = (id: string, capabilities: string[], key: string) =>
    entry(id, { focus: true, offhand: key, capabilities }, [bind({ kind: 'drag' }, `${id}.drag`)]);

  it('says nothing of two whose capabilities no one mode allows together', () => {
    const c = findScopedConflicts({ registry: [tool('pen', ['path.create'], 'p'), tool('hand', ['node.select'], 'h')], modes: [mode('ink', ['path.create']), mode('look', ['node.select'])] });
    expect(c).toEqual([]);
  });

  it('reports them where a mode allows both', () => {
    const c = findScopedConflicts({ registry: [tool('pen', ['path.create'], 'p'), tool('hand', ['node.select'], 'h')], modes: [mode('all', ['path.create', 'node.select'])] });
    expect(owners(c)).toEqual(['pen,hand']);
  });

  it('reads the tags an offhand binding carries for its tool, as dispatch skips one the mode refuses', () => {
    const offhand = createToolOffhandAction(buildToolOffhandBindings([
      { toolId: 'pen', key: ' ', capabilities: ['path.create'] },
      { toolId: 'hand', key: ' ', capabilities: ['node.select'] },
    ]));
    const apart = [mode('ink', ['path.create']), mode('look', ['node.select'])];
    expect(findScopedConflicts({ registry: [], actions: [offhand], modes: apart })).toEqual([]);
    expect(owners(findScopedConflicts({ registry: [], actions: [offhand], modes: [mode('all', ['path.create', 'node.select'])] })))
      .toEqual(['tool.offhand,tool.offhand']);
  });
});

describe('findScopedConflicts — claimed entries', () => {
  const layer = (id: string, claimed: unknown) => entry(id, { claimed }, [bind({ kind: 'drag' }, `${id}.drag`)]);

  it('says nothing of two that claim no affordance in common, since a hit has one owner', () => {
    expect(findScopedConflicts({ registry: [], ambient: [layer('a', true), layer('b', true)] })).toEqual([]);
  });

  it('reports two that claim one owner', () => {
    expect(owners(findScopedConflicts({ registry: [], ambient: [layer('a', ['handles']), layer('b', ['handles'])] }))).toEqual(['a,b']);
  });

  it('reports one beside an always-on entry', () => {
    const always = entry('c', { always: true }, [bind({ kind: 'drag' }, 'c.drag')]);
    expect(owners(findScopedConflicts({ registry: [], ambient: [layer('a', true), always] }))).toEqual(['a,c']);
  });

  it('leaves out its key bindings, which input hitting no affordance never reaches', () => {
    const enter = { kind: 'key', key: 'Enter' };
    const claimOnly = entry('a', { claimed: true }, [bind(enter, 'a.go')]);
    const always = entry('c', { always: true }, [bind(enter, 'c.go')]);
    const action = { id: 'h', label: 'h', scope: 'hotkey', defaultBinding: enter, invoker: { timing: 'immediate', run: () => {} } } as never;
    expect(owners(findScopedConflicts({ registry: [], ambient: [claimOnly, always], actions: [action] }))).toEqual(['h,c shadows']);
  });

  it('keeps them for an entry live as the active tool too', () => {
    const enter = { kind: 'key', key: 'Enter' };
    const tool = entry('a', { claimed: true, focus: true }, [bind(enter, 'a.go'), bind(enter, 'a.other')]);
    expect(owners(findScopedConflicts({ registry: [tool] }))).toEqual(['a,a']);
  });
});

describe('findScopedConflicts — held entries read as dispatch reads them', () => {
  const run = { timing: 'ongoing', start: () => ({}) };
  const hotkeyDrag = { id: 'h', label: 'h', scope: 'hotkey', defaultBinding: { kind: 'drag', mods: { shift: 'optional', alt: 'optional' } }, invoker: run } as never;

  it('moves a modifier role after the hold admits its key, as walk.ts does', () => {
    const act = { id: 'act', label: 'act', modifierRoles: { snap: { label: 'Snap', keys: ['shift'] } }, invoker: run } as never;
    const tool = entry('t', { focus: true, offhand: 'shift' }, [bind({ kind: 'drag' }, 'act', { roles: { snap: ['alt'] } })]);
    const c = findScopedConflicts({ registry: [tool], actions: [act, hotkeyDrag] });
    // Active, the tool's bare drag is the hotkey action's first: a press the held tie never covers.
    expect(owners(c)).toEqual(['t,h', 'h,t shadows']);
    expect(c[0]!.modifiers).toEqual({ shift: 'optional', alt: 'optional' });
  });

  it('holds an ambient entry with an offhand trigger too', () => {
    const ambient = entry('a', { always: true, offhand: 'space' }, [bind({ kind: 'drag', mods: { shift: 'optional', alt: 'optional' } }, 'a.drag')]);
    expect(owners(findScopedConflicts({ registry: [], ambient: [ambient], actions: [hotkeyDrag] }))).toContain('a,h');
  });

  it('holds no entry whose offhand binding an override unbinds', () => {
    const one = entry('a', { focus: true, offhand: 'space' }, [bind({ kind: 'drag' }, 'a.drag')]);
    const two = entry('b', { focus: true, offhand: 'h' }, [bind({ kind: 'drag' }, 'b.drag')]);
    const overrides = resolveBindingOverrides([{ 'tool.offhand.a': null }]);
    expect(owners(findScopedConflicts({ registry: [one, two] }))).toEqual(['a,b']);
    expect(findScopedConflicts({ registry: [one, two], overrides })).toEqual([]);
  });
});
