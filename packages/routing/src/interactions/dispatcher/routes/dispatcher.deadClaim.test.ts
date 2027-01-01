/** A dead exclusive claim is judged on the dispatch, not on each routing pass of it. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { hitPredicate } from '@weasel-js/gestures';
import { createDispatcher } from '../dispatcher';
import type { InputEvent } from './matcher';
import { makeCtx, makeRegistry } from '../testing/dispatcherStubs';
import type { Action } from '../../actions/action';
import type { Contribution } from '../../../contributions/types';
import { createKeymapStack } from '../../../keymaps/keymapStack';

const mods = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };

afterEach(() => { vi.restoreAllMocks(); });

describe('a press on an exclusive affordance with a keymap open', () => {
  it('warns of no dead claim when the keymap passes it on and a binding outside takes it', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const owner = 'dead-claim-keymap';
    const start = vi.fn().mockReturnValue({ onEnd: vi.fn() });
    const grab: Action = {
      id: 'grab', label: 'grab', invoker: { timing: 'ongoing', start },
      defaultBinding: { kind: 'drag', target: { kindOf: hitPredicate((h: unknown) => (h as { owner?: string }).owner === owner) } },
    };
    const keymap: Contribution<never> = {
      id: 'loupe', eligibility: { keymap: true }, bindings: [{ spec: { kind: 'key', key: '2' }, actionId: 'grab' }],
    };
    const stack = createKeymapStack();
    stack.push('loupe', 'Loupe');
    const ctx = makeCtx({ actions: makeRegistry([grab]), entriesById: new Map([['loupe', keymap]]), keymaps: stack });
    const press = {
      kind: 'pointerdown', pointerId: 1, x: 0, y: 0, clientX: 0, clientY: 0, ...mods,
      affordance: { kind: `layer:${owner}`, owner, strength: 'exclusive' },
    } as InputEvent;
    stack.batch(() => createDispatcher().handleInput(press, ctx));
    expect(start).toHaveBeenCalledOnce();
    expect(warn).not.toHaveBeenCalled();
  });

  it('warns of no dead claim when the keymap matches it and the action refuses', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const owner = 'dead-claim-refused';
    const drag: Action = {
      id: 'drag', label: 'drag', enabled: () => 'off', invoker: { timing: 'ongoing', start: vi.fn() },
      defaultBinding: { kind: 'drag' },
    };
    const keymap: Contribution<never> = {
      id: 'loupe', eligibility: { keymap: true },
      bindings: [{
        spec: { kind: 'drag', target: { kindOf: hitPredicate((h: unknown) => (h as { owner?: string }).owner === owner) } },
        actionId: 'drag',
      }],
    };
    const stack = createKeymapStack();
    stack.push('loupe', 'Loupe');
    const ctx = makeCtx({ actions: makeRegistry([drag]), entriesById: new Map([['loupe', keymap]]), keymaps: stack });
    const press = {
      kind: 'pointerdown', pointerId: 1, x: 0, y: 0, clientX: 0, clientY: 0, ...mods,
      affordance: { kind: `layer:${owner}`, owner, strength: 'exclusive' },
    } as InputEvent;
    expect(stack.batch(() => createDispatcher().handleInput(press, ctx))).toBe('unhandled');
    expect(warn).not.toHaveBeenCalled();
  });

  it.each([true, false])('warns of a dead claim with outside bindings present: %s', (outside) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const owner = `dead-claim-nobody-${outside}`;
    const drag: Action = { id: 'drag', label: 'drag', invoker: { timing: 'ongoing', start: vi.fn() }, ...(outside ? { defaultBinding: { kind: 'drag' } as const } : {}) };
    const keymap: Contribution<never> = {
      id: 'loupe', eligibility: { keymap: true }, bindings: [{ spec: { kind: 'key', key: '2' }, actionId: 'drag' }],
    };
    const stack = createKeymapStack();
    stack.push('loupe', 'Loupe');
    const ctx = makeCtx({ actions: makeRegistry([drag]), entriesById: new Map([['loupe', keymap]]), keymaps: stack });
    const press = {
      kind: 'pointerdown', pointerId: 1, x: 0, y: 0, clientX: 0, clientY: 0, ...mods,
      affordance: { kind: `layer:${owner}`, owner, strength: 'exclusive' },
    } as InputEvent;
    stack.batch(() => createDispatcher().handleInput(press, ctx));
    expect(warn).toHaveBeenCalledOnce();
    expect(warn.mock.calls[0]![0]).toContain(`exclusive claim by "${owner}"`);
  });
});


it('warns when the mode bars the only match for an exclusive claim', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const owner = 'dead-claim-ineligible';
  const drag: Action = {
    id: 'drag', label: 'drag', eligible: { mode: 'path-edit' }, invoker: { timing: 'ongoing', start: vi.fn() },
    defaultBinding: { kind: 'drag', target: { kindOf: hitPredicate((h: unknown) => (h as { owner?: string }).owner === owner) } },
  };
  const ctx = makeCtx({
    actions: makeRegistry([drag]),
    getRuleCtx: () => ({
      focused: true, selection: [], multiActive: false, modifiers: { alt: false, ctrl: false, meta: false, shift: false },
      action: { kind: null, id: null }, hover: null, zoom: 1, mode: 'normal', allowedCapabilities: new Set(),
    }),
  });
  const press = {
    kind: 'pointerdown', pointerId: 1, x: 0, y: 0, clientX: 0, clientY: 0, ...mods,
    affordance: { kind: `layer:${owner}`, owner, strength: 'exclusive' },
  } as InputEvent;
  expect(createDispatcher().handleInput(press, ctx)).toBe('unhandled');
  expect(warn).toHaveBeenCalledOnce();
  expect(warn.mock.calls[0]![0]).toContain(`exclusive claim by "${owner}"`);
});
