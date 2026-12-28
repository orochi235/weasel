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

interface CanvasProps {
  keyboard?: boolean;
  claimKeys?: boolean;
  seen?: (r: ActionsRegistry) => void;
  /** The canvas's key, a new one replacing the element under the ref; `null` renders none. */
  element?: string | null;
}

function Canvas({ keyboard = true, claimKeys = false, seen, element = 'a' }: CanvasProps): ReactNode {
  const registry = useActionsRegistry()!;
  seen?.(registry);
  const ref = useRef<HTMLCanvasElement | null>(null);
  useGestureDispatcher({ canvasRef: ref, actions: registry, entriesById: new Map(), keyboard, claimKeys });
  return element === null ? null : <canvas key={element} ref={ref} />;
}

function Scope({ children, ...canvas }: CanvasProps & { children?: ReactNode }): ReactNode {
  return (
    <DepRegistryProvider>
      <ActionsProvider>
        <ActiveToolContextProvider><Canvas {...canvas} />{children}</ActiveToolContextProvider>
      </ActionsProvider>
    </DepRegistryProvider>
  );
}

const press = () => new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1, button: 0, buttons: 1 });

describe('the key lease', () => {
  it('claims keys when a surface appears or returns, and leaves the current owner on replacement', () => {
    let first!: ActionsRegistry;
    let second!: ActionsRegistry;
    const tree = (element: string | null): ReactNode => (
      <>
        <Scope seen={(r) => { first = r; }} />
        <Scope claimKeys element={element} seen={(r) => { second = r; }} />
      </>
    );
    const { rerender } = render(tree(null));
    expect(second.holdsKeys()).toBe(false);
    act(() => { document.querySelector('canvas')!.dispatchEvent(press()); });
    expect(first.holdsKeys()).toBe(true);
    rerender(tree('a'));
    expect(second.holdsKeys()).toBe(true);
    act(() => { document.querySelector('canvas')!.dispatchEvent(press()); });
    rerender(tree('b'));
    expect(first.holdsKeys()).toBe(true);
    rerender(tree(null));
    rerender(tree('c'));
    expect(second.holdsKeys()).toBe(true);
  });

  it('is given up when keyboard is turned off on the only canvas taking keys', () => {
    let registry!: ActionsRegistry;
    const { rerender } = render(<Scope keyboard seen={(r) => { registry = r; }} />);
    act(() => { document.querySelector('canvas')!.dispatchEvent(press()); });
    expect(registry.holdsKeys()).toBe(true);
    rerender(<Scope keyboard={false} seen={(r) => { registry = r; }} />);
    expect(registry.holdsKeys()).toBe(false);
  });

  describe('when the element under a ref that stays changes', () => {
    const held = (element: string | null, other?: ReactNode): boolean => {
      let registry!: ActionsRegistry;
      const seen = (r: ActionsRegistry): void => { registry = r; };
      const { rerender } = render(<Scope seen={seen}>{other}</Scope>);
      act(() => { document.querySelector('canvas')!.dispatchEvent(press()); });
      expect(registry.holdsKeys()).toBe(true);
      rerender(<Scope seen={seen} element={element}>{other}</Scope>);
      return registry.holdsKeys();
    };

    it('is given up when the only canvas is removed', () => { expect(held(null)).toBe(false); });
    it('is kept when another element replaces it', () => { expect(held('b')).toBe(true); });
    it('is kept for a second canvas on the registry', () => { expect(held(null, <Canvas />)).toBe(true); });
  });
});
