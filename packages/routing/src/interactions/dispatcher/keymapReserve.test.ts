/** A keymap keeps a press from a tool's drag only for a click binding its walk would ask. */
import { describe, expect, it, vi } from 'vitest';
import type { Action } from '../actions/action';
import type { Contribution } from '../../contributions/types';
import type { RuleCtx } from '../../eligibility';
import { createKeymapStack } from '../../keymaps/keymapStack';
import { createDispatcher } from './dispatcher';
import type { InputEvent } from './matcher';
import { makeCtx, makeRegistry, ongoingAction } from './testing/dispatcherStubs';

const MODS = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };
const press: InputEvent = { kind: 'pointerdown', x: 10, y: 0, clientX: 10, clientY: 0, ...MODS } as InputEvent;

const RULE_CTX: RuleCtx = {
  focused: true, selection: [], multiActive: false, modifiers: { alt: false, ctrl: false, meta: false, shift: false },
  action: { kind: null, id: null }, hover: null, zoom: 1, mode: 'normal', allowedCapabilities: new Set(),
};

function setup(inKeymap: Action[]) {
  const keymap: Contribution<never> = {
    id: 'loupe', eligibility: { keymap: true }, bindings: [{ spec: { kind: 'click' }, actionId: 'pick' }],
  };
  const stack = createKeymapStack();
  stack.push('loupe', 'Loupe');
  const startDrag = vi.fn().mockReturnValue({ onMove: vi.fn(), onEnd: vi.fn() });
  const ctx = makeCtx({
    actions: makeRegistry([...inKeymap, ongoingAction('pan', { kind: 'drag' }, startDrag)]),
    entriesById: new Map([['loupe', keymap]]),
    keymaps: stack,
    getRuleCtx: () => RULE_CTX,
  });
  return { send: () => createDispatcher().handleInput(press, ctx), startDrag };
}

describe('a keymap with a click binding the walk would skip', () => {
  it('lets the press start a drag when the click binding\'s action is ineligible', () => {
    const { send, startDrag } = setup([{ id: 'pick', label: 'pick', eligible: { mode: 'path-edit' } }]);
    send();
    expect(startDrag).toHaveBeenCalledOnce();
  });

  it('lets the press start a drag when the click binding\'s action is unregistered', () => {
    const { send, startDrag } = setup([]);
    send();
    expect(startDrag).toHaveBeenCalledOnce();
  });

  it('keeps the press from the drag when the click binding\'s action is eligible', () => {
    const { send, startDrag } = setup([{ id: 'pick', label: 'pick', invoker: { timing: 'immediate', run: vi.fn() } }]);
    send();
    expect(startDrag).not.toHaveBeenCalled();
  });
});
