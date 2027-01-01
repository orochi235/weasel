/** A keymap keeps a press from a tool's drag only for a click binding its walk would ask. */
import { describe, expect, it, vi } from 'vitest';
import type { GestureSpec } from '@weasel-js/gestures';
import type { Action } from '../../actions/action';
import type { GestureBinding } from '../../actions/binding';
import { TOOL_OFFHAND_ID } from '../../actions/toolOffhand';
import type { Contribution } from '../../../contributions/types';
import type { RuleCtx } from '../../../eligibility';
import { createKeymapStack } from '../../../keymaps/keymapStack';
import { admitsResolvedPress, resolvePress } from '../records/pressOpens';
import { createDispatcher } from '../dispatcher';
import type { InputEvent } from './matcher';
import { makeCtx, makeRegistry, ongoingAction } from '../testing/dispatcherStubs';

const MODS = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };
const press: InputEvent & { kind: 'pointerdown' } = { kind: 'pointerdown', stage: 'press', x: 10, y: 0, clientX: 10, clientY: 0, ...MODS };

const RULE_CTX: RuleCtx = {
  focused: true, selection: [], multiActive: false, modifiers: { alt: false, ctrl: false, meta: false, shift: false },
  action: { kind: null, id: null }, hover: null, zoom: 1, mode: 'normal', allowedCapabilities: new Set(),
};

function setup(inKeymap: Action[], binding: GestureBinding = { spec: { kind: 'click' }, actionId: 'pick' }, drag: GestureSpec = { kind: 'pointerDown' }) {
  const keymap: Contribution<never> = {
    id: 'loupe', eligibility: { keymap: true }, bindings: [binding],
  };
  const stack = createKeymapStack();
  stack.push('loupe', 'Loupe');
  const startDrag = vi.fn().mockReturnValue({ onMove: vi.fn(), onEnd: vi.fn() });
  const ctx = makeCtx({
    actions: makeRegistry([...inKeymap, ongoingAction('pan', drag, startDrag)]),
    entriesById: new Map([['loupe', keymap]]),
    keymaps: stack,
    getRuleCtx: () => RULE_CTX,
  });
  return { ctx, send: () => createDispatcher().handleInput(press, ctx), startDrag };
}

describe('a keymap with a click binding the walk would skip', () => {
  it('admits a resolved-only press for a keymap click without any eager action or drag', () => {
    const pick: Action = { id: 'pick', label: 'pick', invoker: { timing: 'immediate', run: vi.fn() } };
    const { ctx } = setup([pick]);
    const inputCtx = { ...ctx, actions: makeRegistry([pick]) };
    const { stage: _eager, ...unstaged } = press;
    const resolution = resolvePress(createDispatcher(), unstaged, inputCtx);
    expect(resolution).toBeNull();
    expect(admitsResolvedPress(unstaged, inputCtx, resolution)).toBe(true);
  });

  it('lets the press start an eager action when the click binding\'s action is ineligible', () => {
    const { send, startDrag } = setup([{ id: 'pick', label: 'pick', eligible: { mode: 'path-edit' } }]);
    send();
    expect(startDrag).toHaveBeenCalledOnce();
  });

  it('lets the press start an eager action when the click binding\'s action is unregistered', () => {
    const { send, startDrag } = setup([]);
    send();
    expect(startDrag).toHaveBeenCalledOnce();
  });

  it('lets the press start an eager action when the active mode bars the tool the click binding holds', () => {
    const offhand: Action = { id: TOOL_OFFHAND_ID, label: 'offhand', invoker: { timing: 'ongoing', start: vi.fn() } };
    const { send, startDrag } = setup([offhand], {
      spec: { kind: 'click' }, actionId: TOOL_OFFHAND_ID, opts: { params: { toolId: 'pen', capabilities: ['scene.edit'] } as never },
    });
    send();
    expect(startDrag).toHaveBeenCalledOnce();
  });

  it('keeps the press from the eager action when the click binding\'s action is eligible', () => {
    const { send, startDrag } = setup([{ id: 'pick', label: 'pick', invoker: { timing: 'immediate', run: vi.fn() } }]);
    send();
    expect(startDrag).not.toHaveBeenCalled();
  });
});

describe('a keymap that binds what only some pointers make of a press', () => {
  const ANY_CTRL = { mods: { ctrl: 'optional' } } as const;
  const drags = (kind: 'longPress' | 'contextMenu', over: object, apple = false): boolean => {
    const pick: Action = { id: 'pick', label: 'pick', invoker: { timing: 'immediate', run: vi.fn() } };
    const { ctx, startDrag } = setup([pick], { spec: { kind, ...ANY_CTRL }, actionId: 'pick' }, { kind: 'pointerDown', ...ANY_CTRL });
    createDispatcher().handleInput({ ...press, ...over } as InputEvent, { ...ctx, apple });
    return startDrag.mock.calls.length > 0;
  };

  for (const kind of ['longPress', 'contextMenu'] as const) {
    it(`keeps the press from an eager action for a ${kind} binding only where the pointer can hold`, () => {
      expect(drags(kind, { pointerType: 'mouse' })).toBe(true);
      expect(drags(kind, { pointerType: 'touch' })).toBe(false);
      expect(drags(kind, { pointerType: 'pen' })).toBe(false);
      expect(drags(kind, {})).toBe(false);
    });
  }

  it("keeps a mouse's Ctrl-press for a context menu on Apple alone", () => {
    const ctrlPress = { pointerType: 'mouse', ctrlKey: true };
    expect(drags('contextMenu', ctrlPress, true)).toBe(false);
    expect(drags('contextMenu', ctrlPress, false)).toBe(true);
    expect(drags('longPress', ctrlPress, true)).toBe(true);
  });
});
