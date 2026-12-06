/** Tearing the listeners down ends a gesture on a view's dispatcher that has left the targets while it ran. */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { act } from '@testing-library/react';
import { renderWithKeys as render } from '@weasel-js/react/testing/giveKeys';
import { useRef, type ReactElement, type ReactNode } from 'react';
import { useGestureDispatcher, type DispatcherViewTarget } from './useGestureDispatcher';
import { createDispatcher } from './dispatcher';
import { ActiveToolContextProvider } from '../actions/activeToolContext';
import { DepRegistryProvider } from '../actions/depRegistry';
import { ActionsProvider, useAction, useActionsRegistry } from '../actions/ActionsProvider';
import type { Action } from '../actions/action';

beforeAll(() => {
  HTMLCanvasElement.prototype.setPointerCapture = vi.fn();
  HTMLCanvasElement.prototype.releasePointerCapture = vi.fn();
});

/** The panel is every point at client x >= 100. */
const viewAt = (_pointerId: number | null, x: number): { id: string | null } => ({ id: x >= 100 ? 'panel' : null });
const resolver = { at: viewAt, begin: viewAt, end: (): void => {} };

function mount(action: Action) {
  const panel = createDispatcher();
  const target: DispatcherViewTarget = {
    id: 'panel', dispatcher: panel, affordanceAt: undefined, classifyTarget: undefined, clientToWorld: undefined,
  };
  const live = { targets: [target] };
  function Mount({ enabled }: { enabled: boolean }): ReactNode {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const registry = useActionsRegistry();
    useAction(action);
    useGestureDispatcher({
      canvasRef, actions: registry!, entriesById: new Map(), enabled,
      views: { targets: () => live.targets, resolver },
    });
    return <canvas ref={canvasRef} data-testid="c" />;
  }
  const tree = (enabled: boolean): ReactElement => (
    <DepRegistryProvider>
      <ActiveToolContextProvider>
        <ActionsProvider><Mount enabled={enabled} /></ActionsProvider>
      </ActiveToolContextProvider>
    </DepRegistryProvider>
  );
  const { rerender } = render(tree(true));
  const canvas = document.querySelector('[data-testid="c"]')!;
  return {
    panel, canvas,
    removeView: (): void => { live.targets = []; },
    disable: (): void => { rerender(tree(false)); },
  };
}

const ongoing = (id: string, defaultBinding: Action['defaultBinding'], ended: string[]): Action => ({
  id, label: id, defaultBinding,
  invoker: { timing: 'ongoing', start: () => ({ onMove: () => {}, onEnd: (_ctx, reason) => { ended.push(reason); } }) },
});

describe('a gesture on a view removed from the targets while it runs', () => {
  it('ends a held key when the listeners are torn down', () => {
    const ended: string[] = [];
    const { panel, canvas, removeView, disable } = mount(ongoing('test.hold', { kind: 'keyHeld', key: 'h' }, ended));
    act(() => { canvas.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 1, clientX: 150, clientY: 10 })); });
    act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'h', code: 'KeyH' })); });
    expect(panel.inFlight().size).toBe(1);
    removeView();
    disable();
    expect(ended).toEqual(['cancel']);
    expect(panel.inFlight().size).toBe(0);
  });

  it('ends a drag when the listeners are torn down', () => {
    const ended: string[] = [];
    const { panel, canvas, removeView, disable } = mount(ongoing('test.drag', { kind: 'drag' }, ended));
    const pointer = (type: string, x: number): void => {
      act(() => {
        canvas.dispatchEvent(new PointerEvent(type, {
          bubbles: true, pointerId: 1, pointerType: 'mouse', button: 0, buttons: 1, clientX: x, clientY: 10,
        }));
      });
    };
    pointer('pointerdown', 150);
    pointer('pointermove', 190);
    expect(panel.inFlight().size).toBe(1);
    removeView();
    disable();
    expect(ended).toEqual(['cancel']);
    expect(panel.inFlight().size).toBe(0);
  });
});
