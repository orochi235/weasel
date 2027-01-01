/** Which of two nested surfaces a wheel, a WebKit pinch, a right-click or an OS drop goes to: the innermost it landed in, then the one around it. */
import { describe, expect, it, vi } from 'vitest';
import { act, render, waitFor } from '@testing-library/react';
import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { useGestureDispatcher } from './useGestureDispatcher';
import { ActiveToolContextProvider } from '../actions/activeToolContext';
import { DepRegistryProvider } from '../actions/depRegistry';
import { ActionsProvider, useActionsRegistry } from '../actions/ActionsProvider';
import type { Action } from '../actions/action';

const NO_ENTRIES = new Map();

function Root({ children }: { children: ReactNode }): ReactNode {
  return (
    <DepRegistryProvider>
      <ActionsProvider>
        <ActiveToolContextProvider>{children}</ActiveToolContextProvider>
      </ActionsProvider>
    </DepRegistryProvider>
  );
}

type Kind = 'wheel' | 'contextMenu' | 'click' | 'pinch' | 'drop';

/** A dispatcher on `surface` whose `kind` binding calls `run`, or binds nothing when `run` is absent. */
function WheelOn({ surface, run, kind, spec, wheelFirst }: {
  surface: RefObject<HTMLElement | null>; run?: () => void; kind: Kind; spec?: Action['defaultBinding'];
  wheelFirst?: () => boolean;
}): null {
  const registry = useActionsRegistry()!;
  useEffect(() => (run ? registry.register({
    id: `test.${kind}`,
    label: kind,
    defaultBinding: spec ?? { kind },
    invoker: { timing: 'immediate', run: () => run() },
  } satisfies Action) : undefined), [registry, run, kind, spec]);
  useGestureDispatcher({ canvasRef: surface, actions: registry, entriesById: NO_ENTRIES, wheelFirst });
  return null;
}

function Nested({ outer, inner, kind = 'wheel', innerSpec, outerSpec, outerFirst, noInner, innerKind }: {
  outer: () => void; inner?: () => void; kind?: Kind; innerSpec?: Action['defaultBinding']; outerSpec?: Action['defaultBinding'];
  outerFirst?: () => boolean; noInner?: boolean; innerKind?: Kind;
}): ReactNode {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLCanvasElement | null>(null);
  return (
    <div ref={outerRef}>
      <WheelOn surface={outerRef} run={outer} kind={kind} wheelFirst={outerFirst} {...(outerSpec ? { spec: outerSpec } : {})} />
      {noInner ? null : (
        <Root>
          <WheelOn surface={innerRef} kind={innerKind ?? kind} {...(inner ? { run: inner } : {})} {...(innerSpec ? { spec: innerSpec } : {})} />
          <canvas ref={innerRef} />
        </Root>
      )}
    </div>
  );
}

const wheel = (): void => {
  act(() => { document.querySelector('canvas')!.dispatchEvent(new WheelEvent('wheel', { deltaY: 1, bubbles: true, cancelable: true })); });
};

const rightClick = (): void => {
  act(() => { document.querySelector('canvas')!.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })); });
};

const pinch = (): void => {
  const c = document.querySelector('canvas')!;
  const gesture = (type: string, scale: number): Event =>
    Object.assign(new Event(type, { bubbles: true, cancelable: true }), { scale, rotation: 0, clientX: 0, clientY: 0 });
  act(() => {
    c.dispatchEvent(gesture('gesturestart', 1));
    c.dispatchEvent(gesture('gesturechange', 1.2));
    c.dispatchEvent(gesture('gestureend', 1.2));
  });
};

describe('a WebKit pinch on a surface nested in another', () => {
  it('goes to the inner surface, and not on to the outer one once taken', () => {
    const outer = vi.fn();
    const inner = vi.fn();
    render(<Root><Nested outer={outer} inner={inner} kind="pinch" /></Root>);
    pinch();
    expect([outer.mock.calls.length, inner.mock.calls.length]).toEqual([0, 1]);
  });

  it('goes on to the outer surface when the inner one binds no pinch', () => {
    const outer = vi.fn();
    render(<Root><Nested outer={outer} kind="pinch" /></Root>);
    pinch();
    expect(outer).toHaveBeenCalledTimes(1);
  });
});

describe('a right-click on a surface nested in another', () => {
  it('goes to the inner surface, and not on to the outer one once taken', () => {
    const outer = vi.fn();
    const inner = vi.fn();
    render(<Root><Nested outer={outer} inner={inner} kind="contextMenu" /></Root>);
    rightClick();
    expect([outer.mock.calls.length, inner.mock.calls.length]).toEqual([0, 1]);
  });

  it('goes on to the outer surface when the inner one binds no menu', () => {
    const outer = vi.fn();
    render(<Root><Nested outer={outer} kind="contextMenu" /></Root>);
    rightClick();
    expect(outer).toHaveBeenCalledTimes(1);
  });
});

const click = (): void => {
  const c = document.querySelector('canvas')!;
  act(() => {
    c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, button: 0, isPrimary: true }));
    c.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1, button: 0, isPrimary: true }));
  });
};

