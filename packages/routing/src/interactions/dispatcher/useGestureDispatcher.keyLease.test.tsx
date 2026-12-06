/** A dispatcher holds its scope's place in the key order only while it listens for keys. */
import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { useRef, type ReactNode } from 'react';
import { useGestureDispatcher } from './useGestureDispatcher';
import { ActiveToolContextProvider } from '../actions/activeToolContext';
import { DepRegistryProvider } from '../actions/depRegistry';
import { ActionsProvider, useActionsRegistry } from '../actions/ActionsProvider';
import type { ActionsRegistry } from '../actions/registry';

afterEach(cleanup);

function Canvas({ keyboard, seen }: { keyboard: boolean; seen: (r: ActionsRegistry) => void }): ReactNode {
  const registry = useActionsRegistry()!;
  seen(registry);
  const ref = useRef<HTMLCanvasElement | null>(null);
  useGestureDispatcher({ canvasRef: ref, actions: registry, entriesById: new Map(), keyboard });
  return <canvas ref={ref} />;
}

function Scope({ keyboard, seen }: { keyboard: boolean; seen: (r: ActionsRegistry) => void }): ReactNode {
  return (
    <DepRegistryProvider>
      <ActionsProvider>
        <ActiveToolContextProvider><Canvas keyboard={keyboard} seen={seen} /></ActiveToolContextProvider>
      </ActionsProvider>
    </DepRegistryProvider>
  );
}

const press = () => new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1, button: 0, buttons: 1 });

describe('the key lease', () => {
  it('is given up when keyboard is turned off on the only canvas taking keys', () => {
    let registry!: ActionsRegistry;
    const { rerender } = render(<Scope keyboard seen={(r) => { registry = r; }} />);
    act(() => { document.querySelector('canvas')!.dispatchEvent(press()); });
    expect(registry.holdsKeys()).toBe(true);
    rerender(<Scope keyboard={false} seen={(r) => { registry = r; }} />);
    expect(registry.holdsKeys()).toBe(false);
  });
});
