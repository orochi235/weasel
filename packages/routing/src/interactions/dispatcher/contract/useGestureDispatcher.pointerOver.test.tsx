/** Whether the pointer is over a surface: per pointer, and not while it is over a surface nested inside. */
import { describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { heldPointers } from '@weasel-js/gestures';
import { useGestureDispatcher, type DispatcherViewTarget, type UseGestureDispatcherOptions } from '../useGestureDispatcher';
import { createDispatcher } from '../dispatcher';
import { ActiveToolContextProvider } from '../../actions/activeToolContext';
import { DepRegistryProvider } from '../../actions/depRegistry';
import { ActionsProvider, useActionsRegistry } from '../../actions/ActionsProvider';
import type { Action } from '../../actions/action';
import type { DispatcherChannels } from './gestureDispatcherOptions';
import { heldKeySpec } from '../../actions/toolOffhand';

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

/** A dispatcher on `surface` that peeks while Alt is held over it, and hears hovers with a cursor. */
function Surface({ surface, peeking = () => {}, hovered = () => {}, channels }: {
  surface: RefObject<HTMLElement | null>;
  peeking?: (on: boolean) => void;
  hovered?: () => void;
  channels?: DispatcherChannels;
}): null {
  const registry = useActionsRegistry()!;
  useEffect(() => {
    const offs = [
      registry.register({
        id: 'test.peek', label: 'Peek',
        defaultBinding: [{ spec: heldKeySpec('Alt'), opts: { over: true } }],
        invoker: { timing: 'ongoing', start: () => { peeking(true); return { onEnd: () => peeking(false) }; } },
      } satisfies Action),
      registry.register({
        id: 'test.hover', label: 'Hover', defaultBinding: { kind: 'hover' }, cursor: 'crosshair',
        invoker: { timing: 'immediate', run: () => hovered() },
      } satisfies Action),
      registry.register({
        id: 'test.drag', label: 'Drag', defaultBinding: { kind: 'drag' }, cursor: 'grab',
        invoker: { timing: 'ongoing', start: () => ({ onMove: () => {}, onEnd: () => {} }) },
      } satisfies Action),
    ];
    return () => { for (const off of offs) off?.(); };
  }, [registry, peeking, hovered]);
  useGestureDispatcher({ canvasRef: surface, actions: registry, entriesById: NO_ENTRIES, classifyTarget: () => ({ bodyTarget: 'empty' }), ...(channels ? { channels } : {}) });
  return null;
}

const alt = (type: 'keydown' | 'keyup'): void => {
  act(() => { window.dispatchEvent(new KeyboardEvent(type, { key: 'Alt', code: 'AltLeft', altKey: type === 'keydown', cancelable: true })); });
};
const pointer = (el: Element, type: string, pointerId: number, bubbles = type !== 'pointerleave'): void => {
  act(() => { el.dispatchEvent(new PointerEvent(type, { pointerId, bubbles, clientX: 5, clientY: 5 })); });
};

it('can disable hover dispatch and idle cursors while keeping pointer input', () => {
  const hovered = vi.fn();
  const peeking = vi.fn();
  function One() {
    const ref = useRef<HTMLCanvasElement | null>(null);
    return <><Surface surface={ref} hovered={hovered} peeking={peeking} channels={{ pointer: true, hover: false }} /><canvas ref={ref} /></>;
  }
  render(<Root><One /></Root>);
  const canvas = document.querySelector('canvas')!;
  pointer(canvas, 'pointermove', 1);
  expect(hovered).not.toHaveBeenCalled();
  expect(canvas.style.cursor).toBe('');
  alt('keydown');
  expect(peeking).toHaveBeenCalledWith(true);
  alt('keyup');
});

describe('one pointer leaving a canvas', () => {
  it('leaves an over binding engaged while another pointer is still over it', () => {
    const peeking = vi.fn();
    function One(): ReactNode {
      const ref = useRef<HTMLCanvasElement | null>(null);
      return <><Surface surface={ref} peeking={peeking} /><canvas ref={ref} /></>;
    }
    render(<Root><One /></Root>);
    const canvas = document.querySelector('canvas')!;
    pointer(canvas, 'pointerover', 1);
    alt('keydown');
    expect(peeking.mock.calls).toEqual([[true]]);
    pointer(canvas, 'pointerover', 2);
    pointer(canvas, 'pointerleave', 2);
    expect(peeking.mock.calls).toEqual([[true]]);
    pointer(canvas, 'pointerleave', 1);
    expect(peeking.mock.calls).toEqual([[true], [false]]);
  });
});

describe.each([
  ['the pointer channel', undefined],
  ['the hover channel alone', { pointer: false, hover: true } satisfies DispatcherChannels],
])('a pointer over a surface nested in another, with %s', (_name, channels) => {
  function Nested({ outerPeek, outerHover }: { outerPeek: (on: boolean) => void; outerHover: () => void }): ReactNode {
    const outerRef = useRef<HTMLDivElement | null>(null);
    const innerRef = useRef<HTMLCanvasElement | null>(null);
    return (
      <div ref={outerRef}>
        <Surface surface={outerRef} peeking={outerPeek} hovered={outerHover} {...(channels ? { channels } : {})} />
        <Root>
          <Surface surface={innerRef} />
          <canvas ref={innerRef} />
        </Root>
      </div>
    );
  }

  it('is not over the outer surface, which hears no hover and shows no cursor', () => {
    const peek = vi.fn();
    const hovered = vi.fn();
    const { container } = render(<Root><Nested outerPeek={peek} outerHover={hovered} /></Root>);
    const outer = container.firstElementChild as HTMLElement;
    const inner = document.querySelector('canvas')!;
    pointer(inner, 'pointermove', 1);
    alt('keydown');
    expect(hovered).not.toHaveBeenCalled();
    expect(peek).not.toHaveBeenCalled();
    expect(outer.style.cursor).toBe('');
  });

  it('never starts the outer held binding when the pointer enters directly over the inner surface', () => {
    const peek = vi.fn();
    const { container } = render(<Root><Nested outerPeek={peek} outerHover={() => {}} /></Root>);
    const outer = container.firstElementChild!;
    const inner = outer.querySelector('canvas')!;
    alt('keydown');
    pointer(inner, 'pointerover', 1);
    pointer(outer, 'pointerenter', 1, false);
    expect(peek).not.toHaveBeenCalled();
  });

  it('sees a move stopped by a control inside the nested surface', () => {
    const peek = vi.fn();
    const { container } = render(<Root><Nested outerPeek={peek} outerHover={() => {}} /></Root>);
    const outer = container.firstElementChild!;
    const inner = outer.querySelector('canvas')!;
    pointer(outer, 'pointermove', 1);
    alt('keydown');
    inner.addEventListener('pointermove', (event) => event.stopPropagation(), { once: true });
    pointer(inner, 'pointermove', 1);
    expect(peek.mock.calls).toEqual([[true], [false]]);
  });

  it('does not restore the outer cursor on a nested release', async () => {
    const { container } = render(<Root><Nested outerPeek={() => {}} outerHover={() => {}} /></Root>);
    const outer = container.firstElementChild as HTMLElement;
    const inner = document.querySelector('canvas')!;
    pointer(outer, 'pointermove', 1);
    pointer(inner, 'pointermove', 1);
    pointer(inner, 'pointerdown', 1, true);
    pointer(inner, 'pointerup', 1, true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(outer.style.cursor).toBe('');
  });

  it.each([true, false])('uses the physical hit for a captured release (outer hit: %s)', async (outerHit) => {
    const { container } = render(<Root><Nested outerPeek={() => {}} outerHover={() => {}} /></Root>);
    const outer = container.firstElementChild as HTMLElement;
    const inner = outer.querySelector('canvas')!;
    const descriptors = {
      elementFromPoint: Object.getOwnPropertyDescriptor(document, 'elementFromPoint'),
      hasPointerCapture: Object.getOwnPropertyDescriptor(inner, 'hasPointerCapture'),
    };
    Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: () => outerHit ? outer : inner });
    Object.defineProperty(inner, 'hasPointerCapture', { configurable: true, value: () => true });
    try {
      pointer(outer, 'pointermove', 1);
      pointer(inner, 'pointermove', 1);
      pointer(inner, 'pointerdown', 1);
      pointer(inner, 'pointerup', 1);
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(outer.style.cursor).toBe(outerHit ? 'grab' : '');
    } finally {
      if (descriptors.elementFromPoint) Object.defineProperty(document, 'elementFromPoint', descriptors.elementFromPoint);
      else Reflect.deleteProperty(document, 'elementFromPoint');
      if (descriptors.hasPointerCapture) Object.defineProperty(inner, 'hasPointerCapture', descriptors.hasPointerCapture);
      else Reflect.deleteProperty(inner, 'hasPointerCapture');
    }
  });

  it('releases the outer surface once the pointer moves on from it into the nested one', () => {
    const peek = vi.fn();
    const hovered = vi.fn();
    const { container } = render(<Root><Nested outerPeek={peek} outerHover={hovered} /></Root>);
    const outer = container.firstElementChild as HTMLElement;
    const inner = document.querySelector('canvas')!;
    pointer(outer, 'pointermove', 1);
    expect(outer.style.cursor).toBe('grab');
    pointer(inner, 'pointermove', 1);
    expect(outer.style.cursor).toBe('');
    pointer(outer, 'pointermove', 1);
    alt('keydown');
    expect(peek.mock.calls).toEqual([[true]]);
    pointer(inner, 'pointermove', 1);
    expect(peek.mock.calls).toEqual([[true], [false]]);
  });
});

