/**
 * Whose scope a press, a wheel or a right-click activates: the dispatcher that handles it, and of two on one
 * surface, the first that takes keys gets them.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { useGestureDispatcher } from '../useGestureDispatcher';
import type { UseGestureDispatcherOptions } from './gestureDispatcherOptions';
import { ActiveToolContextProvider } from '../../actions/activeToolContext';
import { DepRegistryProvider } from '../../actions/depRegistry';
import { ActionsProvider, useActionsRegistry } from '../../actions/ActionsProvider';
import type { ActionsRegistry } from '../../actions/registry';
import type { Action } from '../../actions/action';

afterEach(cleanup);

type Opts = Pick<UseGestureDispatcherOptions, 'keyboard' | 'channels' | 'wheelFirst'> & { scrolls?: boolean };

const SCROLL: Action = {
  id: 'scroll', label: 'Scroll', defaultBinding: { kind: 'wheel' }, invoker: { timing: 'immediate', run: () => {} },
};

function On({ surface, opts: { scrolls = false, ...opts }, seen }: { surface: RefObject<HTMLElement | null>; opts: Opts; seen: (r: ActionsRegistry) => void }): null {
  const registry = useActionsRegistry()!;
  seen(registry);
  useEffect(() => (scrolls ? registry.register(SCROLL) : undefined), [registry, scrolls]);
  useGestureDispatcher({ canvasRef: surface, actions: registry, entriesById: new Map(), ...opts });
  return null;
}

function Scope({ children }: { children: ReactNode }): ReactNode {
  return (
    <DepRegistryProvider>
      <ActionsProvider>
        <ActiveToolContextProvider>{children}</ActiveToolContextProvider>
      </ActionsProvider>
    </DepRegistryProvider>
  );
}

/** Two dispatchers: `a` on the outer div, `b` on the inner canvas, or both on the canvas with `shared`; and `other`, a
 *  canvas apart that holds the keys to begin with. `peer` attaches a third to the outer div, after `a`. */
function mount(a: Opts, b: Opts, shared = false, peer?: Opts) {
  const registries: Partial<Record<'a' | 'b' | 'other' | 'peer', ActionsRegistry>> = {};
  function Mount(): ReactNode {
    const outerRef = useRef<HTMLDivElement | null>(null);
    const innerRef = useRef<HTMLCanvasElement | null>(null);
    const otherRef = useRef<HTMLElement | null>(null);
    return (
      <><div ref={outerRef}>
        <Scope><On surface={shared ? innerRef : outerRef} opts={a} seen={(r) => { registries.a = r; }} /></Scope>
        <Scope><On surface={innerRef} opts={b} seen={(r) => { registries.b = r; }} /></Scope>
        {peer && <Scope><On surface={outerRef} opts={peer} seen={(r) => { registries.peer = r; }} /></Scope>}
        <canvas ref={innerRef} />
      </div>
      <section ref={otherRef}><Scope><On surface={otherRef} opts={{}} seen={(r) => { registries.other = r; }} /></Scope></section></>
    );
  }
  render(<Mount />);
  const fire = (e: Event): void => { act(() => { document.querySelector('canvas')!.dispatchEvent(e); }); };
  act(() => { registries.other!.activate(); });
  return { a: registries.a!, b: registries.b!, other: registries.other!, peer: registries.peer, fire };
}

const press = () => new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1, button: 0, buttons: 1 });
const wheel = () => new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 1 });
const menu = () => new MouseEvent('contextmenu', { bubbles: true, cancelable: true });

describe('the scope an event activates', () => {
  it('takes the keys for a keyboard-on dispatcher sharing a surface with a keyboard-off one attached first', () => {
    const { b, fire } = mount({ keyboard: false }, {}, true);
    fire(press());
    expect(b.holdsKeys()).toBe(true);
  });

  it("is the outer surface's for a press in a nested surface whose pointer channel is off", () => {
    const { a, fire } = mount({}, { channels: { pointer: false } });
    fire(press());
    expect(a.holdsKeys()).toBe(true);
  });

  it("is the outer surface's for a wheel in a nested surface whose wheel channel is off", () => {
    const { a, fire } = mount({}, { channels: { wheel: false } });
    fire(wheel());
    expect(a.holdsKeys()).toBe(true);
  });

  it("is the outer surface's for a right-click in a nested surface whose menu channel is off", () => {
    const { a, fire } = mount({}, { channels: { contextMenu: false } });
    fire(menu());
    expect(a.holdsKeys()).toBe(true);
  });

  it('is still the nested surface that runs the channel', () => {
    const { b, fire } = mount({}, {});
    fire(press());
    expect(b.holdsKeys()).toBe(true);
  });
});

describe('the scope a wheel in a nested surface activates', () => {
  it.each<[string, Opts, Opts]>([
    ['takes it first', { wheelFirst: () => true, scrolls: true }, { scrolls: true }],
    ['handles it once the nested one, its keyboard off, left it', { scrolls: true }, { keyboard: false }],
    ['handles it once the nested one left it', { scrolls: true }, {}],
  ])("is the outer surface's when that one %s", (_name, outer, inner) => {
    const { a, fire } = mount(outer, inner);
    fire(wheel());
    expect(a.holdsKeys()).toBe(true);
  });

  it.each<[string, Opts, Opts]>([
    ['the outer one asked first and left it', { wheelFirst: () => true }, { scrolls: true }],
    ['the nested one handled it', { scrolls: true }, { scrolls: true }],
    ['neither handled it', {}, {}],
  ])("is the nested surface's when %s", (_name, outer, inner) => {
    const { b, fire } = mount(outer, inner);
    fire(wheel());
    expect(b.holdsKeys()).toBe(true);
  });

  it('leaves the keys where they are when no dispatcher on the surface that handled it takes keys', () => {
    const { other, fire } = mount({ scrolls: true, keyboard: false }, { keyboard: false });
    fire(wheel());
    expect(other.holdsKeys()).toBe(true);
  });

  it.each<[string, Opts]>([
    ['with its keyboard off', { scrolls: true, keyboard: false }],
    ['attached after it', { scrolls: true }],
  ])('gives the keys to the first dispatcher on the handling surface that takes them, though one %s handled it', (_name, handler) => {
    const { a, fire } = mount({}, { keyboard: false }, false, handler);
    fire(wheel());
    expect(a.holdsKeys()).toBe(true);
  });
});
