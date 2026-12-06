/** Tearing a dispatcher's listeners down with the pointer still over it ends the hover, as the pointer leaving would. */
import { describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { useRef, type ReactNode } from 'react';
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
