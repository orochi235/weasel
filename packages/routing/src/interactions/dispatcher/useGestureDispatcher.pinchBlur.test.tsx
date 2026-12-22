/** A window blur mid-pinch ends the dispatched pinch; the rest of that WebKit gesture is held from the page, not stepped from a reset baseline.
 *  Safari's ctrl-wheel copy of a claimed pinch is held the same way. */
import { describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { useEffect, useRef, type ReactNode } from 'react';
import { useGestureDispatcher } from './useGestureDispatcher';
import { ActiveToolContextProvider } from '../actions/activeToolContext';
import { DepRegistryProvider } from '../actions/depRegistry';
import { ActionsProvider, useActionsRegistry } from '../actions/ActionsProvider';

function Probe({ run }: { run: (scale: unknown) => void }): ReactNode {
  const registry = useActionsRegistry()!;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => registry.register({
    id: 'test.pinch', label: 'pinch', defaultBinding: { kind: 'pinch' },
    invoker: { timing: 'immediate', run: (_deps, params) => run((params as { scale?: unknown } | undefined)?.scale) },
  }), [registry, run]);
  useGestureDispatcher({ canvasRef, actions: registry, entriesById: new Map() });
  return <canvas ref={canvasRef} />;
}

const gesture = (type: string, scale: number): Event =>
  Object.assign(new Event(type, { bubbles: true, cancelable: true }), { scale, rotation: 0, clientX: 0, clientY: 0 });

describe('a window blur during a WebKit pinch', () => {
  it('dispatches no step from the rest of that gesture, and keeps it from the page', () => {
    const run = vi.fn();
    render(
      <DepRegistryProvider><ActionsProvider><ActiveToolContextProvider><Probe run={run} /></ActiveToolContextProvider></ActionsProvider></DepRegistryProvider>,
    );
    const c = document.querySelector('canvas')!;
    act(() => {
      c.dispatchEvent(gesture('gesturestart', 1));
      c.dispatchEvent(gesture('gesturechange', 1.8));
      window.dispatchEvent(new Event('blur'));
    });
    const late = gesture('gesturechange', 1.82);
    act(() => { c.dispatchEvent(late); });
    expect(run).toHaveBeenCalledTimes(1);
    expect(late.defaultPrevented).toBe(true);

    act(() => {
      c.dispatchEvent(gesture('gestureend', 1.82));
      c.dispatchEvent(gesture('gesturestart', 1));
      c.dispatchEvent(gesture('gesturechange', 1.1));
    });
    expect(run).toHaveBeenCalledTimes(2);
  });
});

const ctrlWheel = (): WheelEvent => new WheelEvent('wheel', { deltaY: 1, ctrlKey: true, bubbles: true, cancelable: true });

describe('Safari\'s ctrl-wheel copy of a claimed WebKit pinch', () => {
  it('reaches no later wheel listener on the canvas', () => {
    render(
      <DepRegistryProvider><ActionsProvider><ActiveToolContextProvider><Probe run={vi.fn()} /></ActiveToolContextProvider></ActionsProvider></DepRegistryProvider>,
    );
    const c = document.querySelector('canvas')!;
    const host = vi.fn();
    c.addEventListener('wheel', host, { capture: true });
    act(() => {
      c.dispatchEvent(gesture('gesturestart', 1));
      c.dispatchEvent(ctrlWheel());
    });
    expect(host).not.toHaveBeenCalled();
  });
});

/** Registers a ctrl-wheel binding calling `run` beside the canvas's pinch one. */
function WheelToo({ run }: { run: () => void }): null {
  const registry = useActionsRegistry()!;
  useEffect(() => registry.register({
    id: 'test.wheel', label: 'wheel', defaultBinding: { kind: 'wheel', mods: { ctrl: true } },
    invoker: { timing: 'immediate', run: () => run() },
  }), [registry, run]);
  return null;
}

describe('Safari\'s ctrl-wheel copy of a WebKit pinch a window blur halted', () => {
  it.each([false, true])('suppresses a halted pinch wheel copy after a second blur: %s', (again) => {
    const wheelRun = vi.fn();
    render(
      <DepRegistryProvider><ActionsProvider><ActiveToolContextProvider>
        <WheelToo run={wheelRun} /><Probe run={vi.fn()} />
      </ActiveToolContextProvider></ActionsProvider></DepRegistryProvider>,
    );
    const c = document.querySelector('canvas')!;
    const late = ctrlWheel();
    act(() => {
      c.dispatchEvent(gesture('gesturestart', 1));
      window.dispatchEvent(new Event('blur'));
      if (again) {
        window.dispatchEvent(new Event('blur'));
        c.dispatchEvent(gesture('gesturechange', 1.1));
      }
      c.dispatchEvent(late);
    });
    expect(wheelRun).not.toHaveBeenCalled();
    expect(late.defaultPrevented).toBe(true);
  });
});
