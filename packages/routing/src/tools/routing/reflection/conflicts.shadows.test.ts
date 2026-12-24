import { describe, it, expect } from 'vitest';
import { findScopedConflicts } from './conflicts';
import type { Tool } from '../../types';

const tool = (id: string, spec: unknown, eligibility: unknown = { focus: true }): Tool =>
  ({ id, eligibility, bindings: [{ spec, actionId: `${id}.run` }] } as unknown as Tool);
const hotkey = (id: string, spec: unknown) => ({
  id, label: id, scope: 'hotkey', defaultBinding: spec, invoker: { timing: 'immediate', run: () => {} },
} as never);
const shadowsOf = (c: ReturnType<typeof findScopedConflicts>) => c.filter((x) => x.shadows).map((x) => x.ownerIds.join(','));

describe('findScopedConflicts — a hotkey action over a lower tier', () => {
  it('reports it shadowing an ambient tool, as it does a registry one', () => {
    const esc = { kind: 'key', key: 'Escape' };
    expect(shadowsOf(findScopedConflicts({ registry: [], ambient: [tool('esc', esc)], actions: [hotkey('open', esc)] }))).toEqual(['open,esc']);
  });

  it('reports it shadowing an ungated ambient action', () => {
    const esc = { kind: 'key', key: 'Escape' };
    const ambientAction = { id: 'leave', label: 'leave', defaultBinding: esc, invoker: { timing: 'immediate', run: () => {} } } as never;
    expect(shadowsOf(findScopedConflicts({ registry: [], actions: [hotkey('open', esc), ambientAction] }))).toEqual(['open,leave']);
  });

  it('reports an untargeted click over a tool\'s click on `empty`', () => {
    const c = findScopedConflicts({ registry: [tool('t', { kind: 'click', target: 'empty' })], actions: [hotkey('pick', { kind: 'click' })] });
    expect(shadowsOf(c)).toEqual(['pick,t']);
  });

  it('reports a bare key over a tool\'s key with an optional Shift', () => {
    const c = findScopedConflicts({ registry: [tool('t', { kind: 'key', key: 'x', mods: { shift: 'optional' } })], actions: [hotkey('h', { kind: 'key', key: 'x' })] });
    expect(shadowsOf(c)).toEqual(['h,t']);
  });

  it('reports a required Shift over a tool\'s optional one', () => {
    const c = findScopedConflicts({ registry: [tool('t', { kind: 'key', key: 'x', mods: { shift: 'optional' } })], actions: [hotkey('h', { kind: 'key', key: 'x', mods: { shift: true } })] });
    expect(shadowsOf(c)).toEqual(['h,t']);
  });

  it('says nothing where no press meets both', () => {
    const c = findScopedConflicts({
      registry: [tool('t', { kind: 'key', key: 'x', mods: { shift: true } }), tool('u', { kind: 'click', target: 'empty' })],
      actions: [hotkey('h', { kind: 'key', key: 'x' }), hotkey('k', { kind: 'click', target: 'selected-body' })],
    });
    expect(c).toEqual([]);
  });
});

describe('findScopedConflicts — an entry in both registry and ambient', () => {
  it('reports a hotkey action shadowing it once', () => {
    const enter = { kind: 'key', key: 'Enter' };
    const both = tool('t', enter, { focus: true, always: true });
    expect(shadowsOf(findScopedConflicts({ registry: [both], ambient: [both], actions: [hotkey('h', enter)] }))).toEqual(['h,t']);
  });

  it('reports it once with binding overrides in force too', () => {
    const enter = { kind: 'key', key: 'Enter' };
    const both = { ...tool('t', enter, { focus: true, always: true }), bindings: [{ spec: enter, actionId: 't.run' }, { spec: { kind: 'key', key: 'q' }, actionId: 't.other' }] } as never;
    const overrides = new Map([['nothing', null]]) as never;
    expect(shadowsOf(findScopedConflicts({ registry: [both], ambient: [both], actions: [hotkey('h', enter)], overrides }))).toEqual(['h,t']);
  });
});

describe('findScopedConflicts — every shadow between two owners', () => {
  const run = { timing: 'immediate', run: () => {} };
  const bindings = (...specs: unknown[]) => specs.map((spec) => ({ spec }));
  const enter = { kind: 'key', key: 'Enter' };
  const esc = { kind: 'key', key: 'Escape' };

  it('reports each of the action\'s bindings that shadows one of the tool\'s', () => {
    const t = { id: 't', eligibility: { focus: true }, bindings: [{ spec: enter, actionId: 't.go' }, { spec: esc, actionId: 't.stop' }] } as never;
    const h = { id: 'h', label: 'h', scope: 'hotkey', defaultBinding: bindings(enter, esc), invoker: run } as never;
    const c = findScopedConflicts({ registry: [t], actions: [h] });
    expect(c.filter((x) => x.shadows).map((x) => x.arg)).toEqual(['Enter', 'Escape']);
  });

  it('reports a shadow beside a tie already reported between the same two owners', () => {
    const up = { kind: 'wheel', direction: 'up' };
    const t = { id: 't', eligibility: { focus: true, offhand: 'h' }, bindings: [{ spec: enter, actionId: 't.go' }, { spec: up, actionId: 't.zoom' }] } as never;
    const h = { id: 'h', label: 'h', scope: 'hotkey', defaultBinding: bindings(enter, { kind: 'wheel' }), invoker: run } as never;
    const c = findScopedConflicts({ registry: [t], actions: [h] });
    expect(c.map((x) => [x.ownerIds.join(','), x.gesture, x.shadows ?? false])).toEqual([['t,h', 'keyDown', false], ['h,t', 'wheel', true]]);
  });
});

