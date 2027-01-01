/**
 * A long-press fires from a timer, after other input may have routed to
 * another view. It still belongs to the view its press went down in.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createLongPressStore } from '@weasel-js/gestures';
import { act, render } from '@testing-library/react';
import { useRef, type ReactNode } from 'react';
import { useGestureDispatcher, type DispatcherViewTarget } from '../useGestureDispatcher';
import { createDispatcher, type DispatcherContext } from '../dispatcher';
import { ActiveToolContextProvider } from '../../actions/activeToolContext';
import { DepRegistryProvider } from '../../actions/depRegistry';
import { ActionsProvider, useActionsRegistry } from '../../actions/ActionsProvider';
import type { InputEvent } from './matcher';

beforeAll(() => {
  HTMLCanvasElement.prototype.setPointerCapture = vi.fn();
  HTMLCanvasElement.prototype.releasePointerCapture = vi.fn();
});
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

/** The panel is every point at client x >= 100. A held pointer stays in the view it began in. */
function pinningResolver() {
  const pinned = new Map<number, string | null>();
  const viewAt = (x: number): string | null => (x >= 100 ? 'panel' : null);
  return {
    begin: (pointerId: number, x: number) => {
      pinned.set(pointerId, viewAt(x));
      return { id: viewAt(x) };
    },
    at: (pointerId: number | null, x: number) =>
      ({ id: pointerId !== null && pinned.has(pointerId) ? pinned.get(pointerId)! : viewAt(x) }),
    end: (pointerId: number): void => { pinned.delete(pointerId); },
  };
}

function mount(rootTakesDrags = false): { canvas: Element; closePanel: () => void; longPress: ReturnType<typeof createLongPressStore>; pastedOn: () => string[]; held: () => { on: string; kind: string; viewId: string | null | undefined }[] } {
  const root = createDispatcher();
  const panel = createDispatcher();
  const seen: { on: string; ev: InputEvent; ctx: DispatcherContext }[] = [];
  for (const [on, d] of [['root', root], ['panel', panel]] as const) {
    vi.spyOn(d, 'handleInput').mockImplementation((ev, ctx) => {
      seen.push({ on, ev, ctx });
      return 'unhandled';
    });
  }
  if (rootTakesDrags) vi.spyOn(root, 'resolveOnly').mockReturnValue({} as ReturnType<typeof root.resolveOnly>);
  const target: DispatcherViewTarget = {
    id: 'panel', dispatcher: panel,
    affordanceAt: undefined, classifyTarget: undefined, clientToWorld: undefined,
  };
  const resolver = pinningResolver();
  const longPress = createLongPressStore();
  let panelOpen = true;
  function Mount(): ReactNode {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const registry = useActionsRegistry();
    useGestureDispatcher({
      canvasRef, actions: registry!, entriesById: new Map(), dispatcher: root,
      views: { targets: () => panelOpen ? [target] : [], resolver },
      longPress: { state: longPress },
    });
    return <canvas ref={canvasRef} data-testid="c" />;
  }
  render(
    <DepRegistryProvider>
      <ActiveToolContextProvider>
        <ActionsProvider><Mount /></ActionsProvider>
      </ActiveToolContextProvider>
    </DepRegistryProvider>,
  );
  const canvas = document.querySelector('[data-testid="c"]')!;
  return {
    canvas,
    closePanel: () => { panelOpen = false; },
    longPress,
    pastedOn: () => seen.filter((s) => s.ev.kind === 'paste').map((s) => s.on),
    held: () => seen
      .filter((s) => s.ev.kind === 'longpress' || s.ev.kind === 'contextmenu')
      .map((s) => ({ on: s.on, kind: s.ev.kind, viewId: s.ctx.viewId })),
  };
}

/** A touch goes down in the panel, then a mouse moves over the root view. */
function pressInPanelThenHoverRoot(canvas: Element): void {
  act(() => {
    canvas.dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true, pointerId: 1, pointerType: 'touch', button: 0, buttons: 1, clientX: 150, clientY: 10,
    }));
    canvas.dispatchEvent(new PointerEvent('pointermove', {
      bubbles: true, pointerId: 2, pointerType: 'mouse', clientX: 50, clientY: 10,
    }));
  });
}

const IN_PANEL = [
  { on: 'panel', kind: 'longpress', viewId: 'panel' },
  { on: 'panel', kind: 'contextmenu', viewId: 'panel' },
];

describe('a long-press that fires after another pointer moved in a different view', () => {
  it.each([false, true])('rechecks the press view after notifying the hold store, closed: %s', (closed) => {
    const { canvas, held, longPress, closePanel } = mount();
    pressInPanelThenHoverRoot(canvas);
    const unsubscribe = longPress.subscribe(() => {
      if (longPress.get()) return;
      if (closed) closePanel();
      canvas.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 2, pointerType: 'mouse', clientX: 50 }));
    });
    try {
      act(() => { vi.advanceTimersByTime(500); });
      expect(held()).toEqual(closed ? [] : IN_PANEL);
    } finally {
      unsubscribe();
    }
  });

  it('dispatches on the view the press went down in when its timer fires', () => {
    const { canvas, held } = mount();
    pressInPanelThenHoverRoot(canvas);
    act(() => { vi.advanceTimersByTime(500); });
    expect(held()).toEqual(IN_PANEL);
  });

  it('dispatches on that view when the platform reports the hold as a contextmenu first', () => {
    const { canvas, held } = mount();
    pressInPanelThenHoverRoot(canvas);
    act(() => {
      canvas.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 150, clientY: 10 }));
    });
    expect(held()).toEqual(IN_PANEL);
  });
});

describe('the view input with no point of its own goes to after a hold elsewhere', () => {
  const paste = (): void => {
    const file = new File(['x'], 'a.png', { type: 'image/png' });
    act(() => {
      window.dispatchEvent(Object.assign(new Event('paste', { cancelable: true }), { clipboardData: { files: [file], getData: () => '' } }));
    });
  };

  it('stays the one last routed to when the hold fires from its timer', () => {
    const { canvas, pastedOn, held } = mount();
    pressInPanelThenHoverRoot(canvas);
    act(() => { vi.advanceTimersByTime(500); });
    expect(held()).toEqual(IN_PANEL);
    paste();
    expect(pastedOn()).toEqual(['root']);
  });

  it('stays the one last routed to when the platform reports the hold', () => {
    const { canvas, pastedOn, held } = mount();
    pressInPanelThenHoverRoot(canvas);
    act(() => {
      canvas.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 150, clientY: 10 }));
    });
    expect(held()).toEqual(IN_PANEL);
    paste();
    expect(pastedOn()).toEqual(['root']);
  });

  it("stays the one last routed to when a contextmenu is that of a press held for a secondary drag", () => {
    const { canvas, pastedOn, held } = mount(true);
    const at = (type: string, init: PointerEventInit): void => {
      act(() => { canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientY: 10, ...init })); });
    };
    at('pointerdown', { pointerId: 1, pointerType: 'pen', button: 0, buttons: 1, clientX: 150 });
    at('pointerdown', { pointerId: 2, pointerType: 'mouse', button: 2, buttons: 2, clientX: 50 });
    at('contextmenu', { pointerId: 2, pointerType: 'mouse', button: 2, clientX: 50 });
    const before = held().length;
    paste();
    expect(pastedOn()).toEqual(['root']);
    act(() => { vi.advanceTimersByTime(500); });
    expect(held().slice(before)).toEqual(IN_PANEL);
  });
});
