/** Tearing a dispatcher's listeners down with the pointer still over it ends the hover, as the pointer leaving would. */
import { describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { ActionsProvider, useAction, useActionsRegistry } from '../actions/ActionsProvider';
import { ActiveToolContextProvider } from '../actions/activeToolContext';
import { DepRegistryProvider } from '../actions/depRegistry';
import type { Action } from '../actions/action';
import { useGestureDispatcher } from './useGestureDispatcher';

const LEAVE: Pick<Action, 'id' | 'label' | 'defaultBinding'> = { id: 'test.putAway', label: 'put away', defaultBinding: { kind: 'hover', motion: 'leave' } };

describe('a hover-leave binding', () => {
  it('runs when the dispatcher is disabled under a resting pointer', () => {
    const left = vi.fn();
    const putAway: Action = { ...LEAVE, invoker: { timing: 'immediate', run: left } };
    function Mount({ enabled }: { enabled: boolean }): ReactNode {
      const canvasRef = useRef<HTMLCanvasElement | null>(null);
      useAction(putAway);
      useGestureDispatcher({ canvasRef, actions: useActionsRegistry()!, entriesById: new Map(), enabled });
      return <canvas ref={canvasRef} />;
    }
    const tree = (enabled: boolean): ReactNode => (
      <DepRegistryProvider><ActiveToolContextProvider><ActionsProvider><Mount enabled={enabled} /></ActionsProvider></ActiveToolContextProvider></DepRegistryProvider>
    );
    const { container, rerender } = render(tree(true));
    const canvas = container.querySelector('canvas')!;
    act(() => { canvas.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 1, clientX: 5, clientY: 5 })); });
    expect(left).not.toHaveBeenCalled();
    rerender(tree(false));
    expect(left).toHaveBeenCalledOnce();
  });
});

it.each(['move', 'release'] as const)('leaves the shared cursor clear when a drag detaches on %s', (phase) => {
  const sink = { setBase: vi.fn(), setOverride: vi.fn() };
  function Mount(): ReactNode {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const [enabled, setEnabled] = useState(true);
    const drag = useRef<Action | null>(null);
    const disable = (): void => { flushSync(() => { setEnabled(false); }); };
    drag.current ??= {
      id: 'test.drag', label: 'Drag', cursor: 'grab', defaultBinding: { kind: 'drag' },
      invoker: { timing: 'ongoing', start: () => ({
        cursor: () => 'grabbing',
        onMove: () => { if (phase === 'move') disable(); },
        onEnd: (_ctx, reason) => { if (phase === 'release' && reason === 'commit') disable(); },
      }) },
    };
    useAction(drag.current);
    useGestureDispatcher({
      canvasRef, actions: useActionsRegistry()!, entriesById: new Map(), enabled, cursorSink: () => sink,
    });
    return <canvas ref={canvasRef} />;
  }
  const { container } = render(
    <DepRegistryProvider><ActiveToolContextProvider><ActionsProvider><Mount /></ActionsProvider></ActiveToolContextProvider></DepRegistryProvider>,
  );
  const canvas = container.querySelector('canvas')!;
  const send = (type: string, x: number, buttons: number) => act(() => {
    canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, clientX: x, clientY: 5, buttons }));
  });
  send('pointermove', 5, 0);
  expect(sink.setOverride).toHaveBeenCalledWith(expect.anything(), expect.anything());
  const owner: unknown = sink.setOverride.mock.lastCall?.[1];
  send('pointerdown', 5, 1);
  send('pointermove', 30, 1);
  if (phase === 'release') send('pointerup', 30, 0);
  expect(sink.setOverride).toHaveBeenLastCalledWith(null, owner);
});