describe("a hover-only surface with hover: 'through'", () => {
  it('keeps hearing hovers over a surface nested in it', () => {
    const hovered = vi.fn();
    function Nested(): ReactNode {
      const outerRef = useRef<HTMLDivElement | null>(null);
      const innerRef = useRef<HTMLCanvasElement | null>(null);
      return (
        <div ref={outerRef}>
          <Surface surface={outerRef} hovered={hovered} channels={{ pointer: false, hover: 'through' }} />
          <Root>
            <Surface surface={innerRef} />
            <canvas ref={innerRef} />
          </Root>
        </div>
      );
    }
    const { container } = render(<Root><Nested /></Root>);
    const inner = document.querySelector('canvas')!;
    pointer(inner, 'pointermove', 1);
    expect(hovered).toHaveBeenCalled();
    pointer(inner, 'pointerup', 1, true);
    expect((container.firstElementChild as HTMLElement).style.cursor).toBe('grab');
  });
});

it('keeps pointer reach when the channels rebind around a resting pointer', () => {
  const peeking = vi.fn();
  function One({ wheel }: { wheel: boolean }) {
    const surface = useRef<HTMLCanvasElement | null>(null);
    return <><Surface surface={surface} peeking={peeking} channels={{ wheel }} /><canvas ref={surface} /></>;
  }
  const { rerender, container } = render(<Root><One wheel={false} /></Root>);
  pointer(container.querySelector('canvas')!, 'pointerover', 1);
  rerender(<Root><One wheel /></Root>);
  alt('keydown');
  expect(peeking.mock.calls).toEqual([[true]]);
});

