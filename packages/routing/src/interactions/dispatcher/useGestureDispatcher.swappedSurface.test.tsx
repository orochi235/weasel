/** A host that keeps one ref and swaps the element under it moves the listeners to the new element. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { useRef, useState, type RefObject, type ReactNode } from 'react';
import { useGestureDispatcher } from './useGestureDispatcher';
import { ActiveToolContextProvider } from '../actions/activeToolContext';
import { DepRegistryProvider } from '../actions/depRegistry';
import { ActionsProvider, useActionsRegistry } from '../actions/ActionsProvider';
import type { ActionsRegistry } from '../actions/registry';

afterEach(cleanup);

interface HostProps {
  generation: number;
  Surface?: (props: { canvasRef: RefObject<HTMLCanvasElement | null> }) => ReactNode;
  seen: (r: ActionsRegistry) => void;
  onDoubleClick?: () => void;
}

function Host({ generation, seen, onDoubleClick, Surface }: HostProps): ReactNode {
  const registry = useActionsRegistry()!;
  seen(registry);
  const ref = useRef<HTMLCanvasElement | null>(null);
  useGestureDispatcher({
    canvasRef: ref, actions: registry, entriesById: new Map(), clientToWorld: (x, y) => ({ x, y }),
    ...(onDoubleClick ? { onDoubleClick } : {}),
  });
  if (Surface) return <Surface canvasRef={ref} />;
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
  it('moves the listeners on a descendant-only replacement', async () => {
    let swap!: (generation: number | null) => void;
    function Surface({ canvasRef }: { canvasRef: RefObject<HTMLCanvasElement | null> }): ReactNode {
      const [generation, setGeneration] = useState<number | null>(0);
      swap = setGeneration;
      return generation === null ? null : <canvas key={generation} ref={canvasRef} />;
    }
    const seen = vi.fn<(r: ActionsRegistry) => void>();
    render(<Scope generation={0} seen={seen} Surface={Surface} />);
    const registry = seen.mock.calls[0]![0];
    const discarded = document.querySelector('canvas')!;
    await act(async () => { swap(1); });
    act(() => { discarded.dispatchEvent(press()); });
    expect(registry.holdsKeys()).toBe(false);
    act(() => { document.querySelector('canvas')!.dispatchEvent(press()); });
    expect(registry.holdsKeys()).toBe(true);
    await act(async () => { swap(null); });
    expect(registry.holdsKeys()).toBe(false);
    await act(async () => { swap(2); });
    act(() => { document.querySelector('canvas')!.dispatchEvent(press()); });
    expect(registry.holdsKeys()).toBe(true);
  });

  it('hears input on the new element', () => {
    let registry!: ActionsRegistry;
    const seen = (r: ActionsRegistry): void => { registry = r; };
    const { rerender } = render(<Scope generation={1} seen={seen} />);
    rerender(<Scope generation={2} seen={seen} />);
    act(() => { document.querySelector('canvas')!.dispatchEvent(press()); });
    expect(registry.holdsKeys()).toBe(true);
  });

  it('keeps the listeners when a render hands the same element to a new callback ref', () => {
    const held: RefObject<HTMLCanvasElement | null> = { current: null };
    function Dispatch(): ReactNode {
      useGestureDispatcher({
        canvasRef: held, actions: useActionsRegistry()!, entriesById: new Map(), clientToWorld: (x, y) => ({ x, y }),
      });
      return null;
    }
    const view = () => (
      <DepRegistryProvider>
        <ActionsProvider>
          <ActiveToolContextProvider>
            <canvas ref={(el) => { held.current = el; }} />
            <Dispatch />
          </ActiveToolContextProvider>
        </ActionsProvider>
      </DepRegistryProvider>
    );
    const { rerender } = render(view());
    const added = vi.spyOn(held.current!, 'addEventListener');
    const removed = vi.spyOn(held.current!, 'removeEventListener');
    rerender(view());
    expect(added).not.toHaveBeenCalled();
    expect(removed).not.toHaveBeenCalled();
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
