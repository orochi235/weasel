/** A host that keeps one ref and swaps the element under it moves the listeners to the new element. */
import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { useRef, type ReactNode } from 'react';
import { useGestureDispatcher } from './useGestureDispatcher';
import { ActiveToolContextProvider } from '../actions/activeToolContext';
import { DepRegistryProvider } from '../actions/depRegistry';
import { ActionsProvider, useActionsRegistry } from '../actions/ActionsProvider';
import type { ActionsRegistry } from '../actions/registry';

afterEach(cleanup);

function Host({ generation, seen }: { generation: number; seen: (r: ActionsRegistry) => void }): ReactNode {
  const registry = useActionsRegistry()!;
  seen(registry);
  const ref = useRef<HTMLCanvasElement | null>(null);
  useGestureDispatcher({ canvasRef: ref, actions: registry, entriesById: new Map() });
  return <canvas key={generation} ref={ref} />;
}

function Scope({ generation, seen }: { generation: number; seen: (r: ActionsRegistry) => void }): ReactNode {
  return (
    <DepRegistryProvider>
      <ActionsProvider>
        <ActiveToolContextProvider><Host generation={generation} seen={seen} /></ActiveToolContextProvider>
      </ActionsProvider>
    </DepRegistryProvider>
  );
}

const press = () => new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1, button: 0, buttons: 1 });

describe('a canvas element swapped under one ref', () => {
  it('hears input on the new element', () => {
    let registry!: ActionsRegistry;
    const seen = (r: ActionsRegistry): void => { registry = r; };
    const { rerender } = render(<Scope generation={1} seen={seen} />);
    rerender(<Scope generation={2} seen={seen} />);
    act(() => { document.querySelector('canvas')!.dispatchEvent(press()); });
    expect(registry.holdsKeys()).toBe(true);
  });
});
