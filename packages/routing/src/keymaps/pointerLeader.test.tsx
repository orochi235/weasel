/** A keymap whose leader is a pointer press, end to end through the dispatcher hook: the press is spent on opening it. */
import { describe, expect, it, vi } from 'vitest';
import { act } from '@testing-library/react';
import { renderWithKeys as render } from '@weasel-js/react/testing/giveKeys';
import { useEffect, useRef } from 'react';
import { key, type GestureSpec } from '@weasel-js/gestures';
import { ActionsProvider, useActionsRegistry } from '../interactions/actions/ActionsProvider';
import type { ActionsRegistry } from '../interactions/actions/registry';
import { ActiveToolContextProvider } from '../interactions/actions/activeToolContext';
import { DepRegistryProvider } from '../interactions/actions/depRegistry';
import type { Action } from '../interactions/actions/action';
import type { GestureBinding } from '../interactions/actions/binding';
import { useGestureDispatcher } from '../interactions/dispatcher/useGestureDispatcher';
import { createKeymapContribution, keymapLeaderBindingId, type KeymapDef } from './createKeymapContribution';
import { useOpenKeymap } from './useOpenKeymap';

const pointerDown: GestureSpec = { kind: 'pointerDown' };

function mount(defs: KeymapDef[], outside: Action[] = []) {
  let registry: ActionsRegistry | undefined;
  const open: (string | null)[] = [];
  function Hint() {
    const now = useOpenKeymap();
    open.push(now?.id ?? null);
    return null;
  }
  function Host() {
    registry = useActionsRegistry()!;
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const entries = defs.flatMap((d) => createKeymapContribution(d));
    useEffect(() => {
      const releases = [...outside, ...entries.flatMap((e) => e.actions ?? [])].map((a) => registry!.register(a));
      return () => { for (const r of releases) r(); };
    });
    useGestureDispatcher({ canvasRef, actions: registry, entriesById: new Map(entries.map((e) => [e.id, e])) });
    return <canvas ref={canvasRef} />;
  }
  const { container } = render(
    <DepRegistryProvider>
      <ActiveToolContextProvider>
        <ActionsProvider>
          <Host />
          <Hint />
        </ActionsProvider>
      </ActiveToolContextProvider>
    </DepRegistryProvider>,
  );
  const canvas = container.querySelector('canvas')!;
  let id = 0;
  const tap = (pointerType: string) => {
    id += 1;
    const init = { bubbles: true, cancelable: true, pointerId: id, pointerType, clientX: 10, clientY: 10, button: 0 };
    act(() => { canvas.dispatchEvent(new PointerEvent('pointerdown', { ...init, buttons: 1 })); });
    act(() => { canvas.dispatchEvent(new PointerEvent('pointerup', { ...init, buttons: 0 })); });
  };
  return { tap, innermost: () => open.at(-1) ?? null, registry: () => registry!, canvas };
}

const run = (id: string, fn = vi.fn()): Action & { fn: typeof fn } => ({ id, label: id, invoker: { timing: 'immediate', run: fn }, fn });

describe('a pointer-press leader', () => {
  for (const pointerType of ['mouse', 'touch']) {
    it(`leaves its keymap open, tapped, after its own release, by ${pointerType}`, () => {
      const zoom = run('zoom');
      const clicked = run('clicked');
      clicked.defaultBinding = { kind: 'click' };
      const { tap, innermost } = mount([{ id: 'loupe', label: 'Loupe', leader: pointerDown, bindings: [{ spec: key('2'), actionId: 'zoom' }], actions: [zoom] }], [clicked]);
      tap(pointerType);
      expect(innermost()).toBe('loupe');
      expect(clicked.fn).not.toHaveBeenCalled();
    });

    it(`does not run the click its keymap binds on its own release, by ${pointerType}`, () => {
      const zoom = run('zoom');
      const bindings: GestureBinding[] = [{ spec: { kind: 'click' }, actionId: 'zoom' }];
      const { tap, innermost } = mount([{ id: 'loupe', label: 'Loupe', leader: pointerDown, bindings, actions: [zoom] }]);
      tap(pointerType);
      expect(zoom.fn).not.toHaveBeenCalled();
      expect(innermost()).toBe('loupe');
      tap(pointerType);
      expect(zoom.fn).toHaveBeenCalledOnce();
      expect(innermost()).toBeNull();
    });
  }

  it('is spent when an override makes a key leader a press', () => {
    const zoom = run('zoom');
    const bindings: GestureBinding[] = [{ spec: { kind: 'click' }, actionId: 'zoom' }];
    const { tap, innermost, registry } = mount([{ id: 'loupe', label: 'Loupe', leader: key('l'), bindings, actions: [zoom] }]);
    act(() => { registry().overrideBindings({ [keymapLeaderBindingId('loupe')]: pointerDown }); });
    tap('mouse');
    expect(innermost()).toBe('loupe');
    expect(zoom.fn).not.toHaveBeenCalled();
  });

  it('is spent when it is a nested leader, bound in an open keymap', () => {
    const { tap, innermost, registry } = mount([
      { id: 'outer', label: 'Outer', leader: key('o'), bindings: [{ spec: pointerDown, actionId: 'keymap.inner' }] },
      { id: 'inner', label: 'Inner', leader: key('i'), bindings: [{ spec: key('2'), actionId: 'keymap.outer' }] },
    ]);
    act(() => { registry().trigger('keymap.outer'); });
    expect(innermost()).toBe('outer');
    tap('mouse');
    expect(innermost()).toBe('inner');
  });

  it('leaves an immediate press action that opens no keymap followed by its click', () => {
    const pressed = run('pressed');
    pressed.defaultBinding = pointerDown;
    const clicked = run('clicked');
    clicked.defaultBinding = { kind: 'click' };
    const { tap } = mount([], [pressed, clicked]);
    tap('mouse');
    expect(pressed.fn).toHaveBeenCalledOnce();
    expect(clicked.fn).toHaveBeenCalledOnce();
  });
});
