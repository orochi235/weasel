import { describe, it, expect, vi } from 'vitest';
import { act } from '@testing-library/react';
import { renderWithKeys as render } from '@weasel-js/react/testing/giveKeys';
import { useRef } from 'react';
import { ActionsProvider, useActionsRegistry } from '../../actions/ActionsProvider';
import type { Action } from '../../actions/action';
import { DepRegistryProvider } from '../../actions/depRegistry';
import { ActiveToolContextProvider } from '../../actions/activeToolContext';
import { useGestureDispatcher } from '../useGestureDispatcher';
import { createDispatchTrace, type DispatchTrace } from './dispatchTrace';

function Probe({ actionDef, enabled = true, keyboard, affordanceAt, classifyTarget, trace, hoverOnly, presses }: {
  actionDef: Action;
  hoverOnly?: boolean;
  presses?: 'all' | 'resolved';
  trace?: DispatchTrace;
  enabled?: boolean;
  keyboard?: boolean;
  affordanceAt?: (p: { x: number; y: number }) => import('../../actions/invoker').AffordanceHit | null;
  classifyTarget?: (p: { x: number; y: number }) => import('@weasel-js/gestures').BodyClassification;
}) {
  const registry = useActionsRegistry();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  // Always register (last-writer-wins is safe here)
  registry?.register(actionDef);
  useGestureDispatcher({
    canvasRef,
    actions: registry!,
    entriesById: new Map(),
    enabled,
    ...(presses ? { presses } : {}),
    ...(keyboard !== undefined ? { keyboard } : {}),
    affordanceAt,
    classifyTarget,
    ...(trace ? { trace } : {}),
    ...(hoverOnly ? { pointer: false, hover: true } : {}),
  });
  return <canvas ref={canvasRef} />;
}

function Harness({ children }: { children: React.ReactNode }) {
  return (
    <DepRegistryProvider>
      <ActiveToolContextProvider>
        <ActionsProvider>
          {children}
        </ActionsProvider>
      </ActiveToolContextProvider>
    </DepRegistryProvider>
  );
}