it('follows the first pointer event and later keys into an adopted canvas’s document', () => {
  const canvas = document.body.appendChild(document.createElement('canvas'));
  const iframe = document.body.appendChild(document.createElement('iframe'));
  const peeking = vi.fn();
  function Adopted() {
    const surface = useRef(canvas);
    return <Surface surface={surface} peeking={peeking} />;
  }
  const { rerender, unmount } = render(<Root><Adopted /></Root>);
  const page = iframe.contentDocument!;
  try {
    page.body.append(page.adoptNode(canvas));
    pointer(canvas, 'pointerover', 1);
    alt('keydown');
    expect(peeking).not.toHaveBeenCalled();
    act(() => page.defaultView!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Alt', altKey: true })));
    expect(peeking.mock.calls).toEqual([[true]]);
    rerender(<Root><Adopted /></Root>);
    expect(peeking.mock.calls).toEqual([[true]]);
    act(() => page.defaultView!.dispatchEvent(new Event('blur')));
    expect(peeking.mock.calls).toEqual([[true], [false]]);
  } finally {
    unmount();
    iframe.remove();
    canvas.remove();
  }
});

describe('a pointer captured by the surface', () => {
  it('is not over it once a captured move goes outside it', () => {
    const peeking = vi.fn();
    function One(): ReactNode {
      const ref = useRef<HTMLCanvasElement | null>(null);
      return <><Surface surface={ref} peeking={peeking} channels={{ pointer: false, hover: false }} /><canvas ref={ref} /></>;
    }
    render(<Root><One /></Root>);
    const canvas = document.querySelector('canvas')!;
    canvas.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: 0, width: 100, height: 100 });
    canvas.hasPointerCapture = () => true;
    const move = (x: number): void => {
      act(() => { canvas.dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, bubbles: true, clientX: x, clientY: 5, buttons: 1 })); });
    };
    move(5);
    alt('keydown');
    expect(peeking.mock.calls).toEqual([[true]]);
    move(500);
    expect(peeking.mock.calls).toEqual([[true], [false]]);
    alt('keyup');
    alt('keydown');
    expect(peeking.mock.calls).toEqual([[true], [false]]);
    act(() => { canvas.dispatchEvent(new PointerEvent('pointerup', {
      pointerId: 1, bubbles: true, clientX: 5, clientY: 5, pointerType: 'mouse', altKey: true,
    })); });
    expect(peeking.mock.calls).toEqual([[true], [false], [true]]);
  });
});

