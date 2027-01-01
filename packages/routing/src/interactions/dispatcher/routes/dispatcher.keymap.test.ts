import { describe, it, expect, vi, beforeEach } from 'vitest';
import { held, key } from '@weasel-js/gestures';
import { reserveHeldTwin } from '../surface/heldKeyReservation';
import { pressKeystroke } from '../channels/keystroke';
import { createDispatcher } from '../dispatcher';
import type { DispatcherContext } from '../dispatcher';
import { makeCtx, makeRegistry } from '../testing/dispatcherStubs';
import type { InputEvent } from './matcher';
import type { Action } from '../../actions/action';
import type { Contribution } from '../../../contributions/types';
import { createKeymapStack, type KeymapStack, type KeymapUnbound } from '../../../keymaps/keymapStack';

const mods = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };
const down = (k: string): InputEvent => ({ kind: 'key', key: k, ...mods });
const heldDown = (k: string): InputEvent => ({ kind: 'keyHeld', key: k, phase: 'down', ...mods });
const click: InputEvent = { kind: 'click', x: 0, y: 0, ...mods };

function act(id: string): Action & { run: ReturnType<typeof vi.fn> } {
  const run = vi.fn();
  return { id, label: id, invoker: { timing: 'immediate', run }, run };
}

describe('the dispatcher with a keymap open', () => {
  let stack: KeymapStack;
  let inside: ReturnType<typeof act>;
  let insideHeld: ReturnType<typeof act>;
  let outside: ReturnType<typeof act>;
  let outsideHotkey: ReturnType<typeof act>;
  let outsideHeld: ReturnType<typeof act>;
  let outsideEscape: ReturnType<typeof act>;
  let outsideClick: ReturnType<typeof act>;

  const keymap = (unbound?: KeymapUnbound): Contribution<never> => ({
    id: 'loupe',
    eligibility: { keymap: unbound ? { unbound } : true },
    bindings: [
      { spec: key('2'), actionId: 'inside' },
      { spec: held('H'), actionId: 'insideHeld' },
    ],
  });

  const ctxFor = (over: Partial<Omit<DispatcherContext, 'actions'>> = {}, unbound?: KeymapUnbound): DispatcherContext => {
    outside.defaultBinding = [key('3'), key('2')];
    outsideHotkey.defaultBinding = key('2');
    outsideHotkey.scope = 'hotkey';
    outsideHeld.defaultBinding = held('3');
    outsideEscape.defaultBinding = key('Escape');
    outsideClick.defaultBinding = { kind: 'click' };
    return makeCtx({
      actions: makeRegistry([inside, insideHeld, outside, outsideHotkey, outsideHeld, outsideEscape, outsideClick]),
      entriesById: new Map<string, Contribution<never>>([['loupe', keymap(unbound)], ['other', { id: 'other', eligibility: { keymap: true }, bindings: [] }]]),
      keymaps: stack,
      ...over,
    });
  };

  /** One raw input, as the keyboard channel sends it. */
  const keystroke = (d: ReturnType<typeof createDispatcher>, ctx: DispatcherContext, k: string) =>
    stack.batch(() => {
      const event = down(k);
      const twin = heldDown(k);
      reserveHeldTwin(event, twin);
      return [d.handleInput(event, ctx), d.handleInput(twin, ctx)];
    });

  beforeEach(() => {
    stack = createKeymapStack();
    inside = act('inside');
    insideHeld = act('insideHeld');
    outside = act('outside');
    outsideHotkey = act('outsideHotkey');
    outsideHeld = act('outsideHeld');
    outsideEscape = act('outsideEscape');
    outsideClick = act('outsideClick');
  });

  it('is dead while closed', () => {
    const d = createDispatcher();
    keystroke(d, ctxFor(), '2');
    expect(inside.run).not.toHaveBeenCalled();
    expect(outsideHotkey.run).toHaveBeenCalledOnce();
  });

  it('takes a key it binds ahead of a hotkey-tier binding outside it, and closes', () => {
    stack.push('loupe', 'Loupe');
    const d = createDispatcher();
    keystroke(d, ctxFor(), '2');
    expect(inside.run).toHaveBeenCalledOnce();
    expect(outsideHotkey.run).not.toHaveBeenCalled();
    expect(stack.open()).toEqual([]);
  });

  it('swallows a key it does not bind, and stays open, when modal', () => {
    stack.push('loupe', 'Loupe');
    const d = createDispatcher();
    expect(keystroke(d, ctxFor(), '3')).toEqual(['handled', 'handled']);
    expect(outside.run).not.toHaveBeenCalled();
    expect(outsideHeld.run).not.toHaveBeenCalled();
    expect(stack.open().map((k) => k.id)).toEqual(['loupe']);
  });

  it('lets a key it does not bind through, and closes, when cascading', () => {
    stack.push('loupe', 'Loupe');
    const d = createDispatcher();
    keystroke(d, ctxFor({ leaderUnbound: 'cascade' }), '3');
    expect(outside.run).toHaveBeenCalledOnce();
    expect(stack.open()).toEqual([]);
  });

  it("follows the keymap's own setting over the kit's", () => {
    stack.push('loupe', 'Loupe');
    const d = createDispatcher();
    keystroke(d, ctxFor({ leaderUnbound: 'modal' }, 'cascade'), '3');
    expect(outside.run).toHaveBeenCalledOnce();
  });

  it('never hands the key-held twin of a key it took to a binding outside', () => {
    stack.push('loupe', 'Loupe');
    const d = createDispatcher();
    const ctx = ctxFor();
    outsideHeld.defaultBinding = held('2');
    keystroke(d, makeCtx({ ...ctx, actions: makeRegistry([inside, outsideHeld]) }), '2');
    expect(inside.run).toHaveBeenCalledOnce();
    expect(outsideHeld.run).not.toHaveBeenCalled();
  });

  it('leaves a key it binds only in its held form to the held twin, even when cascading', () => {
    stack.push('loupe', 'Loupe');
    const d = createDispatcher();
    const ctx = ctxFor({ leaderUnbound: 'cascade' });
    outside.defaultBinding = key('H');
    keystroke(d, makeCtx({ ...ctx, actions: makeRegistry([insideHeld, outside]) }), 'H');
    expect(insideHeld.run).toHaveBeenCalledOnce();
    expect(outside.run).not.toHaveBeenCalled();
  });

  it('lets a key cascade when the held form it binds is disabled', () => {
    stack.push('loupe', 'Loupe');
    const d = createDispatcher();
    const ctx = ctxFor({ leaderUnbound: 'cascade' });
    outside.defaultBinding = key('H');
    const disabledHeld: Action = { ...insideHeld, enabled: () => 'off' };
    keystroke(d, makeCtx({ ...ctx, actions: makeRegistry([disabledHeld, outside]) }), 'H');
    expect(insideHeld.run).not.toHaveBeenCalled();
    expect(outside.run).toHaveBeenCalledOnce();
  });

  it('routes a standalone chord past a held binding with no paired input', () => {
    stack.push('loupe', 'Loupe');
    const chord = 'Ctrl+h';
    const ctx = ctxFor();
    outside.defaultBinding = key(chord);
    const entry = { ...keymap(), bindings: [{ spec: held(chord), actionId: insideHeld.id }] };
    const d = createDispatcher();
    const event: InputEvent = { kind: 'key', key: 'h', ...mods, ctrlKey: true };
    const inputCtx = { ...ctx, entriesById: new Map([[entry.id, entry]]) };
    expect(d.resolveOnly(event, inputCtx)?.actionId).toBe(outside.id);
    expect(d.handleInput(event, inputCtx)).toBe('handled');
    expect(outside.run).toHaveBeenCalledOnce();
    expect(stack.open()).toHaveLength(1);
  });

  it.each([
    { chord: 'Ctrl+h', unbound: 'modal', reachesOutside: true, starts: false },
    { chord: 'h', unbound: 'cascade', reachesOutside: true, starts: false },
    { chord: 'h', unbound: 'modal', reachesOutside: false, starts: false },
    { chord: 'h', unbound: 'cascade', reachesOutside: false, starts: true },
  ] as const)('settles $chord in a $unbound keymap after its held binding tries to start ($starts)', ({
    chord, unbound, reachesOutside, starts,
  }) => {
    stack.push('loupe', 'Loupe');
    const start = vi.fn(() => starts ? { kind: 'hold' } : {});
    const hold: Action = { ...insideHeld, invoker: { timing: 'ongoing', start } };
    const ctx = ctxFor();
    outside.defaultBinding = key(chord);
    const entry = { ...keymap(unbound), bindings: [{ spec: held(chord), actionId: hold.id }] };
    const d = createDispatcher();
    const inputCtx = { ...ctx, actions: makeRegistry([hold, outside]), entriesById: new Map([[entry.id, entry]]) };
    const ctrlKey = chord.startsWith('Ctrl+');
    const e = new KeyboardEvent('keydown', { key: 'h', ctrlKey, cancelable: true });
    stack.batch(() => pressKeystroke({
      dispatch: (event, _on, keyReach, refused) => d.handleInput(event, { ...inputCtx, keyReach, refused }),
      saveRoute: () => ({ id: null, dispatcher: d }),
      restoreRoute: () => true,
    }, new Map(), e, { altKey: false, ctrlKey }, { held: true, over: false }, false));
    expect(start).toHaveBeenCalledOnce();
    expect(outside.run).toHaveBeenCalledTimes(reachesOutside ? 1 : 0);
    expect(e.defaultPrevented).toBe(true);
  });

  it('closes on Escape without reaching an Escape binding outside', () => {
    stack.push('loupe', 'Loupe');
    const d = createDispatcher();
    keystroke(d, ctxFor(), 'Escape');
    expect(outsideEscape.run).not.toHaveBeenCalled();
    expect(stack.open()).toEqual([]);
  });

  it('closes on an Escape that reaches an outside binding but leaves a scrub in flight', () => {
    stack.push('loupe', 'Loupe', { heldBy: 'leader' });
    const scrub: Action = { id: 'scrub', label: 'scrub', invoker: { timing: 'ongoing', start: () => ({ onMove: () => {} }) } };
    const d = createDispatcher({ getAction: (id) => (id === 'scrub' ? scrub : undefined) });
    expect(d.beginUiOngoing('scrub', {})).not.toBeNull();
    keystroke(d, ctxFor(), 'Escape');
    expect(outsideEscape.run).toHaveBeenCalledOnce();
    expect(d.inFlight().size).toBe(1);
    expect(stack.open()).toEqual([]);
  });

  it('keeps the keymap open when Escape ends a hold but leaves a scrub in flight', () => {
    const scrub: Action = { id: 'scrub', label: 'scrub', invoker: { timing: 'ongoing', start: () => ({ kind: 'scrub' }) } };
    const hold: Action = { ...insideHeld, defaultBinding: held('H'), invoker: { timing: 'ongoing', start: () => ({ kind: 'hold' }) } };
    const d = createDispatcher({ getAction: () => scrub });
    const ctx = ctxFor();
    const inputCtx = { ...ctx, actions: makeRegistry([hold, outsideEscape]) };
    outsideEscape.run.mockImplementation(() => { d.cancelAll('cancel', { keepUi: true }); });
    expect(d.beginUiOngoing('scrub', {})).not.toBeNull();
    keystroke(d, inputCtx, 'H');
    expect(d.inFlight().size).toBe(2);
    stack.push('loupe', 'Loupe');
    keystroke(d, inputCtx, 'Escape');
    expect(d.inFlight().size).toBe(1);
    expect(stack.innermost()?.id).toBe('loupe');
  });

  it('lets a bare modifier through without closing', () => {
    stack.push('loupe', 'Loupe');
    const d = createDispatcher();
    keystroke(d, ctxFor(), 'Shift');
    expect(stack.open().map((k) => k.id)).toEqual(['loupe']);
  });

  it('routes a click it does not bind as usual, and closes', () => {
    stack.push('loupe', 'Loupe');
    const d = createDispatcher();
    stack.batch(() => d.handleInput(click, ctxFor()));
    expect(outsideClick.run).toHaveBeenCalledOnce();
    expect(stack.open()).toEqual([]);
  });

  for (const heldBy of [undefined, 'leader']) {
    const beneath = heldBy ? ['loupe'] : [];
    const how = heldBy ? 'held' : 'tapped';

    it(`closes a ${how} cascading keymap beneath the one a key it passes on opens`, () => {
      stack.push('loupe', 'Loupe', heldBy ? { heldBy } : {});
      outside.run.mockImplementation(() => { stack.push('other', 'Other'); });
      const d = createDispatcher();
      keystroke(d, ctxFor({ leaderUnbound: 'cascade' }), '3');
      expect(stack.open().map((k) => k.id)).toEqual([...beneath, 'other']);
    });

    it(`closes a ${how} keymap beneath the one a click it passes on opens`, () => {
      stack.push('loupe', 'Loupe', heldBy ? { heldBy } : {});
      outsideClick.run.mockImplementation(() => { stack.push('other', 'Other'); });
      const d = createDispatcher();
      stack.batch(() => d.handleInput(click, ctxFor()));
      expect(stack.open().map((k) => k.id)).toEqual([...beneath, 'other']);
    });
  }

  it.each([false, true])('settles the original keymap when a click opens a double-click keymap (original binds=%s)', (binds) => {
    const doubleClick = { spec: { kind: 'doubleClick' } as const, actionId: 'inside' };
    const loupe = keymap();
    const entries = new Map<string, Contribution<never>>([
      ['loupe', { ...loupe, bindings: [...loupe.bindings!, ...(binds ? [doubleClick] : [])] }],
      ['other', { id: 'other', eligibility: { keymap: true }, bindings: [doubleClick] }],
    ]);
    stack.push('loupe', 'Loupe');
    outsideClick.run.mockImplementation(() => { stack.push('other', 'Other'); });
    const d = createDispatcher();
    stack.batch(() => d.handleInput(click, ctxFor({ entriesById: entries })));
    expect(stack.open().map((k) => k.id)).toEqual(['other']);
  });

  it('keeps the keymap whose own binding opens a nested one', () => {
    stack.push('loupe', 'Loupe');
    inside.run.mockImplementation(() => { stack.push('other', 'Other'); });
    const d = createDispatcher();
    keystroke(d, ctxFor(), '2');
    expect(stack.open().map((k) => k.id)).toEqual(['loupe', 'other']);
  });

  it('stays open through a click while its leader is held', () => {
    stack.push('loupe', 'Loupe', { heldBy: 'leader' });
    const d = createDispatcher();
    stack.batch(() => d.handleInput(click, ctxFor()));
    expect(outsideClick.run).toHaveBeenCalledOnce();
    expect(stack.open().map((k) => k.id)).toEqual(['loupe']);
  });

  it('lets a recognized drag start outside a keymap that binds click', () => {
    stack.push('loupe', 'Loupe');
    const start = vi.fn(() => ({ onEnd: vi.fn() }));
    const drag: Action = { id: 'drag', label: 'Drag', defaultBinding: { kind: 'drag' }, invoker: { timing: 'ongoing', start } };
    const entry: Contribution = { id: 'loupe', eligibility: { keymap: true }, bindings: [{ spec: { kind: 'click' }, actionId: 'pin' }] };
    const ctx = makeCtx({ actions: makeRegistry([drag, act('pin')]), entriesById: new Map([['loupe', entry]]), keymaps: stack });
    const event: InputEvent = { kind: 'pointerdown', pointerId: 1, pointerType: 'mouse', x: 0, y: 0, clientX: 0, clientY: 0, ...mods };
    const d = createDispatcher();
    expect(d.resolveOnly(event, ctx)?.actionId).toBe('drag');
    expect(d.handleInput(event, ctx)).toBe('handled');
    expect(start).toHaveBeenCalledOnce();
  });

  it('keeps a press from the eager action outside it when it binds a click, and takes the click', () => {
    stack.push('loupe', 'Loupe');
    const dragStart = vi.fn().mockReturnValue({ onEnd: vi.fn() });
    const drag: Action = { id: 'drag', label: 'drag', defaultBinding: { kind: 'pointerDown' }, invoker: { timing: 'ongoing', start: dragStart } };
    const pin = act('pin');
    const entry: Contribution<never> = { id: 'loupe', eligibility: { keymap: true }, bindings: [{ spec: { kind: 'click' }, actionId: 'pin' }] };
    const ctx = makeCtx({ actions: makeRegistry([drag, pin]), entriesById: new Map([['loupe', entry]]), keymaps: stack });
    const d = createDispatcher();
    const p = { pointerId: 1, pointerType: 'mouse' as const, button: 0, buttons: 1, x: 0, y: 0, clientX: 0, clientY: 0, ...mods };
    stack.batch(() => d.handleInput({ kind: 'pointerdown', stage: 'press', ...p } as InputEvent, ctx));
    expect(dragStart).not.toHaveBeenCalled();
    stack.batch(() => d.handleInput(click, ctx));
    expect(pin.run).toHaveBeenCalledOnce();
  });

  it.each([
    ['middle', ['click'], true],
    ['secondary', ['click', 'doubleClick', 'longPress'], true],
    ['secondary', ['contextMenu'], true],
  ] as const)('lets a %s press binding %j start the drag outside it, as it is kept only for what it can become', (button, kinds, starts) => {
    stack.push('loupe', 'Loupe');
    const dragStart = vi.fn().mockReturnValue({ onEnd: vi.fn() });
    const drag: Action = {
      id: 'drag', label: 'drag', defaultBinding: { kind: 'drag', button }, invoker: { timing: 'ongoing', start: dragStart },
    };
    const entry: Contribution<never> = {
      id: 'loupe', eligibility: { keymap: true }, bindings: kinds.map((kind) => ({ spec: { kind }, actionId: 'pin' })),
    };
    const ctx = makeCtx({ actions: makeRegistry([drag, act('pin')]), entriesById: new Map([['loupe', entry]]), keymaps: stack });
    const p = { pointerId: 1, pointerType: 'mouse' as const, pointerButton: button, x: 0, y: 0, clientX: 0, clientY: 0, ...mods };
    stack.batch(() => createDispatcher().handleInput({ kind: 'pointerdown', ...p } as InputEvent, ctx));
    expect(dragStart).toHaveBeenCalledTimes(starts ? 1 : 0);
  });

  it('stays open through a click whose double click lands on a body it binds, and keeps the press for it', () => {
    stack.push('loupe', 'Loupe');
    const enter = act('enter');
    const dragStart = vi.fn().mockReturnValue({ onEnd: vi.fn() });
    const drag: Action = { id: 'drag', label: 'drag', defaultBinding: { kind: 'pointerDown' }, invoker: { timing: 'ongoing', start: dragStart } };
    const entry: Contribution<never> = {
      id: 'loupe', eligibility: { keymap: true }, bindings: [{ spec: { kind: 'doubleClick', target: 'kind:child' }, actionId: 'enter' }],
    };
    const ctx = makeCtx({ actions: makeRegistry([drag, enter]), entriesById: new Map([['loupe', entry]]), keymaps: stack });
    const body = { bodyTarget: 'unselected-body', bodyKind: 'group', doubleClickBody: { bodyTarget: 'unselected-body', bodyKind: 'child' } } as const;
    const d = createDispatcher();
    const p = { pointerId: 1, pointerType: 'mouse' as const, x: 0, y: 0, clientX: 0, clientY: 0, ...mods, ...body };
    stack.batch(() => d.handleInput({ kind: 'pointerdown', stage: 'press', ...p } as InputEvent, ctx));
    expect(dragStart).not.toHaveBeenCalled();
    stack.batch(() => d.handleInput({ ...click, ...body }, ctx));
    expect(stack.open().map((k) => k.id)).toEqual(['loupe']);
    stack.batch(() => d.handleInput({ kind: 'doubleclick', x: 0, y: 0, ...mods, bodyTarget: 'unselected-body', bodyKind: 'child' }, ctx));
    expect(enter.run).toHaveBeenCalledOnce();
  });

  it('stays open through a long-press it leaves unhandled when it binds the context menu that falls back from it', () => {
    stack.push('loupe', 'Loupe');
    const menu = act('menu');
    const entry: Contribution<never> = { id: 'loupe', eligibility: { keymap: true }, bindings: [{ spec: { kind: 'contextMenu' }, actionId: 'menu' }] };
    const ctx = makeCtx({ actions: makeRegistry([menu]), entriesById: new Map([['loupe', entry]]), keymaps: stack });
    const d = createDispatcher();
    const at = { x: 0, y: 0, clientX: 0, clientY: 0, ...mods };
    expect(stack.batch(() => d.handleInput({ kind: 'longpress', ...at }, ctx))).toBe('unhandled');
    stack.batch(() => d.handleInput({ kind: 'contextmenu', ...at }, ctx));
    expect(menu.run).toHaveBeenCalledOnce();
    expect(stack.open()).toEqual([]);
  });

  it('closes, and swallows nothing, once its entry is gone', () => {
    stack.push('loupe', 'Loupe');
    const d = createDispatcher();
    keystroke(d, { ...ctxFor(), entriesById: new Map() }, '3');
    expect(outside.run).toHaveBeenCalledOnce();
    expect(stack.open()).toEqual([]);
  });

  it('leaves a key alone on a surface that hears it only because the pointer is over it', () => {
    stack.push('loupe', 'Loupe');
    const d = createDispatcher();
    expect(keystroke(d, ctxFor({ keyReach: { held: false, over: true } }), '2')).toEqual(['unhandled', 'unhandled']);
    expect(stack.open().map((k) => k.id)).toEqual(['loupe']);
  });

  it('runs none of its own over bindings on a surface that hears a key only because the pointer is over it', () => {
    const ctx = ctxFor({ keyReach: { held: false, over: true } });
    const entry = ctx.entriesById.get('loupe')!;
    const overOnly = { ...entry, bindings: [{ spec: key('2'), actionId: 'inside', opts: { over: true } }] };
    stack.push('loupe', 'Loupe');
    const d = createDispatcher();
    keystroke(d, { ...ctx, entriesById: new Map([['loupe', overOnly]]) }, '2');
    expect(inside.run).not.toHaveBeenCalled();
    expect(stack.open().map((k) => k.id)).toEqual(['loupe']);
  });

  it('lets a Ctrl or Cmd chord through under modal, and stays open', () => {
    stack.push('loupe', 'Loupe');
    const d = createDispatcher();
    const copy = act('copy');
    copy.defaultBinding = { kind: 'key', key: 'c', mods: { ctrl: true } };
    const ctx = makeCtx({ ...ctxFor(), actions: makeRegistry([inside, copy]) });
    stack.batch(() => d.handleInput({ kind: 'key', key: 'c', ...mods, ctrlKey: true }, ctx));
    expect(copy.run).toHaveBeenCalledOnce();
    expect(stack.open().map((k) => k.id)).toEqual(['loupe']);
  });

  it('explains a plain Escape that closes the keymap as firing nothing, even when the keymap binds Escape', () => {
    const ctx = ctxFor();
    const entry = ctx.entriesById.get('loupe')!;
    const withEscape = { ...entry, bindings: [...entry.bindings!, { spec: key('Escape'), actionId: 'inside' }] };
    const escCtx = { ...ctx, entriesById: new Map([['loupe', withEscape]]) };
    stack.push('loupe', 'Loupe');
    const d = createDispatcher();
    expect(d.resolveOnly(down('Escape'), escCtx)).toBeNull();
    const record = d.explain(down('Escape'), escCtx);
    expect(record.fired).toBeNull();
    expect(record.outcome).toBe('handled');
  });

  it('predicts what a dispatch would do, and changes nothing of the keymap', () => {
    stack.push('loupe', 'Loupe');
    const d = createDispatcher();
    const ctx = ctxFor();
    expect(d.resolveOnly(down('2'), ctx)?.actionId).toBe('inside');
    expect(d.resolveOnly(down('3'), ctx)).toBeNull();
    expect(d.resolveAll(down('3'), ctx)).toEqual([]);
    expect(d.explain(down('3'), ctx).outcome).toBe('handled');
    expect(d.resolveOnly(down('3'), ctxFor({ leaderUnbound: 'cascade' }))?.actionId).toBe('outside');
    expect(d.resolveOnly(down('Escape'), ctx)).toBeNull();
    expect(d.resolveOnly(click, ctx)?.actionId).toBe('outsideClick');
    expect(stack.open().map((k) => k.id)).toEqual(['loupe']);
    expect(inside.run).not.toHaveBeenCalled();
  });

  it('predicts no eager action from a press it keeps for the click it binds', () => {
    stack.push('loupe', 'Loupe');
    const drag: Action = { id: 'drag', label: 'drag', defaultBinding: { kind: 'pointerDown' }, invoker: { timing: 'ongoing', start: vi.fn() } };
    const entry: Contribution<never> = { id: 'loupe', eligibility: { keymap: true }, bindings: [{ spec: { kind: 'click' }, actionId: 'pin' }] };
    const ctx = makeCtx({ actions: makeRegistry([drag, act('pin')]), entriesById: new Map([['loupe', entry]]), keymaps: stack });
    const p = { pointerId: 1, pointerType: 'mouse' as const, button: 0, buttons: 1, x: 0, y: 0, clientX: 0, clientY: 0, ...mods };
    expect(createDispatcher().resolveOnly({ kind: 'pointerdown', stage: 'press', ...p } as InputEvent, ctx)).toBeNull();
  });
});

describe('the dispatcher with a keymap open and a text field focused', () => {
  it('runs the field-enabled binding outside the keymap, not the keymap binding for the same chord', () => {
    const stack = createKeymapStack();
    const save = act('save');
    const ctrlS = { kind: 'key', key: 's', mods: { ctrl: true } } as const;
    save.defaultBinding = [{ spec: ctrlS, opts: { inFields: true } }];
    const keymapSave = act('keymapSave');
    const entry: Contribution<never> = {
      id: 'loupe', eligibility: { keymap: true },
      bindings: [{ spec: ctrlS, actionId: 'keymapSave', opts: { inFields: true } }],
    };
    stack.push('loupe', 'Loupe');
    const ctx = makeCtx({
      actions: makeRegistry([save, keymapSave]), entriesById: new Map([['loupe', entry]]), keymaps: stack,
      keyReach: { held: true, over: false, field: true },
    });
    stack.batch(() => createDispatcher().handleInput({ kind: 'key', key: 's', ...mods, ctrlKey: true }, ctx));
    expect(keymapSave.run.mock.calls.length).toBe(0);
    expect(save.run.mock.calls.length).toBe(1);
    expect(stack.open().map((k) => k.id)).toEqual(['loupe']);
  });
});