describe('findScopedConflicts — shadows and view-scoped bindings', () => {
  const enter = { kind: 'key', key: 'Enter' };
  const scoped = (id: string, views: unknown) => ({ id, eligibility: { focus: true }, bindings: [{ spec: enter, actionId: `${id}.go`, opts: { views } }] } as never);
  const action = (views?: unknown) => ({
    id: 'h', label: 'h', scope: 'hotkey', invoker: { timing: 'immediate', run: () => {} },
    defaultBinding: [{ spec: enter, ...(views ? { opts: { views } } : {}) }],
  } as never);

  it('says nothing of a global action over a tool binding that names the view, which outranks it there', () => {
    expect(shadowsOf(findScopedConflicts({ registry: [scoped('t', ['detail'])], actions: [action()] }))).toEqual([]);
  });

  it('reports an action naming the view over an unscoped binding', () => {
    expect(shadowsOf(findScopedConflicts({ registry: [tool('t', enter)], actions: [action(['detail'])] }))).toEqual(['h,t']);
  });

  it('says nothing of an action live in no view', () => {
    expect(shadowsOf(findScopedConflicts({ registry: [tool('t', enter)], actions: [action([])] }))).toEqual([]);
  });
});

describe('findScopedConflicts — a `*` arg', () => {
  it('reads a key named `*` as that key, shadowing no other', () => {
    const c = findScopedConflicts({ registry: [tool('t', { kind: 'key', key: 'Enter' })], actions: [hotkey('h', { kind: 'key', key: '*' })] });
    expect(shadowsOf(c)).toEqual([]);
  });

  it('reads a wheel with no direction as every direction', () => {
    const c = findScopedConflicts({ registry: [tool('t', { kind: 'wheel', direction: 'up' })], actions: [hotkey('h', { kind: 'wheel' })] });
    expect(shadowsOf(c)).toEqual(['h,t']);
  });
});

describe('findScopedConflicts — targets one input can hit together', () => {
  const click = (target: string) => ({ kind: 'click', target });
  const shadowed = (tool_: string, action: string) =>
    shadowsOf(findScopedConflicts({ registry: [tool('t', click(tool_))], actions: [hotkey('h', click(action))] }));

  it('reports a click on a kind over one on the selected body', () => {
    expect(shadowed('selected-body', 'kind:rect')).toEqual(['h,t']);
    expect(shadowed('kind:rect:selected', 'kind:rect')).toEqual(['h,t']);
  });

  it('says nothing where no input hits both', () => {
    expect(shadowed('unselected-body', 'kind:rect:selected')).toEqual([]);
    expect(shadowed('empty', 'kind:rect')).toEqual([]);
    expect(shadowed('kind:ellipse', 'kind:rect')).toEqual([]);
    expect(shadowed('affordance:handle:ne', 'affordance:handle:nw')).toEqual([]);
  });

  it('reports a click on an affordance over one on the body or kind beneath it, either way round', () => {
    expect(shadowed('selected-body', 'affordance:handle:se')).toEqual(['h,t']);
    expect(shadowed('kind:rect', 'affordance:handle:se')).toEqual(['h,t']);
    expect(shadowed('empty', 'affordance:handle:se')).toEqual(['h,t']);
    expect(shadowed('affordance:handle:se', 'unselected-body')).toEqual(['h,t']);
  });
});

describe('findScopedConflicts — a modifier role moved to another key', () => {
  it('reads a binding as routing does, taking the role\'s new key from the press', () => {
    const roles = { snap: { label: 'Snap', keys: ['shift'] } };
    const h = {
      id: 'h', label: 'h', scope: 'hotkey', modifierRoles: roles, invoker: { timing: 'ongoing', start: () => ({}) },
      defaultBinding: [{ spec: { kind: 'drag', mods: { shift: 'optional' } }, opts: { roles: { snap: ['alt'] } } }],
    } as never;
    const c = findScopedConflicts({ registry: [tool('t', { kind: 'drag', mods: { alt: true } })], actions: [h] });
    expect(shadowsOf(c)).toEqual(['h,t']);
  });

  it('takes the new key only on the platform routing does, where the binding names mod', () => {
    const h = {
      id: 'h', label: 'h', scope: 'hotkey', modifierRoles: { snap: { label: 'Snap', keys: ['shift'] } },
      invoker: { timing: 'ongoing', start: () => ({}) },
      defaultBinding: [{ spec: { kind: 'drag', mods: { shift: 'optional', mod: false } }, opts: { roles: { snap: ['ctrl'] } } }],
    } as never;
    const under = (mods: object) =>
      shadowsOf(findScopedConflicts({ registry: [tool('t', { kind: 'drag', mods } as never)], actions: [h] }));
    // Ctrl alone is a press apart from mod on a Mac; Win, off one, stays forbidden.
    expect(under({ ctrl: true })).toEqual(['h,t']);
    expect(under({ meta: true })).toEqual([]);
  });
});
