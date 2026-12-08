/** A host that keeps one ref and swaps the element under it moves the listeners to the new element. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { useRef, type ReactNode } from 'react';
import { useGestureDispatcher } from './useGestureDispatcher';
import { ActiveToolContextProvider } from '../actions/activeToolContext';
import { DepRegistryProvider } from '../actions/depRegistry';
import { ActionsProvider, useActionsRegistry } from '../actions/ActionsProvider';
import type { ActionsRegistry } from '../actions/registry';

afterEach(cleanup);

interface HostProps {
  generation: number;
  seen: (r: ActionsRegistry) => void;
  onDoubleClick?: () => void;
}

function Host({ generation, seen, onDoubleClick }: HostProps): ReactNode {
  const registry = useActionsRegistry()!;
  seen(registry);
  const ref = useRef<HTMLCanvasElement | null>(null);
  useGestureDispatcher({
    canvasRef: ref, actions: registry, entriesById: new Map(), clientToWorld: (x, y) => ({ x, y }),
    ...(onDoubleClick ? { onDoubleClick } : {}),
  });
  return <canvas key={generation} ref={ref} />;
}

function Scope(props: HostProps): ReactNode {
  return (
    <DepRegistryProvider>
      <ActionsProvider>
        <ActiveToolContextProvider><Host {...props} /></ActiveToolContextProvider>
      </ActionsProvider>
    </DepRegistryProvider>
  );
}

const press = () => new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1, button: 0, buttons: 1 });

function click(): void {
  const canvas = document.querySelector('canvas')!;
  act(() => {
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 5, clientY: 5, pointerId: 1 }));
    canvas.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: 5, clientY: 5, pointerId: 1 }));
  });
}

describe('a canvas element swapped under one ref', () => {
  it('hears input on the new element', () => {
    let registry!: ActionsRegistry;
    const seen = (r: ActionsRegistry): void => { registry = r; };
    const { rerender } = render(<Scope generation={1} seen={seen} />);
    rerender(<Scope generation={2} seen={seen} />);
    act(() => { document.querySelector('canvas')!.dispatchEvent(press()); });
    expect(registry.holdsKeys()).toBe(true);
  });

  it('makes no double click of one click on each element', () => {
    const onDoubleClick = vi.fn();
    const seen = (): void => {};
    const { rerender } = render(<Scope generation={1} seen={seen} onDoubleClick={onDoubleClick} />);
    click();
    rerender(<Scope generation={2} seen={seen} onDoubleClick={onDoubleClick} />);
    click();
    expect(onDoubleClick).not.toHaveBeenCalled();
  });
});
