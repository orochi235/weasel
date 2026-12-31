/** A keymap and its leader, end to end through the dispatcher hook and window keys. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act } from '@testing-library/react';
import { renderWithKeys as render } from '@weasel-js/react/testing/giveKeys';
import { useEffect, useRef } from 'react';
import { held, key, type GestureSpec } from '@weasel-js/gestures';
import { ActionsProvider, useActionsRegistry } from '../interactions/actions/ActionsProvider';
import type { ActionsRegistry } from '../interactions/actions/registry';
import { ActiveToolContextProvider } from '../interactions/actions/activeToolContext';
import { DepRegistryProvider } from '../interactions/actions/depRegistry';
import type { Action } from '../interactions/actions/action';
import type { BindingOverrides } from '../interactions/actions/bindingOverrides';
import { useGestureDispatcher } from '../interactions/dispatcher/useGestureDispatcher';
import { createKeymapContribution, type KeymapDef } from './createKeymapContribution';
import { createKeymapStack } from './keymapStack';
import { useOpenKeymap } from './useOpenKeymap';
import type { KeymapDescription } from './describeKeymap';
import { createDispatcher } from '../interactions/dispatcher/dispatcher';
import type { InputEvent } from '../interactions/dispatcher/routes/matcher';
import { makeCtx, makeDepRegistry, makeRegistry } from '../interactions/dispatcher/testing/dispatcherStubs';

function Probe({ def, outside, overrides, onRegistry }: {
  def: KeymapDef; outside: Action; overrides?: BindingOverrides; onRegistry?: (r: ActionsRegistry) => void;
}) {
  const registry = useActionsRegistry()!;
  onRegistry?.(registry);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const entries = createKeymapContribution(def);
  useEffect(() => {
    const releases = [outside, ...entries.flatMap((e) => e.actions ?? [])].map((a) => registry.register(a));
    const off = overrides ? registry.overrideBindings(overrides) : () => {};
    return () => { off(); for (const r of releases) r(); };
  });
  useGestureDispatcher({ canvasRef, actions: registry, entriesById: new Map(entries.map((e) => [e.id, e])) });
  return <canvas ref={canvasRef} />;
}

function mount(overrides?: BindingOverrides) {
  const inside = vi.fn();
  const outside = vi.fn();
  let registry: ActionsRegistry | undefined;
  const def: KeymapDef = {
    id: 'loupe',
    label: 'Loupe',
    leader: [key('l'), key('Meta+j')],
    bindings: [{ spec: key('2'), actionId: 'zoom' }, { spec: key('@'), actionId: 'zoom' }],
    actions: [{ id: 'zoom', label: 'Zoom', invoker: { timing: 'immediate', run: inside } }],
  };
  const outsideAction: Action = {
    id: 'outside', label: 'outside', defaultBinding: [key('2'), key('l')],
    invoker: { timing: 'immediate', run: outside },
  };
  render(
    <DepRegistryProvider>
      <ActiveToolContextProvider>
        <ActionsProvider>
          <Probe def={def} outside={outsideAction} onRegistry={(r) => { registry = r; }} {...(overrides ? { overrides } : {})} />
        </ActionsProvider>
      </ActiveToolContextProvider>
    </DepRegistryProvider>,
  );
  const send = (type: 'keydown' | 'keyup', k: string, init: KeyboardEventInit = {}) => {
    act(() => { window.dispatchEvent(new KeyboardEvent(type, { key: k, code: `Key${k.toUpperCase()}`, ...init })); });
  };
  const tap = (k: string) => { send('keydown', k); send('keyup', k); };
  const trigger = (params?: { hold?: boolean }) => { act(() => { registry!.trigger('keymap.loupe', params); }); };
  return { inside, outside, send, tap, trigger };
}

afterEach(() => { vi.restoreAllMocks(); });

describe('a leader mid-gesture', () => {
  it('opens its keymap without ending the drag in flight', () => {
    const stack = createKeymapStack();
    const onMove = vi.fn();
    const onEnd = vi.fn();
    const drag: Action = {
      id: 'drag', label: 'drag', defaultBinding: { kind: 'drag' },
      invoker: { timing: 'ongoing', start: () => ({ onMove, onEnd }) },
    };
    const entries = createKeymapContribution({
      id: 'loupe', label: 'Loupe', leader: key('l'), bindings: [{ spec: key('2'), actionId: 'zoom' }],
    });
    const zoom = vi.fn();
    const actions = [drag, ...entries.flatMap((e) => e.actions ?? []),
      { id: 'zoom', label: 'Zoom', invoker: { timing: 'immediate' as const, run: zoom } }];
    const ctx = makeCtx({
      actions: makeRegistry(actions),
      entriesById: new Map(entries.map((e) => [e.id, e])),
      depRegistry: makeDepRegistry({ keymaps: stack }),
      keymaps: stack,
    });
    const d = createDispatcher();
    const mods = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };
    const p = { pointerId: 1, pointerType: 'mouse', button: 0, buttons: 1, x: 0, y: 0, clientX: 0, clientY: 0, ...mods };
    stack.batch(() => d.handleInput({ kind: 'pointerdown', ...p } as InputEvent, ctx));
    stack.batch(() => d.handleInput({ kind: 'key', key: 'l', ...mods }, ctx));
    expect(stack.open().map((k) => k.id)).toEqual(['loupe']);
    stack.batch(() => d.handleInput({ kind: 'pointermove', ...p, x: 5 } as InputEvent, ctx));
    expect(stack.open().map((k) => k.id)).toEqual(['loupe']);
    stack.batch(() => d.handleInput({ kind: 'key', key: '2', ...mods }, ctx));
    expect(zoom).toHaveBeenCalledOnce();
    stack.batch(() => d.handleInput({ kind: 'pointerup', ...p } as InputEvent, ctx));
    expect(onMove).toHaveBeenCalled();
    expect(onEnd).toHaveBeenCalledWith(expect.anything(), 'commit');
  });
});

describe('createKeymapContribution', () => {
  it('a tapped leader opens the keymap for the next key, and only the leader sees its own key', () => {
    const { inside, outside, tap } = mount();
    tap('l');
    expect(outside).not.toHaveBeenCalled();
    tap('2');
    expect(inside).toHaveBeenCalledOnce();
    tap('2');
    expect(outside).toHaveBeenCalledOnce();
  });

  it('a held leader keeps the keymap open until it comes up', () => {
    const { inside, outside, send, tap } = mount();
    send('keydown', 'l');
    tap('2');
    tap('2');
    send('keyup', 'l');
    expect(inside).toHaveBeenCalledTimes(2);
    tap('2');
    expect(outside).toHaveBeenCalledOnce();
  });

  it("does not count the leader's own autorepeat as input", () => {
    const { inside, send, tap } = mount();
    send('keydown', 'l');
    send('keydown', 'l', { repeat: true });
    send('keyup', 'l');
    tap('2');
    expect(inside).toHaveBeenCalledOnce();
  });

  it('a leader triggered without a key is tapped: it opens the keymap for one input', () => {
    const { inside, outside, tap, trigger } = mount();
    trigger();
    tap('2');
    tap('2');
    expect(inside).toHaveBeenCalledOnce();
    expect(outside).toHaveBeenCalledOnce();
  });

  it('a leader triggered with `hold` keeps the keymap open until Escape', () => {
    const { inside, outside, tap, trigger } = mount();
    trigger({ hold: true });
    tap('2');
    tap('2');
    tap('2');
    expect(inside).toHaveBeenCalledTimes(3);
    tap('Escape');
    tap('2');
    expect(outside).toHaveBeenCalledOnce();
  });

  it('closes on window blur', () => {
    const { outside, tap } = mount();
    tap('l');
    act(() => { window.dispatchEvent(new Event('blur')); });
    tap('2');
    expect(outside).toHaveBeenCalledOnce();
  });

  it('rebinds the leader by its binding id', () => {
    const { inside, tap } = mount({ 'keymap.loupe.leader': key('m') });
    tap('m');
    tap('2');
    expect(inside).toHaveBeenCalledOnce();
  });

  it('puts its overlay on the keymap entry, so it draws only while the keymap is open', () => {
    const [keymap, leader] = createKeymapContribution({
      id: 'loupe', label: 'Loupe', leader: key('l'), bindings: [], overlay: 'reticle', overlayPosition: 'after-selection',
    });
    expect(keymap).toMatchObject({ overlay: 'reticle', overlayPosition: 'after-selection' });
    expect(leader!.overlay).toBeUndefined();
  });

  it('refuses a keymap that binds Escape', () => {
    const binding = (spec: GestureSpec) => () =>
      createKeymapContribution({ id: 'k', label: 'K', leader: key('k'), bindings: [{ spec, actionId: 'x' }] });
    const reserved: GestureSpec[] = [
      key('Escape'),
      held('Escape'),
      { kind: 'key', key: 'Esc' },
      { kind: 'key', key: ['q', 'escape'] },
      { kind: 'key', key: 'q', code: 'Escape' },
      { kind: 'keyHeld', key: 'Esc', phase: 'engaged' },
      { kind: 'key', key: 'Escape', mods: { shift: 'optional' } },
    ];
    for (const spec of reserved) expect(binding(spec), JSON.stringify(spec)).toThrow(/binds Escape/);
    expect(binding(key('Shift+Escape'))).not.toThrow();
  });

  it('releases a Cmd leader when Cmd comes up, since macOS sends no keyup for the key', () => {
    vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel');
    const { inside, outside, send, tap } = mount();
    send('keydown', 'Meta', { metaKey: true, code: 'MetaLeft' });
    send('keydown', 'j', { metaKey: true });
    send('keyup', 'Meta', { code: 'MetaLeft' });
    tap('2');
    tap('2');
    expect(inside).toHaveBeenCalledOnce();
    expect(outside).toHaveBeenCalledOnce();
  });

  it('drops the autorepeat of a key that closed the keymap, rather than handing it outside', () => {
    const { inside, outside, send } = mount();
    send('keydown', 'l');
    send('keyup', 'l');
    send('keydown', '2');
    send('keydown', '2', { repeat: true });
    send('keyup', '2');
    expect(inside).toHaveBeenCalledOnce();
    expect(outside).not.toHaveBeenCalled();
  });

  it('takes a character typed through AltGr', () => {
    const { inside, tap, send } = mount();
    tap('l');
    send('keydown', '@', { code: 'KeyQ', ctrlKey: true, altKey: true, modifierAltGraph: true } as KeyboardEventInit);
    expect(inside).toHaveBeenCalledOnce();
  });
});

describe('a keymap redefined while it is open', () => {
  for (const hold of [false, true]) {
    it(`lists and routes its new bindings alike, ${hold ? 'held' : 'tapped'}`, () => {
      const zoom = vi.fn();
      const pan = vi.fn();
      const actions: Action[] = [
        { id: 'zoom', label: 'Zoom', invoker: { timing: 'immediate', run: zoom } },
        { id: 'pan', label: 'Pan', invoker: { timing: 'immediate', run: pan } },
      ];
      const defOf = (bindings: KeymapDef['bindings'], label = 'Loupe'): KeymapDef => ({ id: 'loupe', label, leader: key('l'), bindings, actions });
      let registry: ActionsRegistry | undefined;
      let seen: KeymapDescription | null = null;
      function Hint() {
        seen = useOpenKeymap();
        return null;
      }
      function Host({ def }: { def: KeymapDef }) {
        registry = useActionsRegistry()!;
        const canvasRef = useRef<HTMLCanvasElement | null>(null);
        const entries = createKeymapContribution(def);
        useEffect(() => {
          const releases = entries.flatMap((e) => e.actions ?? []).map((a) => registry!.register(a));
          return () => { for (const r of releases) r(); };
        });
        useGestureDispatcher({ canvasRef, actions: registry, entriesById: new Map(entries.map((e) => [e.id, e])) });
        return <canvas ref={canvasRef} />;
      }
      const tree = (def: KeymapDef) => (
        <DepRegistryProvider>
          <ActiveToolContextProvider>
            <ActionsProvider>
              <Host def={def} />
              <Hint />
            </ActionsProvider>
          </ActiveToolContextProvider>
        </DepRegistryProvider>
      );
      const view = render(tree(defOf([{ spec: key('2'), actionId: 'zoom' }])));
      act(() => { registry!.trigger('keymap.loupe', hold ? { hold: true } : undefined); });
      expect(seen!.rows.map((r) => r.label)).toEqual(['Close', 'Zoom']);

      view.rerender(tree(defOf([{ spec: key('3'), actionId: 'pan' }], 'Lens')));
      expect(seen!.label).toBe('Lens');
      expect(seen!.rows.map((r) => [r.shortcut?.key, r.label])).toEqual([['Escape', 'Close'], ['3', 'Pan']]);
      act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: '3', code: 'Digit3' })); });
      act(() => { window.dispatchEvent(new KeyboardEvent('keyup', { key: '3', code: 'Digit3' })); });
      expect(pan).toHaveBeenCalledOnce();
      expect(zoom).not.toHaveBeenCalled();
      expect(seen === null).toBe(!hold);
    });
  }
});