describe('a click on a surface nested in another', () => {
  it('goes to the inner surface alone', () => {
    const outer = vi.fn();
    const inner = vi.fn();
    render(<Root><Nested outer={outer} inner={inner} kind="click" /></Root>);
    click();
    expect([outer.mock.calls.length, inner.mock.calls.length]).toEqual([0, 1]);
  });
});

/** One canvas two dispatchers listen on, each from its own registry with a click binding. */
function Shared({ first, second }: { first: () => void; second: () => void }): ReactNode {
  const ref = useRef<HTMLCanvasElement | null>(null);
  return (
    <>
      <WheelOn surface={ref} run={first} kind="click" />
      <Root><WheelOn surface={ref} run={second} kind="click" /></Root>
      <canvas ref={ref} />
    </>
  );
}

describe('a WebKit pinch whose inner surface unmounts mid-gesture', () => {
  it('goes on to the outer surface for the rest of the gesture', () => {
    const outer = vi.fn();
    const inner = vi.fn();
    const { rerender } = render(<Root><Nested outer={outer} inner={inner} kind="pinch" /></Root>);
    const gesture = (type: string, scale: number): Event =>
      Object.assign(new Event(type, { bubbles: true, cancelable: true }), { scale, rotation: 0, clientX: 0, clientY: 0 });
    const c = document.querySelector('canvas')!;
    const host = c.parentElement!;
    act(() => {
      c.dispatchEvent(gesture('gesturestart', 1));
      c.dispatchEvent(gesture('gesturechange', 1.2));
    });
    rerender(<Root><Nested outer={outer} inner={inner} kind="pinch" noInner /></Root>);
    act(() => { host.dispatchEvent(gesture('gesturechange', 1.4)); });
    expect([outer.mock.calls.length, inner.mock.calls.length]).toEqual([1, 1]);
  });
});

describe('a click on an element two dispatchers share', () => {
  it('runs one of their click bindings, not both', () => {
    const first = vi.fn();
    const second = vi.fn();
    render(<Root><Shared first={first} second={second} /></Root>);
    click();
    expect(first.mock.calls.length + second.mock.calls.length).toBe(1);
  });
});

describe('a WebKit pinch the outer surface claimed at its start', () => {
  it('stays the outer surface\'s to its end, though the inner one binds a direction a later change takes', () => {
    const outer = vi.fn();
    const inner = vi.fn();
    const OUTWARD = { kind: 'pinch', direction: 'out' } as const;
    render(<Root><Nested outer={outer} inner={inner} kind="pinch" innerSpec={OUTWARD} /></Root>);
    const c = document.querySelector('canvas')!;
    const gesture = (type: string, scale: number): Event =>
      Object.assign(new Event(type, { bubbles: true, cancelable: true }), { scale, rotation: 0, clientX: 0, clientY: 0 });
    act(() => {
      c.dispatchEvent(gesture('gesturestart', 1));
      c.dispatchEvent(gesture('gesturechange', 0.9));
      c.dispatchEvent(gesture('gesturechange', 1.2));
      c.dispatchEvent(gesture('gestureend', 1.2));
    });
    expect([outer.mock.calls.length, inner.mock.calls.length]).toEqual([2, 0]);
  });
});

describe('a wheel over a surface nested in another', () => {
  it('goes to the inner surface, and not on to the outer one once taken', () => {
    const outer = vi.fn();
    const inner = vi.fn();
    render(<Root><Nested outer={outer} inner={inner} /></Root>);
    wheel();
    expect([outer.mock.calls.length, inner.mock.calls.length]).toEqual([0, 1]);
  });

  it('goes on to the outer surface when the inner one binds no wheel', () => {
    const outer = vi.fn();
    render(<Root><Nested outer={outer} /></Root>);
    wheel();
    expect(outer).toHaveBeenCalledTimes(1);
  });

  it('leaves the outer surface out when an element in the inner one handled it', () => {
    const outer = vi.fn();
    render(<Root><Nested outer={outer} /></Root>);
    document.querySelector('canvas')!.addEventListener('wheel', (e) => { e.preventDefault(); });
    wheel();
    expect(outer).not.toHaveBeenCalled();
  });
});

const dragEvent = (type: string): Event => Object.assign(new Event(type, { bubbles: true, cancelable: true }), {
  dataTransfer: { items: [], files: [new File(['x'], 'a.png', { type: 'image/png' })], dropEffect: 'none' },
  clientX: 0, clientY: 0, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false,
});

