import { describe, it, expect, vi } from 'vitest';
import { key } from '@weasel-js/gestures';
import { createDispatcher } from '../dispatcher/dispatcher';
import { makeCtx, makeRegistry } from '../dispatcher/testing/dispatcherStubs';
import type { InputEvent } from '../dispatcher/routes/matcher';
import type { Contribution } from '../../contributions/types';
import { ActionsNode } from './ActionsProvider';
import type { Action } from './action';
import { bindingId, resolveBindingOverrides } from './bindingOverrides';
import { actionShortcuts } from './actionShortcuts';

const press = (k: string): InputEvent => ({
  kind: 'key', key: k, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false,
});

describe('bindingId', () => {
  it("derives an id from the owner and the position, an entry's with # and an action's with @", () => {
    expect(bindingId({ spec: key('A'), actionId: 'act' }, 'loupe', 2)).toBe('loupe#2');
    expect(bindingId({ spec: key('A'), actionId: 'act' }, null, 0)).toBe('act@0');
  });

  it('takes a declared id over the derived one', () => {
    expect(bindingId({ spec: key('A'), actionId: 'act', opts: { id: 'loupe.zoom' } }, 'loupe', 2)).toBe('loupe.zoom');
  });
});

describe('resolveBindingOverrides', () => {
  it('reads route strings and specs, keeps null, and lets a later map win per id', () => {
    const resolved = resolveBindingOverrides([
      { a: '[*:*] keyDown(=) +mod', b: key('B') },
      { b: null },
    ]);
    expect(resolved.get('a')).toEqual(key('Mod+='));
    expect(resolved.get('b')).toBeNull();
  });

  it('skips a route that does not parse, with a warning, rather than throwing', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const resolved = resolveBindingOverrides([{ bad: '[*:*] keyDown(*)', good: key('G') }]);
    expect(resolved.has('bad')).toBe(false);
    expect(resolved.get('good')).toEqual(key('G'));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('"bad"'));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("Pass a route such as '[*:*] keyDown(z) +mod'"));
    warn.mockRestore();
  });

  it('names key() in the warning when the string is a shortcut', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(resolveBindingOverrides([{ undo: 'Mod+Z' }]).has('undo')).toBe(false);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("pass key('Mod+Z')"));
    warn.mockRestore();
  });

  it('warns once for an override that does not parse, however often the tree changes', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const root = new ActionsNode(null, true, () => null);
    const canvas = new ActionsNode(root, false, () => null);
    canvas.mount();
    root.registry.overrideBindings({ 'test.once.key': 'Mod+Q' });
    for (let i = 0; i < 3; i++) {
      root.registry.mute('test.other')();
      root.registry.bindingOverrides();
      canvas.registry.bindingOverrides();
    }
    expect(warn.mock.calls.filter(([m]) => String(m).includes('"test.once.key"'))).toHaveLength(1);
    warn.mockRestore();
  });
});

