/** An ongoing action bound to the press, on a mounted surface: the press it takes becomes nothing else. */
import { describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { useRef, type ReactNode } from 'react';
import { ActionsProvider, useActionsRegistry } from '../../actions/ActionsProvider';
import type { Action } from '../../actions/action';
import { ActiveToolContextProvider } from '../../actions/activeToolContext';
import { DepRegistryProvider } from '../../actions/depRegistry';
import { useGestureDispatcher } from '../useGestureDispatcher';
import type { UseGestureDispatcherOptions } from './gestureDispatcherOptions';

type Opts = Partial<UseGestureDispatcherOptions>;

function Surface({ actions, opts, children }: { actions: readonly Action[]; opts?: Opts; children?: ReactNode }) {
  const registry = useActionsRegistry();
  const ref = useRef<HTMLDivElement | null>(null);
  for (const a of actions) registry?.register(a);
  useGestureDispatcher({ canvasRef: ref, actions: registry!, entriesById: new Map(), ...opts });
  return <div ref={ref} data-testid="surface">{children}</div>;
}

function mount(actions: readonly Action[], opts?: Opts, children?: ReactNode) {
  const view = render(
    <DepRegistryProvider><ActiveToolContextProvider><ActionsProvider>
      <Surface actions={actions} opts={opts}>{children}</Surface>
    </ActionsProvider></ActiveToolContextProvider></DepRegistryProvider>,
  );
  const surface = view.getByTestId('surface');
  const capture = vi.fn();
  surface.setPointerCapture = capture;
  const fire = (type: string, x: number, init: PointerEventInit = {}, on: Element = surface): void => {
    act(() => {
      on.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, button: 0, buttons: 1, clientX: x, clientY: 0, ...init }));
    });
  };
  return { ...view, surface, capture, fire };
}

function heard() {
  const log: string[] = [];
  const named = (id: string, kind: 'pointerDown' | 'drag' | 'click' | 'longPress' | 'contextMenu', timing: 'ongoing' | 'immediate'): Action => ({
    id, label: id, defaultBinding: { kind },
    invoker: timing === 'immediate'
      ? { timing, run: () => { log.push(id); } }
      : {
        timing,
        start: () => {
          log.push(`${id} start`);
          return { onMove: (c) => { log.push(`${id} move ${c.world.x}`); }, onEnd: (_c, how) => { log.push(`${id} ${how}`); } };
        },
      },
  });
  const rest = [named('drag', 'drag', 'ongoing'), named('click', 'click', 'immediate')];
  return { log, named, rest, hold: named('hold', 'pointerDown', 'ongoing') };
}

describe('an ongoing action bound to pointerDown, on a surface', () => {
  it('follows the pointer from the press, and the press makes no drag and no click', () => {
    const { log, hold, rest } = heard();
    const { fire } = mount([hold, ...rest]);
    fire('pointerdown', 0);
    expect(log).toEqual(['hold start']);
    fire('pointermove', 1);
    fire('pointermove', 30);
    fire('pointerup', 30);
    fire('pointerdown', 0);
    fire('pointerup', 0);
    expect(log).toEqual(['hold start', 'hold move 1', 'hold move 30', 'hold commit', 'hold start', 'hold commit']);
  });

  it('is canceled by Escape, which goes no further, and hears nothing after', () => {
    const { log, hold, rest } = heard();
    const { fire } = mount([hold, ...rest]);
    const key = vi.fn();
    window.addEventListener('keydown', key);
    fire('pointerdown', 0);
    act(() => { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
    window.removeEventListener('keydown', key);
    fire('pointermove', 30);
    fire('pointerup', 30);
    expect(log).toEqual(['hold start', 'hold cancel']);
    expect(key).not.toHaveBeenCalled();
  });

  it('survives a second finger, which starts none of its own', () => {
    const { log, hold } = heard();
    const { fire } = mount([hold]);
    fire('pointerdown', 0, { pointerType: 'touch' });
    fire('pointerdown', 50, { pointerType: 'touch', pointerId: 2 });
    fire('pointermove', 9, { pointerType: 'touch' });
    fire('pointerup', 50, { pointerType: 'touch', pointerId: 2 });
    fire('pointerup', 9, { pointerType: 'touch' });
    expect(log).toEqual(['hold start', 'hold move 9', 'hold commit']);
  });

  it('makes no long-press of a press held still', () => {
    vi.useFakeTimers();
    try {
      const { log, hold, named } = heard();
      const { fire } = mount([hold, named('long', 'longPress', 'immediate'), named('menu', 'contextMenu', 'immediate')]);
      fire('pointerdown', 0, { pointerType: 'touch' });
      act(() => { vi.advanceTimersByTime(5000); });
      fire('pointerup', 0, { pointerType: 'touch' });
      expect(log).toEqual(['hold start', 'hold commit']);
    } finally {
      vi.useRealTimers();
    }
  });

  it('leaves a press it declines a drag or a click', () => {
    const { log, hold, rest } = heard();
    const declines: Action = { ...hold, invoker: { timing: 'ongoing', start: () => ({}) } };
    const { fire } = mount([declines, ...rest]);
    fire('pointerdown', 0);
    fire('pointermove', 30);
    fire('pointerup', 30);
    fire('pointerdown', 0);
    fire('pointerup', 0);
    expect(log).toEqual(['drag start', 'drag move 30', 'drag commit', 'click']);
  });

  it("opens under presses: 'resolved', where an immediate one still does not", () => {
    const { log, hold, named } = heard();
    const taken = mount([hold], { presses: 'resolved' });
    taken.fire('pointerdown', 0);
    expect(taken.capture).toHaveBeenCalledWith(1);
    taken.fire('pointerup', 0);
    taken.unmount();
    const left = mount([named('now', 'pointerDown', 'immediate')], { presses: 'resolved' });
    left.fire('pointerdown', 0);
    expect(left.capture).not.toHaveBeenCalled();
    expect(log).toEqual(['hold start', 'hold commit']);
  });

  it.each([true, false])('tries a lower ongoing press binding when an immediate action passes (%s)', (passes) => {
    const { log, hold, named } = heard();
    const immediate: Action = {
      ...named('before', 'pointerDown', 'immediate'),
      invoker: { timing: 'immediate', run: () => { log.push('before'); return passes ? 'pass' : undefined; } },
    };
    const { fire, capture } = mount([immediate, hold], { presses: 'resolved' });
    fire('pointerdown', 0);
    fire('pointerup', 0);
    expect(log).toEqual(passes ? ['before', 'hold start', 'hold commit'] : ['before']);
    expect(capture).toHaveBeenCalledTimes(passes ? 1 : 0);
  });

  it('shows its cursor over a pointer that rests, ahead of the drag it outranks', () => {
    const { hold, rest } = heard();
    const { fire, surface } = mount([{ ...hold, cursor: 'ew-resize' }, { ...rest[0]!, cursor: 'move' }]);
    fire('pointermove', 5, { buttons: 0 });
    expect(surface.style.cursor).toBe('ew-resize');
  });

  it('reads its points through the host, so a 3D one casts its ray from the same press', () => {
    const { log, hold } = heard();
    const { fire } = mount([hold], { clientToWorld: (x, y) => ({ x: x / 10, y: y / 10 }) });
    fire('pointerdown', 10);
    fire('pointermove', 20);
    fire('pointerup', 20);
    expect(log).toEqual(['hold start', 'hold move 2', 'hold commit']);
  });
});
