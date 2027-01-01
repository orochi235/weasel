/**
 * The browser's own `dblclick` follows the two clicks the dispatcher already
 * composed into a `doubleclick`. Once the dispatcher acted on it, that native
 * event is marked handled, so a container listening for double-clicks — a
 * lightbox, say — can tell the canvas spent it.
 */
import { describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { useGestureDispatcher, type UseGestureDispatcherOptions } from './useGestureDispatcher';
import { createDispatcher } from './dispatcher';
import { ActiveToolContextProvider } from '../actions/activeToolContext';
import { DepRegistryProvider } from '../actions/depRegistry';
import { ActionsProvider, useActionsRegistry } from '../actions/ActionsProvider';

function Mount({ onDoubleClick, dispatcher, views }: {
  onDoubleClick?: () => void; dispatcher?: ReturnType<typeof createDispatcher>; views?: UseGestureDispatcherOptions['views'];
}): ReactNode {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const actions = useActionsRegistry();
  useGestureDispatcher({
    canvasRef,
    dispatcher,
    views,
    actions: actions!,
    entriesById: new Map(),
    clientToWorld: (x, y) => ({ x, y }),
    ...(onDoubleClick ? { onDoubleClick } : {}),
  });
  return <canvas ref={canvasRef} data-testid="c" />;
}

function mount(onDoubleClick?: () => void, views?: UseGestureDispatcherOptions['views']): Element {
  render(
    <DepRegistryProvider>
      <ActiveToolContextProvider>
        <ActionsProvider>
          <Mount views={views} {...(onDoubleClick ? { onDoubleClick } : {})} />
        </ActionsProvider>
      </ActiveToolContextProvider>
    </DepRegistryProvider>,
  );
  return document.querySelector('[data-testid="c"]')!;
}

/** Two presses and the native `dblclick` a browser sends after them; returns
 *  that event so its `defaultPrevented` can be read. */
function doubleClick(canvas: Element): MouseEvent {
  const press = (): void => {
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 5, clientY: 5, pointerId: 1 }));
    canvas.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: 5, clientY: 5, pointerId: 1 }));
  };
  const native = new MouseEvent('dblclick', { bubbles: true, cancelable: true });
  act(() => {
    press();
    press();
    canvas.dispatchEvent(native);
  });
  return native;
}

describe('the native dblclick after a dispatched doubleclick', () => {
  it('is marked handled when something observed the double click', () => {
    const observer = vi.fn();
    const native = doubleClick(mount(observer));
    expect(observer).toHaveBeenCalled();
    expect(native.defaultPrevented).toBe(true);
  });

  it('is left alone when nothing acted on it', () => {
    expect(doubleClick(mount()).defaultPrevented).toBe(false);
  });
});

it('starts a new click sequence when the canvas moves to another document', () => {
  const observer = vi.fn();
  const canvas = mount(observer);
  const iframe = document.createElement('iframe');
  document.body.appendChild(iframe);
  const parent = canvas.parentNode!;
  const click = () => {
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 5, clientY: 5, pointerId: 1 }));
    canvas.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: 5, clientY: 5, pointerId: 1 }));
  };
  try {
    act(() => {
      click();
      iframe.contentDocument!.body.appendChild(canvas);
      click();
    });
    expect(observer).not.toHaveBeenCalled();
    act(click);
    expect(observer).toHaveBeenCalledOnce();
  } finally {
    parent.appendChild(canvas);
    iframe.remove();
  }
});

describe('the native dblclick when the observer comes or goes during the double click', () => {
  /** A canvas whose observer is there from the start, and leaves as it runs, or arrives as the double click dispatches. */
  function mountChanging(starts: boolean): { canvas: Element; observer: ReturnType<typeof vi.fn> } {
    const observer = vi.fn();
    const dispatcher = createDispatcher();
    let setOn = (_on: boolean): void => {};
    vi.spyOn(dispatcher, 'handleInput').mockImplementation((ev) => {
      if (ev.kind === 'doubleclick' && !starts) flushSync(() => { setOn(true); });
      return 'unhandled';
    });
    function Changing(): ReactNode {
      const canvasRef = useRef<HTMLCanvasElement | null>(null);
      const [on, set] = useState(starts);
      setOn = set;
      const onDoubleClick = (): void => {
        observer();
        flushSync(() => { set(false); });
      };
      useGestureDispatcher({
        canvasRef, actions: useActionsRegistry()!, entriesById: new Map(), dispatcher, channels: { wheel: !on }, ...(on ? { onDoubleClick } : {}),
      });
      return <canvas ref={canvasRef} data-testid="c" />;
    }
    render(
      <DepRegistryProvider><ActiveToolContextProvider><ActionsProvider><Changing /></ActionsProvider></ActiveToolContextProvider></DepRegistryProvider>,
    );
    return { canvas: document.querySelector('[data-testid="c"]')!, observer };
  }

  it('is marked handled by an observer that removed itself as it ran', () => {
    const { canvas, observer } = mountChanging(true);
    expect(doubleClick(canvas).defaultPrevented).toBe(true);
    expect(observer).toHaveBeenCalledOnce();
  });

  it('is left alone by an observer added too late to hear the double click', () => {
    const { canvas, observer } = mountChanging(false);
    expect(doubleClick(canvas).defaultPrevented).toBe(false);
    expect(observer).not.toHaveBeenCalled();
  });
});

it('stops dispatching when the double-click observer unmounts the canvas', () => {
  const dispatcher = createDispatcher();
  const handleInput = vi.spyOn(dispatcher, 'handleInput');
  const observer = vi.fn(() => { flushSync(unmount); });
  const { getByTestId, unmount } = render(
    <DepRegistryProvider><ActiveToolContextProvider><ActionsProvider>
      <Mount dispatcher={dispatcher} onDoubleClick={observer} />
    </ActionsProvider></ActiveToolContextProvider></DepRegistryProvider>,
  );
  doubleClick(getByTestId('c'));
  expect(observer).toHaveBeenCalledOnce();
  expect(handleInput.mock.calls.some(([event]) => event.kind === 'doubleclick')).toBe(false);
});

it.each([false, true])('starts a fresh click sequence across a view change, with ID reused: %s', (replace) => {
  const observer = vi.fn();
  const at = (_id: number | null, x: number) => ({ id: x >= 5 || replace ? 'inset' : null });
  const makeView = () => ({
    id: 'inset', dispatcher: createDispatcher(), affordanceAt: undefined, classifyTarget: undefined,
    clientToWorld: (x: number, y: number) => ({ x, y }),
  });
  let inset = makeView();
  const canvas = mount(observer, { targets: () => [inset], resolver: { at, begin: at, end() {} } });
  const clickAt = (clientX: number): void => act(() => {
    for (const type of ['pointerdown', 'pointerup']) {
      canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX, clientY: 5, pointerId: 1 }));
    }
  });
  clickAt(4);
  if (replace) inset = makeView();
  clickAt(5);
  expect(observer).not.toHaveBeenCalled();
  clickAt(5);
  expect(observer).toHaveBeenCalledOnce();
});
