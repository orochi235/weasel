/**
 * A drop's items materialize after the event has left the stack. By then the
 * pointer may be over another view, and the drop still belongs, dispatcher
 * and context both, to the view it landed in.
 */
import { describe, expect, it, vi } from 'vitest';
import { act, render, waitFor } from '@testing-library/react';
import { useRef, type ReactNode } from 'react';
import { useGestureDispatcher, type DispatcherViewTarget } from '../useGestureDispatcher';
import { createDispatcher, type DispatcherContext } from '../dispatcher';
import { ActiveToolContextProvider } from '../../actions/activeToolContext';
import { DepRegistryProvider } from '../../actions/depRegistry';
import { ActionsProvider, useAction, useActionsRegistry } from '../../actions/ActionsProvider';
import type { Action } from '../../actions/action';
import type { InputEvent } from './matcher';

/** The panel is every point at client x >= 100. */
const viewAt = (_pointerId: number | null, x: number): { id: string | null } =>
  ({ id: x >= 100 ? 'panel' : null });
const resolver = { at: viewAt, begin: viewAt, end: (): void => {} };
const DROP: Action = { id: 'test.drop', label: 'drop', defaultBinding: { kind: 'drop' }, invoker: { timing: 'immediate', run: () => {} } };

describe('a drop followed by a move into another view', () => {
  it('dispatches with the context of the view it landed in', async () => {
    const root = createDispatcher();
    const panel = createDispatcher();
    const seen: { ev: InputEvent; ctx: DispatcherContext }[] = [];
    vi.spyOn(panel, 'handleInput').mockImplementation((ev, ctx) => {
      seen.push({ ev, ctx });
      return 'unhandled';
    });
    const target: DispatcherViewTarget = {
      id: 'panel', dispatcher: panel,
      affordanceAt: undefined, classifyTarget: undefined, clientToWorld: undefined,
    };
    function Mount(): ReactNode {
      const canvasRef = useRef<HTMLCanvasElement | null>(null);
      const registry = useActionsRegistry();
      useAction(DROP);
      useGestureDispatcher({
        canvasRef, actions: registry!, entriesById: new Map(), dispatcher: root,
        views: { targets: () => [target], resolver },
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

    const file = new File(['x'], 'a.png', { type: 'image/png' });
    const drop = new Event('drop', { bubbles: true, cancelable: true });
    Object.assign(drop, {
      clientX: 150, clientY: 10,
      altKey: false, ctrlKey: false, metaKey: false, shiftKey: false,
      dataTransfer: { items: [{ kind: 'file', type: 'image/png', getAsFile: () => file }], files: [file] },
    });
    act(() => {
      canvas.dispatchEvent(drop);
      canvas.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 1, clientX: 50, clientY: 10 }));
    });

    await waitFor(() => { expect(seen.some((s) => s.ev.kind === 'drop')).toBe(true); });
    expect(seen.find((s) => s.ev.kind === 'drop')!.ctx.viewId).toBe('panel');
  });
});

describe.each([
  ['closes', false], ['is replaced by one with its id', true],
])('a drop whose view %s after the drop', (_how, replaced) => {
  it('runs once on the view it landed on', async () => {
    const root = createDispatcher();
    const panel = createDispatcher();
    const otherKinds: string[] = [];
    const ran = vi.fn();
    const successor = createDispatcher();
    for (const d of [root, successor]) {
      vi.spyOn(d, 'handleInput').mockImplementation((ev) => { otherKinds.push(ev.kind); return 'unhandled'; });
    }
    const target: DispatcherViewTarget = {
      id: 'panel', dispatcher: panel,
      affordanceAt: undefined, classifyTarget: undefined, clientToWorld: undefined,
    };
    const live = { targets: [target] };
    function Mount(): ReactNode {
      const canvasRef = useRef<HTMLCanvasElement | null>(null);
      const registry = useActionsRegistry();
      useAction({ ...DROP, invoker: { timing: 'immediate', run: ran } });
      useGestureDispatcher({
        canvasRef, actions: registry!, entriesById: new Map(), dispatcher: root,
        views: { targets: () => live.targets, resolver },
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
    const file = new File(['x'], 'a.png', { type: 'image/png' });
    const drop = new Event('drop', { bubbles: true, cancelable: true });
    Object.assign(drop, {
      clientX: 150, clientY: 10,
      altKey: false, ctrlKey: false, metaKey: false, shiftKey: false,
      dataTransfer: { items: [{ kind: 'file', type: 'image/png', getAsFile: () => file }], files: [file] },
    });
    act(() => { canvas.dispatchEvent(drop); });
    live.targets = replaced ? [{ ...target, dispatcher: successor }] : [];
    await act(async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); });
    expect(otherKinds).not.toContain('drop');
    expect(ran).toHaveBeenCalledOnce();
  });
});
