/** Whose a WebKit pinch is: which surface steps it, from which sample, and which ctrl-wheels and page zooms it holds back. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { useEffect, useRef, type ReactNode } from 'react';
import { useGestureDispatcher } from './useGestureDispatcher';
import { ActiveToolContextProvider } from '../actions/activeToolContext';
import { DepRegistryProvider } from '../actions/depRegistry';
import { ActionsProvider, useActionsRegistry } from '../actions/ActionsProvider';
import type { Action } from '../actions/action';

type Step = [scale: number, rotation: number];

interface SurfaceProps {
  name: string;
  onStep?: (step: Step) => void;
  onWheel?: () => void;
  spec?: Action['defaultBinding'];
  children?: ReactNode;
}

const NO_ENTRIES = new Map();

function Bound({ name, onStep, onWheel, spec, children }: SurfaceProps): ReactNode {
  const registry = useActionsRegistry()!;
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => (onStep ? registry.register({
    id: 'test.pinch', label: 'pinch', defaultBinding: spec ?? { kind: 'pinch' },
    invoker: {
      timing: 'immediate',
      run: (_deps, params) => {
        const { scale, rotation } = params as { scale: number; rotation: number };
        onStep([Number(scale.toFixed(6)), rotation]);
      },
    },
  }) : undefined), [registry, onStep, spec]);
  useEffect(() => (onWheel ? registry.register({
    id: 'test.wheel', label: 'wheel', defaultBinding: { kind: 'wheel', mods: { ctrl: true } },
    invoker: { timing: 'immediate', run: () => { onWheel(); } },
  }) : undefined), [registry, onWheel]);
  useGestureDispatcher({ canvasRef: ref, actions: registry, entriesById: NO_ENTRIES });
  return <div ref={ref} data-testid={name}>{children}</div>;
}

const Surface = (props: SurfaceProps): ReactNode => (
  <DepRegistryProvider><ActionsProvider><ActiveToolContextProvider><Bound {...props} /></ActiveToolContextProvider></ActionsProvider></DepRegistryProvider>
);

/** Send a stand-in for WebKit's event to `el`; whether the page's own zoom was prevented. */
function gesture(el: Element, type: 'gesturestart' | 'gesturechange' | 'gestureend', scale = 1, rotation = 0): boolean {
  const e = Object.assign(new Event(type, { bubbles: true, cancelable: true }), { scale, rotation, clientX: 0, clientY: 0 });
  act(() => { el.dispatchEvent(e); });
  return e.defaultPrevented;
}

function ctrlWheel(el: Element): void {
  act(() => { el.dispatchEvent(new WheelEvent('wheel', { deltaY: 1, ctrlKey: true, bubbles: true, cancelable: true })); });
}

/** Hold the clock at a time the returned function moves on. */
function clock(): (ms: number) => void {
  let t = 1000;
  vi.spyOn(performance, 'now').mockImplementation(() => t);
  return (ms) => { t += ms; };
}

const OUTWARD = { kind: 'pinch', direction: 'out' } as const;

afterEach(() => { vi.restoreAllMocks(); });

describe('a WebKit pinch whose start the surface did not hear', () => {
  it('steps from the first sample it hears', () => {
    const onStep = vi.fn();
    const { getByTestId } = render(<Surface name="a" onStep={onStep} />);
    const a = getByTestId('a');
    expect(gesture(a, 'gesturechange', 1.5, 30)).toBe(false);
    expect(onStep).not.toHaveBeenCalled();
    gesture(a, 'gesturechange', 3, 40);
    expect(onStep.mock.calls).toEqual([[[2, 10]]]);
  });
});