describe('a keyboard-only surface with an inset view', () => {
  it('resolves a key bound over the inset in the inset the pointer moved into', () => {
    const inset = vi.fn();
    const viewAt = (_id: number | null, x: number): { id: string | null } => ({ id: x >= 100 ? 'inset' : null });
    const target: DispatcherViewTarget = {
      id: 'inset', dispatcher: createDispatcher(), affordanceAt: undefined, classifyTarget: undefined, clientToWorld: undefined,
    };
    function KeysOnly(): ReactNode {
      const ref = useRef<HTMLCanvasElement | null>(null);
      const registry = useActionsRegistry()!;
      useEffect(() => registry.register({
        id: 'test.insetKey', label: 'Inset key',
        defaultBinding: [{ spec: { kind: 'key', key: 'i' }, opts: { over: true, views: ['inset'] } }],
        invoker: { timing: 'immediate', run: () => inset() },
      } satisfies Action), [registry]);
      useGestureDispatcher({
        canvasRef: ref, actions: registry, entriesById: NO_ENTRIES, channels: { pointer: false, hover: false },
        views: { targets: () => [target], resolver: { at: viewAt, begin: viewAt, end: () => {} } },
      });
      return <canvas ref={ref} />;
    }
    render(<Root><KeysOnly /></Root>);
    const canvas = document.querySelector('canvas')!;
    const move = (x: number): void => {
      act(() => { canvas.dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, bubbles: true, clientX: x, clientY: 5 })); });
    };
    move(5);
    move(150);
    act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'i', code: 'KeyI', cancelable: true })); });
    expect(inset).toHaveBeenCalledOnce();
  });
});

/** A keyboard-only surface whose right half, from x 100, is an inset view, with `actions` registered. */
function insetSurface(actions: Action[], pointer = false) {
  const viewAt = (_id: number | null, x: number): { id: string | null } => ({ id: x >= 100 ? 'inset' : null });
  const target: DispatcherViewTarget = {
    id: 'inset', dispatcher: createDispatcher(), affordanceAt: undefined, classifyTarget: undefined, clientToWorld: undefined,
  };
  const pins = new Map<number, string | null>();
  const resolver = {
    at: (id: number | null, x: number) => ({ id: id !== null && pins.has(id) ? pins.get(id)! : viewAt(id, x).id }),
    begin: (id: number, x: number) => {
      const at = viewAt(id, x);
      pins.set(id, at.id);
      return at;
    },
    end: (id: number) => { pins.delete(id); },
  };
  function KeysOnly(): ReactNode {
    const ref = useRef<HTMLCanvasElement | null>(null);
    const registry = useActionsRegistry()!;
    useEffect(() => {
      const offs = actions.map((a) => registry.register(a));
      return () => { for (const off of offs) off?.(); };
    }, [registry]);
    useGestureDispatcher({
      canvasRef: ref, actions: registry, entriesById: NO_ENTRIES, channels: { pointer, hover: false },
      views: { targets: () => [target], resolver },
    });
    return <canvas ref={ref} />;
  }
  render(<Root><KeysOnly /></Root>);
  const canvas = document.querySelector('canvas')!;
  return {
    press: (type: 'pointerdown' | 'pointerup', clientX: number): void => {
      act(() => { canvas.dispatchEvent(new PointerEvent(type, {
        pointerId: 1, pointerType: 'mouse', button: 0, buttons: type === 'pointerdown' ? 1 : 0,
        bubbles: true, clientX, clientY: 5,
      })); });
    },
    move: (x: number, pointerId = 1): void => {
      act(() => { canvas.dispatchEvent(new PointerEvent('pointermove', { pointerId, bubbles: true, clientX: x, clientY: 5 })); });
    },
    leave: (pointerId: number): void => {
      act(() => { canvas.dispatchEvent(new PointerEvent('pointerleave', { pointerId, clientX: 500, clientY: 5 })); });
    },
  };
}

