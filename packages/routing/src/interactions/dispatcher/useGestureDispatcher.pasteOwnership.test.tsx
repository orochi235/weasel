/**
 * Every dispatcher on the page hears `paste` on `window`. One paste is
 * ingested once: by the active input scope, and not after something else
 * has claimed the event.
 */
import { describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { createDispatcher } from './dispatcher';
import { useGestureDispatcher, type UseGestureDispatcherOptions } from './useGestureDispatcher';
import { ActiveToolContextProvider } from '../actions/activeToolContext';
import { DepRegistryProvider } from '../actions/depRegistry';
import { ActionsProvider, useActionsRegistry } from '../actions/ActionsProvider';
import { InputScope } from '../actions/inputScope';
import type { Action } from '../actions/action';

const NO_ENTRIES = new Map();
const NO_ELEMENT = { current: null };

function Bound({ run, surface = NO_ELEMENT, views, only, extra, wheel = true }: {
  run: () => void | 'pass';
  surface?: RefObject<HTMLDivElement | null>;
  views?: UseGestureDispatcherOptions['views'];
  only?: string | null;
  wheel?: boolean;
  extra?: Action;
}): ReactNode {
  const registry = useActionsRegistry()!;
  useEffect(() => registry.register({
    id: 'test.paste',
    label: 'Paste',
    defaultBinding: only === undefined ? { kind: 'paste' } : [{ spec: { kind: 'paste' }, opts: { views: [only] } }],
    invoker: { timing: 'immediate', run: () => run() },
  } satisfies Action), [registry, run, only]);
  useEffect(() => extra ? registry.register(extra) : undefined, [registry, extra]);
  useGestureDispatcher({ canvasRef: surface, actions: registry, entriesById: NO_ENTRIES, views, channels: { wheel } });
  return null;
}

function Root({ children }: { children: ReactNode }): ReactNode {
  return (
    <DepRegistryProvider>
      <ActionsProvider>
        <ActiveToolContextProvider>{children}</ActiveToolContextProvider>
      </ActionsProvider>
    </DepRegistryProvider>
  );
}

function paste(): Event {
  const ev = new Event('paste', { cancelable: true });
  const file = new File(['x'], 'a.png', { type: 'image/png' });
  Object.assign(ev, { clipboardData: { files: [file], getData: () => '' } });
  act(() => { window.dispatchEvent(ev); });
  return ev;
}

describe('a paste several dispatchers bind', () => {
  it('runs once across separate roots', () => {
    const a = vi.fn();
    const b = vi.fn();
    render(<><Root><Bound run={a} /></Root><Root><Bound run={b} /></Root></>);
    paste();
    expect(a.mock.calls.length + b.mock.calls.length).toBe(1);
  });

  it('runs once across two input scopes under one root', () => {
    const a = vi.fn();
    const b = vi.fn();
    render(
      <Root>
        <InputScope><Bound run={a} /></InputScope>
        <InputScope><Bound run={b} /></InputScope>
      </Root>,
    );
    paste();
    expect(a.mock.calls.length + b.mock.calls.length).toBe(1);
  });

  it('leaves a paste the page already claimed alone', () => {
    const run = vi.fn();
    render(<Root><Bound run={run} /></Root>);
    const claim = (e: Event): void => e.preventDefault();
    window.addEventListener('paste', claim, { capture: true });
    try {
      paste();
    } finally {
      window.removeEventListener('paste', claim, { capture: true });
    }
    expect(run).not.toHaveBeenCalled();
  });

  it('falls through to the other dispatcher on the surface when the one holding the keys binds none', () => {
    const run = vi.fn();
    function Bare({ surface }: { surface: RefObject<HTMLDivElement | null> }): null {
      useGestureDispatcher({ canvasRef: surface, actions: useActionsRegistry()!, entriesById: NO_ENTRIES });
      return null;
    }
    function Pane(): ReactNode {
      const surfaceRef = useRef<HTMLDivElement | null>(null);
      return (
        <div ref={surfaceRef} data-name="pane">
          <Root><Bare surface={surfaceRef} /></Root>
          <Bound run={run} surface={surfaceRef} />
        </div>
      );
    }
    render(<Root><Pane /></Root>);
    const pane = document.querySelector('[data-name="pane"]')!;
    act(() => { pane.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); });
    expect(paste().defaultPrevented).toBe(true);
    expect(run).toHaveBeenCalledOnce();
  });

  it('falls through to the other dispatcher on the surface when the one holding the keys has its ingest channel off', () => {
    const run = vi.fn();
    function NoIngest({ surface }: { surface: RefObject<HTMLDivElement | null> }): null {
      useGestureDispatcher({
        canvasRef: surface, actions: useActionsRegistry()!, entriesById: NO_ENTRIES, channels: { ingest: false },
      });
      return null;
    }
    function Pane(): ReactNode {
      const surfaceRef = useRef<HTMLDivElement | null>(null);
      return (
        <div ref={surfaceRef} data-name="pane">
          <Root><NoIngest surface={surfaceRef} /></Root>
          <Bound run={run} surface={surfaceRef} />
        </div>
      );
    }
    render(<Root><Pane /></Root>);
    const pane = document.querySelector('[data-name="pane"]')!;
    act(() => { pane.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); });
    expect(paste().defaultPrevented).toBe(true);
    expect(run).toHaveBeenCalledOnce();
  });
});