describe('the dispatcher under overrides', () => {
  const run = vi.fn();
  const zoom: Action = {
    id: 'zoom', label: 'Zoom',
    defaultBinding: [{ spec: key('2'), opts: { id: 'zoom.key' } }],
    invoker: { timing: 'immediate', run },
  };

  it("moves an action's own binding, as the registry lists it", () => {
    run.mockClear();
    const { registry } = new ActionsNode(null, true, () => null);
    registry.register(zoom);
    registry.overrideBindings({ 'zoom.key': key('=') });
    expect(actionShortcuts(registry.list()[0]!).map((s) => s.key)).toEqual(['=']);
    const d = createDispatcher();
    const ctx = makeCtx({ actions: registry });
    expect(d.handleInput(press('2'), ctx)).toBe('unhandled');
    expect(d.handleInput(press('='), ctx)).toBe('handled');
    expect(run).toHaveBeenCalledOnce();
  });

  it("moves a contribution's binding and removes another", () => {
    run.mockClear();
    const entry: Contribution<never> = {
      id: 'loupe',
      eligibility: { always: true },
      bindings: [
        { spec: key('3'), actionId: 'zoom' },
        { spec: key('4'), actionId: 'zoom' },
      ],
    };
    const d = createDispatcher();
    const ctx = makeCtx({
      actions: makeRegistry([{ ...zoom, defaultBinding: undefined }]),
      entriesById: new Map([['loupe', entry]]),
      bindingOverrides: () => resolveBindingOverrides([{ 'loupe#0': key('5'), 'loupe#1': null }]),
    });
    expect(d.handleInput(press('3'), ctx)).toBe('unhandled');
    expect(d.handleInput(press('4'), ctx)).toBe('unhandled');
    expect(d.handleInput(press('5'), ctx)).toBe('handled');
  });

  it('keeps an entry and an action of one id apart', () => {
    run.mockClear();
    const own: Action = { id: 'x', label: 'X', defaultBinding: key('1'), invoker: { timing: 'immediate', run } };
    const entry: Contribution<never> = {
      id: 'x', eligibility: { always: true }, bindings: [{ spec: key('2'), actionId: 'x' }],
    };
    const overrides = { 'x@0': key('3'), 'x#0': key('4') };
    const { registry } = new ActionsNode(null, true, () => null);
    registry.register(own);
    registry.overrideBindings(overrides);
    const d = createDispatcher();
    const ctx = makeCtx({
      actions: registry,
      entriesById: new Map([['x', entry]]),
      bindingOverrides: () => resolveBindingOverrides([overrides]),
    });
    expect(d.handleInput(press('1'), ctx)).toBe('unhandled');
    expect(d.handleInput(press('2'), ctx)).toBe('unhandled');
    expect(d.handleInput(press('3'), ctx)).toBe('handled');
    expect(d.handleInput(press('4'), ctx)).toBe('handled');
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('ignores an id no binding has', () => {
    const d = createDispatcher();
    const { registry } = new ActionsNode(null, true, () => null);
    registry.register(zoom);
    registry.overrideBindings({ nothing: key('9') });
    const ctx = makeCtx({ actions: registry });
    expect(d.handleInput(press('2'), ctx)).toBe('handled');
  });
});

describe('ActionsRegistry.overrideBindings', () => {
  it('merges holders, inner scope over outer and later over earlier, and releases', () => {
    const root = new ActionsNode(null, true, () => null);
    const child = new ActionsNode(root, true, () => null);
    root.registry.overrideBindings({ a: key('1'), b: key('1') });
    const release = child.registry.overrideBindings({ a: key('2') });
    expect(child.registry.bindingOverrides().get('a')).toEqual(key('2'));
    expect(child.registry.bindingOverrides().get('b')).toEqual(key('1'));
    release();
    expect(child.registry.bindingOverrides().get('a')).toEqual(key('1'));
  });

  it('leaves a key a tuning added alone when an override names the position after the declared ones', () => {
    const { registry } = new ActionsNode(null, true, () => null);
    registry.register({ id: 'x', label: 'X', defaultBinding: [{ spec: key('A') }], invoker: { timing: 'immediate', run: () => {} } });
    registry.tune('x', { bindings: [{ spec: key('T') }] });
    registry.overrideBindings({ 'x@1': null });
    expect(actionShortcuts(registry.list()[0]!).map((s) => s.key)).toEqual(['A', 'T']);
  });
});

describe("a binding on the '&' channel, which no action can resolve", () => {
  const align: Action = { id: 'align.left', label: 'Align left', defaultBinding: key('L'), invoker: { timing: 'immediate', run: () => {} } };

  it('is refused when a tuning adds it, as when the action declares it', () => {
    const { registry } = new ActionsNode(null, true, () => null);
    registry.register(align);
    expect(() => registry.tune('align.left', { bindings: [{ kind: 'key', key: 'a', phase: 'engaged' }] })).toThrow(/'&' channel/);
    expect(actionShortcuts(registry.list().find((a) => a.id === 'align.left')!).length).toBe(1);
  });

  it('is left unbound, with a warning, when an override substitutes it', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { registry } = new ActionsNode(null, true, () => null);
    registry.register(align);
    registry.overrideBindings({ 'align.left@0': { kind: 'key', key: 'a', phase: 'engaged' } });
    expect(registry.list().find((a) => a.id === 'align.left')!.defaultBinding).toEqual([]);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/'&' channel/));
    warn.mockRestore();
  });
});