describe('a key bound over an inset view, with two pointers over the surface', () => {
  it('resolves where the pointer still over the surface is once the other leaves', () => {
    const inset = vi.fn();
    const { move, leave } = insetSurface([{
      id: 'test.insetKey', label: 'Inset key',
      defaultBinding: [{ spec: { kind: 'key', key: 'i' }, opts: { over: true, views: ['inset'] } }],
      invoker: { timing: 'immediate', run: () => inset() },
    }]);
    move(150, 1);
    move(5, 2);
    leave(2);
    act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'i', code: 'KeyI', cancelable: true })); });
    expect(inset).toHaveBeenCalledOnce();
  });
});

describe('a key held over one view as the pointer moves into another', () => {
  it('follows the pointer: released in the view it left, pressed in the one it entered', () => {
    const seen: string[] = [];
    const heldIn = (view: string | null): Action => ({
      id: `test.held.${view ?? 'main'}`, label: 'Held',
      defaultBinding: [{ spec: heldKeySpec(' '), opts: { over: true, views: [view] } }],
      invoker: {
        timing: 'ongoing',
        start: () => { seen.push(`down ${view ?? 'main'}`); return { onEnd: () => { seen.push(`up ${view ?? 'main'}`); } }; },
      },
    });
    const { move } = insetSurface([heldIn(null), heldIn('inset')]);
    move(5);
    act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', cancelable: true })); });
    move(150);
    expect(seen).toEqual(['down main', 'up main', 'down inset']);
  });
});


it('moves a held over key into the inset when the pointer is released there', () => {
  const ended = vi.fn();
  const inset = vi.fn(() => ({}));
  const { move, press } = insetSurface([
    {
      id: 'test.rootHold', label: 'Root hold',
      defaultBinding: [{ spec: heldKeySpec(' '), opts: { over: true, views: [null] } }],
      invoker: { timing: 'ongoing', start: () => ({ onEnd: ended }) },
    },
    {
      id: 'test.insetHold', label: 'Inset hold',
      defaultBinding: [{ spec: heldKeySpec(' '), opts: { over: true, views: ['inset'] } }],
      invoker: { timing: 'ongoing', start: inset },
    },
  ], true);
  move(5);
  act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space' })); });
  press('pointerdown', 5);
  expect(ended).not.toHaveBeenCalled();
  expect(inset).not.toHaveBeenCalled();
  press('pointerup', 150);
  expect(ended).toHaveBeenCalledOnce();
  expect(inset).toHaveBeenCalledOnce();
});


function adoptable(
  definitions: readonly Action[], views?: UseGestureDispatcherOptions['views'], observe?: (canvas: HTMLElement) => () => void,
) {
  const canvas = document.body.appendChild(document.createElement('canvas'));
  const stopObserving = observe?.(canvas);
  const iframe = document.body.appendChild(document.createElement('iframe'));
  function Adopted() {
    const surface = useRef(canvas);
    const actions = useActionsRegistry()!;
    useEffect(() => {
      const releases = definitions.map((definition) => actions.register(definition));
      return () => { for (const release of releases) release(); };
    }, [actions]);
    useGestureDispatcher({ canvasRef: surface, actions, entriesById: NO_ENTRIES, claimKeys: true, views });
    return null;
  }
  const { unmount } = render(<Root><Adopted /></Root>);
  const page = iframe.contentDocument!;
  return {
    canvas, page,
    adopt: () => { page.body.append(page.adoptNode(canvas)); },
    dispose: () => {
      unmount();
      stopObserving?.();
      iframe.remove();
      canvas.remove();
    },
  };
}