function splitViews() {
  const at = (_id: number | null, x: number) => ({ id: x >= 100 ? 'panel' : null });
  const pinned = new Map<number, string | null>();
  const target = {
    id: 'panel', dispatcher: createDispatcher(), affordanceAt: undefined, classifyTarget: undefined, clientToWorld: undefined,
  };
  return {
    targets: () => [target],
    resolver: {
      at: (id: number | null, x: number) => ({ id: id !== null && pinned.has(id) ? pinned.get(id)! : at(id, x).id }),
      begin: (id: number, x: number) => {
        const route = at(id, x);
        pinned.set(id, route.id);
        return route;
      },
      end: (id: number) => { pinned.delete(id); },
    },
  };
}

function pointer(pane: Element, type: string, clientX: number, pointerId = 1, pointerType = 'mouse', buttons = type === 'pointerdown' ? 1 : 0): void {
  act(() => {
    pane.dispatchEvent(new PointerEvent(type, {
      clientX, pointerId, pointerType, button: 0, buttons, bubbles: true,
    }));
  });
}

it('resolves a relayed paste at a wheel point the ingest peer did not route', () => {
  const run = vi.fn();
  function Keys({ surface }: { surface: RefObject<HTMLDivElement | null> }): null {
    useGestureDispatcher({
      canvasRef: surface, actions: useActionsRegistry()!, entriesById: NO_ENTRIES, channels: { ingest: false },
    });
    return null;
  }
  const views = splitViews();
  function Pane(): ReactNode {
    const surface = useRef<HTMLDivElement | null>(null);
    return <div ref={surface} data-testid="pane">
      <Root><Keys surface={surface} /></Root>
      <Bound run={run} surface={surface} views={views} only="panel" wheel={false} />
    </div>;
  }
  const { getByTestId } = render(<Root><Pane /></Root>);
  const pane = getByTestId('pane');
  pointer(pane, 'pointerdown', 10);
  pointer(pane, 'pointerup', 10);
  pointer(pane, 'pointermove', 10);
  act(() => { pane.dispatchEvent(new WheelEvent('wheel', { clientX: 150, deltaY: 1, bubbles: true })); });
  expect(paste().defaultPrevented).toBe(true);
  expect(run).toHaveBeenCalledOnce();
});

it('keeps the paste point when a modifier repeats a pen move in another view', () => {
  const views = splitViews();
  const run = vi.fn();
  function Pane(): ReactNode {
    const surface = useRef<HTMLDivElement | null>(null);
    return <div ref={surface} data-testid="pane"><Bound run={run} surface={surface} views={views} only={null} /></div>;
  }
  const { getByTestId } = render(<Root><Pane /></Root>);
  const pane = getByTestId('pane');
  pointer(pane, 'pointerdown', 150, 1, 'pen');
  pointer(pane, 'pointermove', 10, 2);
  act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift', shiftKey: true })); });
  expect(paste().defaultPrevented).toBe(true);
  expect(run).toHaveBeenCalledOnce();
});

it('offers a declined paste only once to a dispatcher sharing the keys', () => {
  const run = vi.fn(() => 'pass' as const);
  function Relay({ surface }: { surface: RefObject<HTMLDivElement | null> }): null {
    useGestureDispatcher({
      canvasRef: surface, actions: useActionsRegistry()!, entriesById: NO_ENTRIES, channels: { ingest: false },
    });
    return null;
  }
  function Pane(): ReactNode {
    const surface = useRef<HTMLDivElement | null>(null);
    return <div ref={surface} data-testid="pane"><Bound run={run} surface={surface} /><Relay surface={surface} /></div>;
  }
  const { getByTestId } = render(<Root><Pane /></Root>);
  pointer(getByTestId('pane'), 'pointerdown', 10);
  pointer(getByTestId('pane'), 'pointerup', 10);
  expect(paste().defaultPrevented).toBe(false);
  expect(run).toHaveBeenCalledOnce();
});