describe('an OS drop on a surface nested in another', () => {
  it('goes to the inner surface, and not on to the outer one once taken', async () => {
    const outer = vi.fn();
    const inner = vi.fn();
    render(<Root><Nested outer={outer} inner={inner} kind="drop" /></Root>);
    act(() => { document.querySelector('canvas')!.dispatchEvent(dragEvent('drop')); });
    await waitFor(() => { expect(inner).toHaveBeenCalledTimes(1); });
    await Promise.resolve();
    expect(outer).not.toHaveBeenCalled();
  });

  it('marks only the inner surface as a drop target while dragged over', () => {
    const { container } = render(<Root><Nested outer={vi.fn()} inner={vi.fn()} kind="drop" /></Root>);
    act(() => { document.querySelector('canvas')!.dispatchEvent(dragEvent('dragover')); });
    expect(document.querySelector('canvas')!.classList.contains('weasel-dropover')).toBe(true);
    expect((container.firstElementChild as HTMLElement).classList.contains('weasel-dropover')).toBe(false);
  });

  it('lets the outer surface handle a file the inner surface provisionally accepted', () => {
    const outer = vi.fn();
    const inner = vi.fn();
    const { container } = render(
      <Root>
        <Nested outer={outer} inner={inner} kind="drop"
          outerSpec={{ kind: 'drop', types: ['application/pdf'] }}
          innerSpec={{ kind: 'drop', types: ['image/*'] }} />
      </Root>,
    );
    const canvas = container.querySelector('canvas')!;
    const over = Object.assign(dragEvent('dragover'), { dataTransfer: { items: [], files: [], types: ['Files'] } });
    act(() => { canvas.dispatchEvent(over); });
    expect(over.defaultPrevented).toBe(true);
    expect(canvas.classList.contains('weasel-dropover')).toBe(true);
    const pdf = new File(['x'], 'a.pdf', { type: 'application/pdf' });
    const drop = Object.assign(dragEvent('drop'), { dataTransfer: { items: [], files: [pdf], types: ['Files'] } });
    act(() => { canvas.dispatchEvent(drop); });
    expect(drop.defaultPrevented).toBe(true);
    expect(inner).not.toHaveBeenCalled();
    expect(outer).toHaveBeenCalledOnce();
  });

  it('goes on to the outer surface when the inner one binds no drop', async () => {
    const outer = vi.fn();
    const { container } = render(<Root><Nested outer={outer} kind="drop" /></Root>);
    act(() => { document.querySelector('canvas')!.dispatchEvent(dragEvent('dragover')); });
    expect((container.firstElementChild as HTMLElement).classList.contains('weasel-dropover')).toBe(true);
    act(() => { document.querySelector('canvas')!.dispatchEvent(dragEvent('drop')); });
    await waitFor(() => { expect(outer).toHaveBeenCalledTimes(1); });
  });
});

describe('a wheel over a surface nested in one that asks for it first', () => {
  it('goes to the outer surface alone while it asks, and to the inner one while it does not', () => {
    const outer = vi.fn();
    const inner = vi.fn();
    let first = true;
    render(<Root><Nested outer={outer} inner={inner} outerFirst={() => first} /></Root>);
    wheel();
    expect([outer.mock.calls.length, inner.mock.calls.length]).toEqual([1, 0]);
    first = false;
    wheel();
    expect([outer.mock.calls.length, inner.mock.calls.length]).toEqual([1, 1]);
  });
});

it('suppresses an inner WebKit pinch wheel copy ahead of an outer wheel-first binding', () => {
  const outer = vi.fn();
  render(
    <Root>
      <Nested outer={outer} inner={vi.fn()} innerKind="pinch" outerFirst={() => true} outerSpec={{ kind: 'wheel', mods: { ctrl: true } }} />
    </Root>,
  );
  const canvas = document.querySelector('canvas')!;
  const copy = new WheelEvent('wheel', { deltaY: 1, ctrlKey: true, bubbles: true, cancelable: true });
  act(() => {
    canvas.dispatchEvent(new Event('gesturestart', { bubbles: true, cancelable: true }));
    canvas.dispatchEvent(copy);
    canvas.dispatchEvent(new Event('gestureend', { bubbles: true, cancelable: true }));
  });
  expect(copy.defaultPrevented).toBe(true);
  expect(outer).not.toHaveBeenCalled();
  canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: 1, ctrlKey: true, bubbles: true, cancelable: true }));
  expect(outer).toHaveBeenCalledOnce();
});

it('leaves a direct wheel that an ancestor already canceled', () => {
  const outer = vi.fn();
  const { container } = render(<Root><Nested outer={outer} noInner /></Root>);
  container.addEventListener('wheel', (e) => { e.preventDefault(); }, { capture: true });
  container.firstElementChild!.dispatchEvent(new WheelEvent('wheel', { deltaY: 1, bubbles: true, cancelable: true }));
  expect(outer).not.toHaveBeenCalled();
});

describe('a wheel over a nested surface while the outer one changes whether it asks first', () => {
  it('is offered to the outer surface once when it stops asking as it hears the wheel', () => {
    let first = true;
    const asked = vi.fn(() => first);
    const outer = vi.fn(() => { first = false; return 'pass' as const; });
    render(<Root><Nested outer={outer} outerFirst={asked} /></Root>);
    wheel();
    expect(outer).toHaveBeenCalledOnce();
    expect(asked).toHaveBeenCalledOnce();
  });

  it('is still offered to the outer surface when it starts asking after leaving the wheel to the inner one', () => {
    let first = false;
    const outer = vi.fn();
    render(<Root><Nested outer={outer} outerFirst={() => first} /></Root>);
    document.querySelector('canvas')!.addEventListener('wheel', () => { first = true; });
    wheel();
    expect(outer).toHaveBeenCalledOnce();
  });
});