function adoptionPaste(win: Window): Event {
  const event = new Event('paste', { cancelable: true });
  const file = new File(['x'], 'a.png', { type: 'image/png' });
  Object.assign(event, { clipboardData: { files: [file], getData: () => '' } });
  win.dispatchEvent(event);
  return event;
}

it('moves page keys, paste, and blur in the observer microtask', async () => {
  const key = vi.fn();
  const release = vi.fn();
  const paste = vi.fn();
  const surface = adoptable([
    {
      id: 'test.adopted-key', label: 'Adopted key', defaultBinding: heldKeySpec('Alt'),
      invoker: { timing: 'ongoing', start: () => { key(); return { onEnd: release }; } },
    },
    {
      id: 'test.adopted-paste', label: 'Adopted paste', defaultBinding: { kind: 'paste' },
      invoker: { timing: 'immediate', run: () => { paste(); } },
    },
  ]);
  const win = surface.page.defaultView!;
  try {
    await act(async () => {
      surface.adopt();
      await Promise.resolve();
      win.dispatchEvent(new KeyboardEvent('keydown', { key: 'Alt', code: 'AltLeft', altKey: true }));
      expect(key).toHaveBeenCalledOnce();
      win.dispatchEvent(new Event('blur'));
      expect(release).toHaveBeenCalledOnce();
      expect(adoptionPaste(win).defaultPrevented).toBe(true);
    });
    expect(paste).toHaveBeenCalledOnce();
  } finally {
    surface.dispose();
  }
});

it('remembers the first pointerover in the adopted document for paste routing', async () => {
  const paste = vi.fn();
  const target: DispatcherViewTarget = {
    id: 'inset', dispatcher: createDispatcher(), affordanceAt: undefined, classifyTarget: undefined, clientToWorld: undefined,
  };
  const at = (_id: number | null, x: number) => ({ id: x >= 100 ? 'inset' : null });
  const surface = adoptable([{
    id: 'test.adopted-paste', label: 'Adopted paste',
    defaultBinding: [{ spec: { kind: 'paste' }, opts: { views: ['inset'] } }],
    invoker: { timing: 'immediate', run: () => { paste(); } },
  }], { targets: () => [target], resolver: { at, begin: at, end: () => {} } });
  try {
    await act(async () => {
      surface.adopt();
      surface.canvas.dispatchEvent(new PointerEvent('pointerover', { pointerId: 1, bubbles: true, clientX: 150 }));
      const drag = Object.assign(new Event('dragenter', { bubbles: true }), { clientX: 5, clientY: 5, dataTransfer: { items: [] } });
      surface.canvas.dispatchEvent(drag);
      expect(adoptionPaste(surface.page.defaultView!).defaultPrevented).toBe(true);
    });
    expect(paste).toHaveBeenCalledOnce();
  } finally {
    surface.dispose();
  }
});

it('tracks the first press on an adopted canvas through its release', () => {
  const surface = adoptable([]);
  try {
    surface.adopt();
    act(() => {
      surface.canvas.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, bubbles: true, buttons: 1 }));
    });
    const held = heldPointers(surface.canvas);
    try {
      expect(held.count()).toBe(1);
      pointer(surface.canvas, 'pointerup', 1);
      expect(held.count()).toBe(0);
    } finally {
      held.release();
    }
  } finally {
    surface.dispose();
  }
});

it('follows page gesture boundaries when the first event after adoption is a pinch', () => {
  const pinch = vi.fn();
  const surface = adoptable([{
    id: 'test.adopted-pinch', label: 'Adopted pinch', defaultBinding: { kind: 'pinch' },
    invoker: { timing: 'immediate', run: (_deps, params) => { pinch(params?.scale); } },
  }]);
  const gesture = (target: EventTarget, type: string, scale = 1) => {
    const event = Object.assign(new Event(type, { bubbles: true, cancelable: true }), { scale, clientX: 5, clientY: 5 });
    target.dispatchEvent(event);
    return event;
  };
  try {
    act(() => {
      gesture(surface.canvas, 'gesturestart');
      gesture(surface.canvas, 'gesturechange', 2);
      surface.adopt();
      gesture(surface.canvas, 'gesturestart');
      gesture(surface.canvas, 'gesturechange', 3);
      expect(gesture(surface.page.body, 'gestureend').defaultPrevented).toBe(true);
      gesture(surface.canvas, 'gesturechange', 4);
    });
    expect(pinch.mock.calls).toEqual([[2], [3]]);
  } finally {
    surface.dispose();
  }
});