it('keeps the release view after the pointer pin ends', () => {
  const views = splitViews();
  const run = vi.fn();
  function Pane(): ReactNode {
    const surface = useRef<HTMLDivElement | null>(null);
    return <div ref={surface} data-testid="pane"><Bound run={run} surface={surface} views={views} only={null} /></div>;
  }
  const { getByTestId } = render(<Root><Pane /></Root>);
  const pane = getByTestId('pane');
  pointer(pane, 'pointerdown', 10);
  pointer(pane, 'pointermove', 150, 1, 'mouse', 1);
  pointer(pane, 'pointerup', 150);
  expect(paste().defaultPrevented).toBe(true);
  expect(run).toHaveBeenCalledOnce();
});

it('leaves a paste in a shadow field that moves focus during its handler', () => {
  const run = vi.fn();
  render(<Root><Bound run={run} /></Root>);
  const host = document.createElement('div');
  document.body.append(host);
  try {
    const root = host.attachShadow({ mode: 'open' });
    const field = document.createElement('input');
    const button = document.createElement('button');
    root.append(field, button);
    field.focus();
    field.addEventListener('paste', () => { button.focus(); });
    const event = Object.assign(new Event('paste', { bubbles: true, composed: true, cancelable: true }), {
      clipboardData: { files: [new File(['x'], 'a.png', { type: 'image/png' })], getData: () => '' },
    });
    act(() => { field.dispatchEvent(event); });
    expect(root.activeElement).toBe(button);
    expect(event.defaultPrevented).toBe(false);
    expect(run).not.toHaveBeenCalled();
  } finally {
    host.remove();
  }
});

it('keeps the outer paste route when a pointer enters a nested dispatcher', () => {
  const views = splitViews();
  const run = vi.fn();
  function Nested(): ReactNode {
    const ref = useRef<HTMLDivElement | null>(null);
    useGestureDispatcher({ canvasRef: ref, actions: useActionsRegistry()!, entriesById: NO_ENTRIES, channels: { keyboard: false } });
    return <div ref={ref} data-testid="nested" />;
  }
  function Pane(): ReactNode {
    const surface = useRef<HTMLDivElement | null>(null);
    return <div ref={surface} data-testid="pane">
      <Bound run={run} surface={surface} views={views} only={null} />
      <Root><Nested /></Root>
    </div>;
  }
  const { getByTestId } = render(<Root><Pane /></Root>);
  pointer(getByTestId('pane'), 'pointerdown', 10);
  pointer(getByTestId('pane'), 'pointerup', 10);
  pointer(getByTestId('nested'), 'pointermove', 150);
  expect(paste().defaultPrevented).toBe(true);
  expect(run).toHaveBeenCalledOnce();
});

it('uses the held gesture route for a wheel followed by a paste', () => {
  const views = splitViews();
  const run = vi.fn();
  const drag: Action = {
    id: 'test.drag', label: 'Drag', defaultBinding: { kind: 'drag' },
    invoker: { timing: 'ongoing', start: () => ({ onMove() {} }) },
  };
  function Pane(): ReactNode {
    const surface = useRef<HTMLDivElement | null>(null);
    return <div ref={surface} data-testid="pane"><Bound run={run} surface={surface} views={views} only={null} extra={drag} /></div>;
  }
  const { getByTestId } = render(<Root><Pane /></Root>);
  const pane = getByTestId('pane');
  pointer(pane, 'pointerdown', 10);
  pointer(pane, 'pointermove', 150, 1, 'mouse', 1);
  act(() => { pane.dispatchEvent(new WheelEvent('wheel', { clientX: 150, deltaY: 1, bubbles: true })); });
  expect(paste().defaultPrevented).toBe(true);
  expect(run).toHaveBeenCalledOnce();
});

it('uses the pinned WebKit pinch view for paste despite a drifting focal point', () => {
  const views = splitViews();
  const run = vi.fn();
  const pinch: Action = {
    id: 'test.pinch', label: 'Pinch', defaultBinding: { kind: 'pinch' },
    invoker: { timing: 'immediate', run() {} },
  };
  function Pane(): ReactNode {
    const surface = useRef<HTMLDivElement | null>(null);
    return <div ref={surface} data-testid="pane"><Bound run={run} surface={surface} views={views} only="panel" extra={pinch} /></div>;
  }
  const { getByTestId } = render(<Root><Pane /></Root>);
  const pane = getByTestId('pane');
  pointer(pane, 'pointerdown', 10);
  pointer(pane, 'pointerup', 10);
  act(() => {
    pane.dispatchEvent(Object.assign(new Event('gesturestart', { bubbles: true, cancelable: true }), { clientX: 150, clientY: 0, scale: 1 }));
    pane.dispatchEvent(Object.assign(new Event('gesturechange', { bubbles: true, cancelable: true }), { clientX: 10, clientY: 0, scale: 1.3 }));
  });
  expect(paste().defaultPrevented).toBe(true);
  expect(run).toHaveBeenCalledOnce();
});
