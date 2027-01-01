/** Whose a WebKit pinch is: which surface steps it, from which sample, and which ctrl-wheels and page zooms it holds back. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { useEffect, useRef, type ReactNode } from 'react';
import { createDispatcher } from './dispatcher';
import { useGestureDispatcher, type UseGestureDispatcherOptions } from './useGestureDispatcher';
import { ActiveToolContextProvider } from '../actions/activeToolContext';
import { DepRegistryProvider } from '../actions/depRegistry';
import { ActionsProvider, useActionsRegistry } from '../actions/ActionsProvider';
import type { Action } from '../actions/action';

type Step = [scale: number, rotation: number];

interface SurfaceProps {
  name: string;
  onStep?: (step: Step) => void | 'pass';
  onWheel?: () => void;
  spec?: Action['defaultBinding'];
  children?: ReactNode;
  pinch?: boolean;
  wheel?: boolean;
  onKey?: () => void;
  enabled?: Action['enabled'];
  views?: UseGestureDispatcherOptions['views'];
}

const NO_ENTRIES = new Map();

function Bound({ name, onStep, onWheel, spec, children, pinch = true, wheel = true, onKey, enabled, views }: SurfaceProps): ReactNode {
  const registry = useActionsRegistry()!;
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => (onStep ? registry.register({
    id: 'test.pinch', label: 'pinch', defaultBinding: spec ?? { kind: 'pinch' }, enabled,
    invoker: {
      timing: 'immediate',
      run: (_deps, params) => {
        const { scale, rotation } = params as { scale: number; rotation: number };
        return onStep([Number(scale.toFixed(6)), rotation]);
      },
    },
  }) : undefined), [registry, onStep, spec, enabled]);
  useEffect(() => (onWheel ? registry.register({
    id: 'test.wheel', label: 'wheel', defaultBinding: { kind: 'wheel', mods: { ctrl: true } },
    invoker: { timing: 'immediate', run: () => { onWheel(); } },
  }) : undefined), [registry, onWheel]);
  useEffect(() => (onKey ? registry.register({
    id: 'test.key', label: 'key', defaultBinding: { kind: 'key', key: 'x' },
    invoker: { timing: 'immediate', run: () => { onKey(); } },
  }) : undefined), [registry, onKey]);
  useGestureDispatcher({ canvasRef: ref, actions: registry, entriesById: NO_ENTRIES, views, channels: { pinch, wheel } });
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

  it('steps from its own first sample, not the last of a pinch whose end was missed', () => {
    const onStep = vi.fn();
    const { getByTestId } = render(<><Surface name="a" onStep={onStep} /><p data-testid="page" /></>);
    const a = getByTestId('a');
    gesture(a, 'gesturestart');
    gesture(a, 'gesturechange', 4);
    onStep.mockClear();
    gesture(getByTestId('page'), 'gesturestart');
    gesture(a, 'gesturechange', 1.5);
    gesture(a, 'gesturechange', 3);
    expect(onStep.mock.calls).toEqual([[[2, 0]]]);
  });
});

describe('a WebKit pinch whose end never reached the surface', () => {
  it('stops holding ctrl-wheel once its changes have stopped', () => {
    const pass = clock();
    const onWheel = vi.fn();
    const { getByTestId } = render(<Surface name="a" onStep={vi.fn()} onWheel={onWheel} />);
    const a = getByTestId('a');
    gesture(a, 'gesturestart');
    pass(200);
    gesture(a, 'gesturechange', 1.5);
    pass(200);
    ctrlWheel(a);
    expect(onWheel).not.toHaveBeenCalled();
    pass(100);
    ctrlWheel(a);
    expect(onWheel).toHaveBeenCalledOnce();
  });

  it('keeps the pinch through a pause', () => {
    const pass = clock();
    const onStep = vi.fn();
    const { getByTestId } = render(<Surface name="a" onStep={onStep} />);
    const a = getByTestId('a');
    gesture(a, 'gesturestart');
    pass(5000);
    expect(gesture(a, 'gesturechange', 2)).toBe(true);
    expect(onStep).toHaveBeenCalledOnce();
  });

  it('is over when a widget inside kept the end to itself', () => {
    const onWheel = vi.fn();
    const { getByTestId } = render(<Surface name="a" onStep={vi.fn()} onWheel={onWheel}><p data-testid="widget" /></Surface>);
    const widget = getByTestId('widget');
    widget.addEventListener('gestureend', (e) => { e.stopPropagation(); });
    gesture(widget, 'gesturestart');
    expect(gesture(widget, 'gestureend')).toBe(true);
    ctrlWheel(widget);
    expect(onWheel).toHaveBeenCalledOnce();
  });

  it('leaves later changes to another surface once a halt has run out', () => {
    const pass = clock();
    const onStep = vi.fn();
    const { getByTestId } = render(<><Surface name="a" onStep={vi.fn()} /><Surface name="b" onStep={onStep} /></>);
    const b = getByTestId('b');
    gesture(getByTestId('a'), 'gesturestart');
    act(() => { window.dispatchEvent(new Event('blur')); });
    gesture(b, 'gesturechange', 1.5);
    gesture(b, 'gesturechange', 2);
    expect(onStep).not.toHaveBeenCalled();
    pass(300);
    gesture(b, 'gesturechange', 4);
    expect(onStep.mock.calls).toEqual([[[2, 0]]]);
  });
});

describe('a WebKit pinch action that ends its own surface\'s part in it', () => {
  it('leaves ctrl-wheel to the surfaces that remain when it unmounts the surface', () => {
    const onWheel = vi.fn();
    const step = { run: (): void => {} };
    const onStep = (): void => { step.run(); };
    const { getByTestId, unmount } = render(<Surface name="a" onStep={onStep} />);
    const other = render(<Surface name="outer" onWheel={onWheel}><p data-testid="host" /></Surface>);
    const host = other.getByTestId('host');
    const a = getByTestId('a');
    host.append(a.parentElement!);
    step.run = unmount;
    gesture(a, 'gesturestart');
    gesture(a, 'gesturechange', 1.5);
    ctrlWheel(host);
    expect(onWheel).toHaveBeenCalledOnce();
  });

  it('dispatches nothing more after a blur during the step that claims it', () => {
    const onStep = vi.fn(() => { window.dispatchEvent(new Event('blur')); });
    const { getByTestId } = render(<Surface name="a" onStep={onStep} spec={OUTWARD} />);
    const a = getByTestId('a');
    gesture(a, 'gesturestart');
    gesture(a, 'gesturechange', 1.5);
    expect(gesture(a, 'gesturechange', 2)).toBe(true);
    expect(onStep).toHaveBeenCalledOnce();
  });
});

describe('a ctrl-wheel during a WebKit pinch', () => {
  it('runs on a surface beside the one the pinch is on', () => {
    const [onA, onB] = [vi.fn(), vi.fn()];
    const { getByTestId } = render(<><Surface name="a" onStep={vi.fn()} onWheel={onA} /><Surface name="b" onWheel={onB} /></>);
    gesture(getByTestId('a'), 'gesturestart');
    ctrlWheel(getByTestId('b'));
    ctrlWheel(getByTestId('a'));
    expect([onA.mock.calls.length, onB.mock.calls.length]).toEqual([0, 1]);
  });
});

describe('a WebKit pinch a widget inside the surface handles itself', () => {
  it('neither steps the surface nor is claimed by it', () => {
    const [onStep, onWheel] = [vi.fn(), vi.fn()];
    const { getByTestId } = render(<Surface name="a" onStep={onStep} onWheel={onWheel}><p data-testid="widget" /></Surface>);
    const widget = getByTestId('widget');
    for (const type of ['gesturestart', 'gesturechange']) widget.addEventListener(type, (e) => { e.preventDefault(); });
    gesture(widget, 'gesturestart');
    gesture(widget, 'gesturechange', 1.5);
    ctrlWheel(widget);
    expect(onStep).not.toHaveBeenCalled();
    expect(onWheel).toHaveBeenCalledOnce();
  });
});

describe('a WebKit pinch bound in one direction', () => {
  it('holds the page still from its start, in either direction', () => {
    const onStep = vi.fn();
    const { getByTestId } = render(<Surface name="a" onStep={onStep} spec={OUTWARD} />);
    const a = getByTestId('a');
    expect(gesture(a, 'gesturestart')).toBe(true);
    expect(gesture(a, 'gesturechange', 0.5)).toBe(true);
    expect(onStep).not.toHaveBeenCalled();
    expect(gesture(a, 'gesturechange', 1)).toBe(true);
    expect(onStep.mock.calls).toEqual([[[2, 0]]]);
  });

  it('is stepped by the surface around it in the direction it leaves', () => {
    const [onInner, onOuter] = [vi.fn(), vi.fn()];
    const inward = { kind: 'pinch', direction: 'in' } as const;
    const { getByTestId } = render(
      <Surface name="outer" onStep={onOuter} spec={inward}><Surface name="inner" onStep={onInner} spec={OUTWARD} /></Surface>,
    );
    const inner = getByTestId('inner');
    gesture(inner, 'gesturestart');
    gesture(inner, 'gesturechange', 0.5);
    expect([onInner.mock.calls.length, onOuter.mock.calls.length]).toEqual([0, 1]);
  });
});

it.each([true, false])('offers the first pinch change to the inner surface (directional: %s)', (directional) => {
  const onInner = vi.fn(() => directional ? undefined : 'pass' as const);
  const onOuter = vi.fn();
  const { getByTestId } = render(
    <Surface name="outer" onStep={onOuter}>
      <Surface name="inner" onStep={onInner} {...(directional ? { spec: OUTWARD } : {})} />
    </Surface>,
  );
  const inner = getByTestId('inner');
  expect(gesture(inner, 'gesturestart')).toBe(true);
  expect(gesture(inner, 'gesturechange', 1.5)).toBe(true);
  expect(onInner).toHaveBeenCalledOnce();
  expect(onOuter).toHaveBeenCalledTimes(directional ? 0 : 1);
});

it('lets the replacement owner hear changes that land inside the old halted owner', () => {
  const pass = clock();
  const onInner = vi.fn();
  const onOuter = vi.fn();
  const tree = (pinch: boolean) => <Surface name="outer" onStep={onOuter} pinch={pinch}>
    <Surface name="inner" onStep={onInner} />
  </Surface>;
  const { getByTestId, rerender } = render(tree(false));
  const inner = getByTestId('inner');
  const outer = getByTestId('outer');
  gesture(inner, 'gesturestart');
  gesture(inner, 'gesturechange', 1.5);
  expect(onInner).toHaveBeenCalledOnce();
  act(() => { window.dispatchEvent(new Event('blur')); });
  pass(300);
  rerender(tree(true));
  gesture(outer, 'gesturechange', 2);
  gesture(outer, 'gesturechange', 3);
  gesture(inner, 'gesturechange', 4);
  expect(onInner).toHaveBeenCalledOnce();
  expect(onOuter.mock.calls).toEqual([[[1.5, 0]], [[1.333333, 0]]]);
});

it('keeps the pinch surface holding the keys when an outer surface discards its wheel copy', () => {
  const outerKey = vi.fn();
  const innerKey = vi.fn();
  const onStep = vi.fn();
  const { getByTestId } = render(
    <Surface name="outer" onKey={outerKey}>
      <Surface name="inner" onStep={onStep} onKey={innerKey} wheel={false} />
    </Surface>,
  );
  const inner = getByTestId('inner');
  act(() => {
    inner.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, button: 0, buttons: 1 }));
    inner.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1 }));
  });
  gesture(inner, 'gesturestart');
  gesture(inner, 'gesturechange', 1.5);
  expect(onStep).toHaveBeenCalledOnce();
  ctrlWheel(inner);
  act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'x', code: 'KeyX', bubbles: true })); });
  expect(innerKey).toHaveBeenCalledOnce();
  expect(outerKey).not.toHaveBeenCalled();
});

it.each([false, true])('hands an expired nested halt to the outer surface after a claim: %s', (claimed) => {
  const pass = clock();
  const outer = vi.fn();
  const inner = vi.fn();
  const tree = (pinch: boolean) => <Surface name="outer" onStep={outer} pinch={pinch}>
    <Surface name="inner" onStep={inner} spec={OUTWARD} />
  </Surface>;
  const { getByTestId, rerender } = render(tree(false));
  const target = getByTestId('inner');
  gesture(target, 'gesturestart');
  if (claimed) gesture(target, 'gesturechange', 2);
  act(() => { window.dispatchEvent(new Event('blur')); });
  pass(251);
  rerender(tree(true));
  gesture(target, 'gesturechange', 0.75);
  expect(gesture(target, 'gesturechange', 0.5)).toBe(true);
  expect(outer).toHaveBeenCalledOnce();
  expect(inner).toHaveBeenCalledTimes(claimed ? 1 : 0);
});

it.each(['gesturestart', 'gesturechange'] as const)('leaves a %s the enclosing widget prevents after the inner hold', (type) => {
  const outer = vi.fn();
  const enabled = vi.fn(() => true as const);
  const { getByTestId } = render(<Surface name="outer" onStep={outer} enabled={enabled}>
    <div data-testid="widget"><Surface name="inner" onStep={vi.fn()} spec={OUTWARD} /></div>
  </Surface>);
  const target = getByTestId('inner');
  const widget = getByTestId('widget');
  const claim = vi.fn((e: Event) => { e.preventDefault(); });
  widget.addEventListener(type, claim);
  gesture(target, 'gesturestart');
  if (type === 'gesturestart') expect(enabled).not.toHaveBeenCalled();
  else gesture(target, 'gesturechange', 0.5);
  expect(claim).toHaveBeenCalledOnce();
  expect(outer).not.toHaveBeenCalled();
});

it('keeps wheel copies suppressed when a pinch closes its pinned view', () => {
  const step = vi.fn();
  const wheel = vi.fn();
  let open = true;
  const inset = {
    id: 'inset', dispatcher: createDispatcher(), affordanceAt: undefined, classifyTarget: undefined,
    clientToWorld: (x: number, y: number) => ({ x, y }),
  };
  const at = () => ({ id: open ? 'inset' : null });
  const views = { resolver: { at, begin: at, end() {} }, targets: () => open ? [inset] : [] };
  const { getByTestId } = render(<Surface name="surface" onStep={step} onWheel={wheel} views={views} />);
  const surface = getByTestId('surface');
  gesture(surface, 'gesturestart');
  gesture(surface, 'gesturechange', 1.5);
  expect(step).toHaveBeenCalledOnce();
  open = false;
  expect(gesture(surface, 'gesturechange', 2)).toBe(true);
  ctrlWheel(surface);
  expect(wheel).not.toHaveBeenCalled();
  expect(step).toHaveBeenCalledOnce();
});