it('moves the page listeners on the first dragenter after adoption', async () => {
  const drop = vi.fn();
  const paste = vi.fn();
  const surface = adoptable([
    {
      id: 'test.adopted-drop', label: 'Adopted drop', defaultBinding: { kind: 'drop' },
      invoker: { timing: 'immediate', run: () => { drop(); } },
    },
    {
      id: 'test.adopted-paste', label: 'Adopted paste', defaultBinding: { kind: 'paste' },
      invoker: { timing: 'immediate', run: () => { paste(); } },
    },
  ]);
  const file = new File(['x'], 'a.png', { type: 'image/png' });
  const dataTransfer = { items: [{ kind: 'file', type: 'image/png', getAsFile: () => file }], files: [file], types: ['Files'] };
  const drag = (type: string) => {
    const event = Object.assign(new Event(type, { bubbles: true, cancelable: true }), { dataTransfer, clientX: 5, clientY: 5 });
    surface.canvas.dispatchEvent(event);
    return event;
  };
  try {
    await act(async () => {
      surface.adopt();
      expect(drag('dragenter').defaultPrevented).toBe(true);
      expect(drag('drop').defaultPrevented).toBe(true);
      expect(adoptionPaste(surface.page.defaultView!).defaultPrevented).toBe(true);
    });
    expect(paste).toHaveBeenCalledOnce();
    expect(drop).toHaveBeenCalledOnce();
  } finally {
    surface.dispose();
  }
});

it('handles the first wheel after adoption in the nonpassive wheel listener', () => {
  let hearing: boolean | AddEventListenerOptions | undefined;
  const handled = vi.fn();
  const surface = adoptable([{
    id: 'test.adopted-wheel', label: 'Adopted wheel', defaultBinding: { kind: 'wheel' },
    invoker: { timing: 'immediate', run: () => { handled(hearing); } },
  }], undefined, (element) => {
    const add = element.addEventListener.bind(element);
    const remove = element.removeEventListener.bind(element);
    const wrapped = new Map<EventListenerOrEventListenerObject, EventListener>();
    const on = vi.spyOn(element, 'addEventListener').mockImplementation((type, listener, options) => {
      if (type !== 'wheel' || typeof listener !== 'function') return add(type, listener, options);
      const hear: EventListener = (event) => {
        hearing = options;
        try { listener.call(element, event); } finally { hearing = undefined; }
      };
      wrapped.set(listener, hear);
      add(type, hear, options);
    });
    const off = vi.spyOn(element, 'removeEventListener').mockImplementation((type, listener, options) => {
      remove(type, wrapped.get(listener) ?? listener, options);
    });
    return () => { on.mockRestore(); off.mockRestore(); };
  });
  try {
    surface.adopt();
    const wheel = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 1, clientX: 5, clientY: 5 });
    act(() => { surface.canvas.dispatchEvent(wheel); });
    expect(handled.mock.calls).toEqual([[expect.objectContaining({ passive: false })]]);
    expect(wheel.defaultPrevented).toBe(true);
  } finally {
    surface.dispose();
  }
});

it('ends the hover it reported when the canvas is adopted', () => {
  const dispatcher = createDispatcher();
  const heard = vi.spyOn(dispatcher, 'handleInput');
  const target: DispatcherViewTarget = {
    id: 'inset', dispatcher, affordanceAt: undefined, classifyTarget: undefined, clientToWorld: undefined,
  };
  const at = () => ({ id: 'inset' });
  const surface = adoptable([], { targets: () => [target], resolver: { at, begin: at, end: () => {} } });
  const offs = () => heard.mock.calls.filter(([event]) => event.kind === 'hover' && event.off === true);
  try {
    act(() => { pointer(surface.canvas, 'pointermove', 1); });
    expect(heard).toHaveBeenCalledWith(expect.objectContaining({ kind: 'hover' }), expect.anything());
    expect(offs()).toHaveLength(0);
    surface.adopt();
    act(() => { surface.canvas.dispatchEvent(new FocusEvent('focusin', { bubbles: true })); });
    expect(offs()).toHaveLength(1);
  } finally {
    surface.dispose();
  }
});
