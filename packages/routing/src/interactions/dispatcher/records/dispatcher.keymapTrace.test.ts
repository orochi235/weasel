import { describe, expect, it, vi } from 'vitest';
import { key } from '@weasel-js/gestures';
import type { Action } from '../../actions/action';
import type { Contribution } from '../../../contributions/types';
import { createKeymapStack } from '../../../keymaps/keymapStack';
import { createDispatcher, createDispatchTrace } from '../dispatcher';
import type { DispatchRecord } from './dispatchRecord';
import type { InputEvent } from '../routes/matcher';
import { makeCtx, makeRegistry } from '../testing/dispatcherStubs';

const MODS = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };

describe('the trace of a key routed through a cascading keymap', () => {
  it('holds one handled record when the keymap misses the key and an ambient binding takes it', () => {
    const run = vi.fn();
    const outside: Action = { id: 'outside', label: 'outside', defaultBinding: key('3'), invoker: { timing: 'immediate', run } };
    const keymap: Contribution<never> = {
      id: 'loupe', eligibility: { keymap: { unbound: 'cascade' } }, bindings: [{ spec: key('2'), actionId: 'inside' }],
    };
    const stack = createKeymapStack();
    stack.push('loupe', 'Loupe');
    const trace = createDispatchTrace(50, true);
    const ctx = makeCtx({
      actions: makeRegistry([outside]), entriesById: new Map([['loupe', keymap]]), keymaps: stack, trace,
    });
    const keyDown: InputEvent = { kind: 'key', key: '3', ...MODS };
    expect(createDispatcher().handleInput(keyDown, ctx)).toBe('handled');
    expect(run).toHaveBeenCalledOnce();
    const records = trace.since(0).entries.filter((e) => e.kind === 'dispatch');
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({ outcome: 'handled' });
  });

  it('holds a handled record with nothing firing when Escape closes the keymap without a walk', () => {
    const keymap: Contribution<never> = {
      id: 'loupe', eligibility: { keymap: { unbound: 'cascade' } }, bindings: [{ spec: key('2'), actionId: 'inside' }],
    };
    const stack = createKeymapStack();
    stack.push('loupe', 'Loupe');
    const trace = createDispatchTrace(50, true);
    const ctx = makeCtx({ actions: makeRegistry([]), entriesById: new Map([['loupe', keymap]]), keymaps: stack, trace });
    const escapeKey: InputEvent = { kind: 'key', key: 'Escape', ...MODS };
    expect(createDispatcher().handleInput(escapeKey, ctx)).toBe('handled');
    const records = trace.since(0).entries.filter((e) => e.kind === 'dispatch');
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({ outcome: 'handled', predicted: false, fired: null, skipped: 'keymap' });
  });

  it('asks an action the keymap passed on no second time when an ambient binding of it matches the same key', () => {
    const run = vi.fn(() => 'pass' as const);
    const outside: Action = { id: 'outside', label: 'outside', defaultBinding: key('3'), invoker: { timing: 'immediate', run } };
    const keymap: Contribution<never> = {
      id: 'loupe', eligibility: { keymap: { unbound: 'cascade' } }, bindings: [{ spec: key('3'), actionId: 'outside' }],
    };
    const stack = createKeymapStack();
    stack.push('loupe', 'Loupe');
    const ctx = makeCtx({ actions: makeRegistry([outside]), entriesById: new Map([['loupe', keymap]]), keymaps: stack });
    createDispatcher().handleInput({ kind: 'key', key: '3', ...MODS }, ctx);
    expect(run).toHaveBeenCalledOnce();
  });

  it("keeps the keymap pass's refused binding beside the ambient binding that fired", () => {
    const inside: Action = {
      id: 'inside', label: 'inside', enabled: () => 'off', invoker: { timing: 'immediate', run: vi.fn() },
    };
    const outside: Action = { id: 'outside', label: 'outside', defaultBinding: key('3'), invoker: { timing: 'immediate', run: vi.fn() } };
    const keymap: Contribution<never> = {
      id: 'loupe', eligibility: { keymap: { unbound: 'cascade' } }, bindings: [{ spec: key('3'), actionId: 'inside' }],
    };
    const stack = createKeymapStack();
    stack.push('loupe', 'Loupe');
    const trace = createDispatchTrace(50, true);
    const ctx = makeCtx({
      actions: makeRegistry([inside, outside]), entriesById: new Map([['loupe', keymap]]), keymaps: stack, trace,
    });
    const keyDown: InputEvent = { kind: 'key', key: '3', ...MODS };
    const walkOf = (r: DispatchRecord) => r.ranked.map((c) => [c.candidate.actionId, c.pass, c.placedBy.step, c.walk.kind]);
    // Each pass ranks afresh, so the fallback's first candidate is placed `first` in its own pass.
    const expected = [['inside', 'keymap', 'first', 'declined'], ['outside', 'outside', 'first', expect.stringMatching(/fire/)]];
    const dispatcher = createDispatcher();
    expect(walkOf(dispatcher.explain(keyDown, ctx))).toEqual(expected);
    dispatcher.handleInput(keyDown, ctx);
    const records = trace.since(0).entries.filter((e): e is DispatchRecord => e.kind === 'dispatch');
    expect(records.map(walkOf)).toEqual([expected]);
    expect(records[0]).toMatchObject({ fired: 'outside', outcome: 'handled' });
  });
});
