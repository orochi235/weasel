import { describe, expect, it, vi } from 'vitest';
import { key } from '@weasel-js/gestures';
import type { Action } from '../../actions/action';
import type { Contribution } from '../../../contributions/types';
import { createKeymapStack } from '../../../keymaps/keymapStack';
import { createDispatcher } from '../dispatcher';
import type { InputEvent } from './matcher';
import { makeCtx, makeRegistry } from '../testing/dispatcherStubs';

const mods = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };
const press = (k: string): InputEvent => ({ kind: 'key', key: k, ...mods });

function immediate(id: string, spec?: Action['defaultBinding'], run = vi.fn()): Action {
  return { id, label: id, ...(spec ? { defaultBinding: spec } : {}), invoker: { timing: 'immediate', run } };
}

describe('Escape with a gesture in flight and a tapped keymap open', () => {
  it('cancels the gesture and leaves the keymap open for a second Escape', () => {
    const stack = createKeymapStack();
    stack.push('loupe', 'Loupe');
    const loupe: Contribution<never> = { id: 'loupe', eligibility: { keymap: true }, bindings: [] };
    const onEnd = vi.fn();
    const scrub: Action = { id: 'scrub', label: 'scrub', invoker: { timing: 'ongoing', start: () => ({ onEnd }) } };
    const d = createDispatcher({ getAction: (id) => (id === 'scrub' ? scrub : undefined) });
    const cancel = immediate('cancel', key('Escape'), vi.fn(() => { d.cancelAll('cancel'); }));
    const ctx = makeCtx({
      actions: makeRegistry([cancel, scrub]), entriesById: new Map([['loupe', loupe]]), keymaps: stack,
    });
    expect(d.beginUiOngoing('scrub', {})).not.toBeNull();
    const tapEscape = (): void => {
      stack.batch(() => {
        d.handleInput(press('Escape'), ctx);
        d.handleInput({ kind: 'keyHeld', key: 'Escape', phase: 'down', ...mods }, ctx);
      });
    };
    tapEscape();
    expect(onEnd).toHaveBeenCalledWith(expect.anything(), 'cancel');
    expect(stack.innermost()?.id).toBe('loupe');
    tapEscape();
    expect(stack.innermost()).toBeNull();
  });
});

describe('an open keymap whose entry is no longer a keymap', () => {
  it('closes, and its old id routes no key as a keymap', () => {
    const stack = createKeymapStack();
    stack.push('loupe', 'Loupe');
    const ordinary: Contribution<never> = { id: 'loupe', eligibility: { always: true }, bindings: [] };
    const run = vi.fn();
    const outside = immediate('outside', key('3'), run);
    const ctx = makeCtx({
      actions: makeRegistry([outside]), entriesById: new Map([['loupe', ordinary]]), keymaps: stack,
    });
    expect(stack.batch(() => createDispatcher().handleInput(press('3'), ctx))).toBe('handled');
    expect(run).toHaveBeenCalledOnce();
    expect(stack.innermost()).toBeNull();
  });
});