describe('hover-cursor pump', () => {
  /** Fires a synthetic PointerEvent on the canvas element. */
  function fire(el: Element, type: string, init: PointerEventInit = {}) {
    el.dispatchEvent(new PointerEvent(type, { bubbles: true, ...init }));
  }

  const panAction: Action = {
    id: 'viewport.dragPan',
    label: 'pan',
    defaultBinding: { kind: 'drag' },
    cursor: 'grab',
    invoker: {
      timing: 'ongoing',
      start: () => ({ onMove: () => {}, onEnd: () => {} }),
    },
  };

  it('idle pointermove applies the predicted action cursor; pointerleave clears it', () => {
    const { container } = render(
      <Harness>
        <Probe actionDef={panAction} classifyTarget={() => ({ bodyTarget: 'empty' })} />
      </Harness>,
    );
    const canvas = container.querySelector('canvas')!;
    act(() => { fire(canvas, 'pointermove', { clientX: 40, clientY: 40 }); });
    expect(canvas.style.cursor).toBe('grab');
    act(() => { fire(canvas, 'pointerleave'); });
    expect(canvas.style.cursor).toBe('');
  });

  it('affordance hit cursor wins over action prediction', () => {
    const { container } = render(
      <Harness>
        <Probe
          actionDef={panAction}
          classifyTarget={() => ({ bodyTarget: 'empty' })}
          affordanceAt={() => ({ kind: 'handle:min-min', cursor: 'nwse-resize' })}
        />
      </Harness>,
    );
    const canvas = container.querySelector('canvas')!;
    act(() => { fire(canvas, 'pointermove', { clientX: 40, clientY: 40 }); });
    expect(canvas.style.cursor).toBe('nwse-resize');
  });

  it('keeps the live trace prediction on the point the pointer is at, over an affordance and mid-gesture', () => {
    const trace = createDispatchTrace(200, true);
    const { container } = render(
      <Harness>
        <Probe
          actionDef={panAction}
          trace={trace}
          classifyTarget={() => ({ bodyTarget: 'empty' })}
          affordanceAt={(p) => (p.x >= 100 ? { kind: 'handle:min-min', cursor: 'nwse-resize' } : null)}
        />
      </Harness>,
    );
    const canvas = container.querySelector('canvas')!;
    act(() => { fire(canvas, 'pointermove', { clientX: 40, clientY: 40 }); });
    expect(trace.live()?.input.world).toEqual({ x: 40, y: 40 });
    act(() => { fire(canvas, 'pointermove', { clientX: 150, clientY: 40 }); });
    expect(trace.live()?.input.world).toEqual({ x: 150, y: 40 });
    act(() => { fire(canvas, 'pointermove', { clientX: 40, clientY: 40 }); });
    act(() => { fire(canvas, 'pointerdown', { clientX: 40, clientY: 40, pointerId: 1 }); });
    act(() => { fire(canvas, 'pointermove', { clientX: 70, clientY: 70, pointerId: 1 }); });
    expect(trace.live()).toBeNull();
  });

  it('withdraws the live trace prediction as soon as a key starts a gesture under the resting pointer', () => {
    vi.useFakeTimers();
    try {
      const trace = createDispatchTrace(200, true);
      const hold: Action = {
        id: 'test.hold', label: 'hold', defaultBinding: { kind: 'keyHeld', key: 'h' },
        invoker: { timing: 'ongoing', start: () => ({ onEnd: () => {} }) },
      };
      const { container } = render(
        <Harness><Probe actionDef={hold} trace={trace} classifyTarget={() => ({ bodyTarget: 'empty' })} /></Harness>,
      );
      const canvas = container.querySelector('canvas')!;
      act(() => { fire(canvas, 'pointermove', { clientX: 40, clientY: 40 }); });
      expect(trace.live()).not.toBeNull();
      act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'h', code: 'KeyH' })); });
      expect(trace.live()).toBeNull();
      act(() => { window.dispatchEvent(new KeyboardEvent('keyup', { key: 'h', code: 'KeyH' })); });
    } finally {
      vi.useRealTimers();
    }
  });

  it.each(['pointerup', 'pointercancel'])('shows a press cursor before the first move and clears it on %s', (end) => {
    const grabbing: Action = { ...panAction, defaultBinding: { kind: 'pointerDown' }, activeCursor: 'grabbing' };
    const { container } = render(<Harness><Probe actionDef={grabbing} /></Harness>);
    const canvas = container.querySelector('canvas')!;
    const contact = { clientX: 10, clientY: 10, pointerId: 1, pointerType: 'touch' };
    act(() => { fire(canvas, 'pointerdown', { ...contact, buttons: 1 }); });
    expect(canvas.style.cursor).toBe('grabbing');
    act(() => { fire(canvas, end, { ...contact, buttons: 0 }); });
    expect(canvas.style.cursor).toBe('');
  });

  it('swaps to the in-flight action cursor once the gesture starts', () => {
    const grabbing: Action = { ...panAction, activeCursor: 'grabbing' };
    const { container } = render(
      <Harness>
        <Probe actionDef={grabbing} classifyTarget={() => ({ bodyTarget: 'empty' })} />
      </Harness>,
    );
    const canvas = container.querySelector('canvas')!;
    act(() => { fire(canvas, 'pointermove', { clientX: 0, clientY: 0 }); });
    expect(canvas.style.cursor).toBe('grab');
    // Press + drag past threshold: the pan handle opens.
    act(() => { fire(canvas, 'pointerdown', { clientX: 0, clientY: 0, pointerId: 1 }); });
    act(() => { fire(canvas, 'pointermove', { clientX: 30, clientY: 30, pointerId: 1 }); });
    expect(canvas.style.cursor).toBe('grabbing');
  });

  it('follows the handle\u2019s own cursor when the handle says it changed, with the pointer still', () => {
    let spec: string | undefined;
    let changed = (): void => {};
    const dwelling: Action = {
      ...panAction,
      activeCursor: 'grabbing',
      invoker: {
        timing: 'ongoing',
        start: () => ({
          onMove: () => {},
          onEnd: () => {},
          cursor: () => spec,
          subscribe: (fn) => { changed = fn; return () => { changed = () => {}; }; },
        }),
      },
    };
    const { container } = render(
      <Harness>
        <Probe actionDef={dwelling} classifyTarget={() => ({ bodyTarget: 'empty' })} />
      </Harness>,
    );
    const canvas = container.querySelector('canvas')!;
    act(() => { fire(canvas, 'pointermove', { clientX: 0, clientY: 0 }); });
    act(() => { fire(canvas, 'pointerdown', { clientX: 0, clientY: 0, pointerId: 1 }); });
    act(() => { fire(canvas, 'pointermove', { clientX: 30, clientY: 30, pointerId: 1 }); });
    expect(canvas.style.cursor).toBe('grabbing');
    act(() => { spec = 'copy'; changed(); });
    expect(canvas.style.cursor).toBe('copy');
    act(() => { spec = undefined; changed(); });
    expect(canvas.style.cursor).toBe('grabbing');
  });

  it('drops the in-flight cursor when a window blur ends the gesture over a resting pointer', () => {
    vi.useFakeTimers();
    try {
      const held: Action = {
        id: 'held', label: 'held', defaultBinding: { kind: 'keyHeld', key: ' ' }, activeCursor: 'grabbing',
        invoker: { timing: 'ongoing', start: () => ({ onEnd: () => {} }) },
      };
      const { container } = render(<Harness><Probe actionDef={held} /></Harness>);
      const canvas = container.querySelector('canvas')!;
      act(() => { fire(canvas, 'pointermove', { clientX: 40, clientY: 40 }); });
      act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', cancelable: true })); vi.runAllTimers(); });
      expect(canvas.style.cursor).toBe('grabbing');
      act(() => { window.dispatchEvent(new Event('blur')); vi.runAllTimers(); });
      expect(canvas.style.cursor).toBe('');
    } finally {
      vi.useRealTimers();
    }
  });

  it('an in-flight action with no activeCursor holds its hover hint', () => {
    const { container } = render(
      <Harness>
        <Probe actionDef={panAction} classifyTarget={() => ({ bodyTarget: 'empty' })} />
      </Harness>,
    );
    const canvas = container.querySelector('canvas')!;
    act(() => { fire(canvas, 'pointermove', { clientX: 0, clientY: 0 }); });
    act(() => { fire(canvas, 'pointerdown', { clientX: 0, clientY: 0, pointerId: 1 }); });
    act(() => { fire(canvas, 'pointermove', { clientX: 30, clientY: 30, pointerId: 1 }); });
    expect(canvas.style.cursor).toBe('grab');
  });

  it('leaves the cursor alone when the predicted action declares none', () => {
    const noCursorAction: Action = { ...panAction, id: 'no-cursor' };
    delete (noCursorAction as { cursor?: string }).cursor;
    const { container } = render(
      <Harness>
        <Probe actionDef={noCursorAction} classifyTarget={() => ({ bodyTarget: 'empty' })} />
      </Harness>,
    );
    const canvas = container.querySelector('canvas')!;
    act(() => { fire(canvas, 'pointermove', { clientX: 40, clientY: 40 }); });
    expect(canvas.style.cursor).toBe('');
  });

  const altClickAction: Action = {
    id: 'probe.altClick',
    label: 'alt click',
    defaultBinding: { kind: 'click', mods: { alt: true } },
    cursor: 'copy',
    enabled: (_deps, at) => (at === undefined || at.x < 20 ? true : 'not-applicable'),
    invoker: { timing: 'immediate', run: () => {} },
  };

  it('shows a click action\u2019s cursor where no drag would claim the press', () => {
    const { container } = render(<Harness><Probe actionDef={altClickAction} /></Harness>);
    const canvas = container.querySelector('canvas')!;
    act(() => { fire(canvas, 'pointermove', { clientX: 10, clientY: 10, altKey: true }); });
    expect(canvas.style.cursor).toBe('copy');
    act(() => { fire(canvas, 'pointermove', { clientX: 10, clientY: 10 }); });
    expect(canvas.style.cursor).toBe('');
  });

  it('does not show the click cursor when a resolved-only surface cannot take the press', () => {
    const { container } = render(<Harness><Probe actionDef={altClickAction} presses="resolved" /></Harness>);
    const canvas = container.querySelector('canvas')!;
    act(() => { fire(canvas, 'pointermove', { clientX: 10, clientY: 10, altKey: true }); });
    expect(canvas.style.cursor).toBe('');
  });

  it('passes the screen point to a click cursor callback', () => {
    const action: Action = { ...altClickAction, cursor: (params) => params?.clientX === 10 ? 'copy' : 'crosshair' };
    const { container } = render(<Harness><Probe actionDef={action} /></Harness>);
    const canvas = container.querySelector('canvas')!;
    act(() => { fire(canvas, 'pointermove', { clientX: 10, clientY: 10, altKey: true }); });
    expect(canvas.style.cursor).toBe('copy');
  });

  it('asks the click action\u2019s gate about the hovered point', () => {
    const { container } = render(<Harness><Probe actionDef={altClickAction} /></Harness>);
    const canvas = container.querySelector('canvas')!;
    act(() => { fire(canvas, 'pointermove', { clientX: 40, clientY: 10, altKey: true }); });
    expect(canvas.style.cursor).toBe('');
  });

  it('drops a modifier held as the window lost focus, with the pointer still', () => {
    vi.useFakeTimers();
    try {
      const { container } = render(<Harness><Probe actionDef={altClickAction} /></Harness>);
      const canvas = container.querySelector('canvas')!;
      act(() => { fire(canvas, 'pointermove', { clientX: 10, clientY: 10, altKey: true }); });
      expect(canvas.style.cursor).toBe('copy');
      act(() => { window.dispatchEvent(new Event('blur')); vi.runAllTimers(); });
      expect(canvas.style.cursor).toBe('');
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps the cursor of the pointer still over the canvas when another pointer leaves', () => {
    const { container } = render(
      <Harness><Probe actionDef={panAction} classifyTarget={() => ({ bodyTarget: 'empty' })} /></Harness>,
    );
    const canvas = container.querySelector('canvas')!;
    act(() => { fire(canvas, 'pointermove', { pointerId: 1, clientX: 40, clientY: 40 }); });
    act(() => { fire(canvas, 'pointerleave', { pointerId: 2 }); });
    expect(canvas.style.cursor).toBe('grab');
    act(() => { fire(canvas, 'pointerleave', { pointerId: 1 }); });
    expect(canvas.style.cursor).toBe('');
  });

  it('falls back to the resting pointer when the latest pointer leaves', () => {
    const { container } = render(<Harness><Probe actionDef={altClickAction} /></Harness>);
    const canvas = container.querySelector('canvas')!;
    act(() => { fire(canvas, 'pointermove', { pointerId: 1, clientX: 10, altKey: true }); });
    act(() => { fire(canvas, 'pointermove', { pointerId: 2, clientX: 40, altKey: true }); });
    expect(canvas.style.cursor).toBe('');
    act(() => { fire(canvas, 'pointerleave', { pointerId: 2, altKey: true }); });
    expect(canvas.style.cursor).toBe('copy');
  });

  it('shows the idle cursor again on a hover-only surface once a window blur lets go of a held button', () => {
    vi.useFakeTimers();
    try {
      const { container } = render(
        <Harness><Probe actionDef={panAction} classifyTarget={() => ({ bodyTarget: 'empty' })} hoverOnly /></Harness>,
      );
      const canvas = container.querySelector('canvas')!;
      act(() => { fire(canvas, 'pointermove', { clientX: 40, clientY: 40 }); });
      expect(canvas.style.cursor).toBe('grab');
      act(() => {
        fire(canvas, 'pointerdown', { clientX: 40, clientY: 40, buttons: 1 });
        fire(canvas, 'pointermove', { clientX: 41, clientY: 40, buttons: 1 });
      });
      expect(canvas.style.cursor).toBe('');
      act(() => { window.dispatchEvent(new Event('blur')); vi.runAllTimers(); });
      expect(canvas.style.cursor).toBe('grab');
    } finally {
      vi.useRealTimers();
    }
  });
});
