/** A held pointer's hovers: which bindings hear them, and what is shown once the pointer leaves the surface. */
import { describe, expect, it } from 'vitest';
import { act, render } from '@testing-library/react';
import { useRef } from 'react';
import { ActionsProvider, useActionsRegistry } from '../actions/ActionsProvider';
import { ActiveToolContextProvider } from '../actions/activeToolContext';
import { DepRegistryProvider } from '../actions/depRegistry';
import type { Action } from '../actions/action';
import type { ActionsRegistry } from '../actions/registry';
import { useGestureDispatcher } from './useGestureDispatcher';

function mount(actions: readonly Action[]) {
  let registry: ActionsRegistry | null = null;
  function Probe() {
    registry = useActionsRegistry();
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    for (const action of actions) registry?.register(action);
    useGestureDispatcher({ canvasRef, actions: registry!, entriesById: new Map(), classifyTarget: () => ({ bodyTarget: 'empty' }) });
    return <canvas ref={canvasRef} />;
  }
  const { container } = render(
    <DepRegistryProvider><ActiveToolContextProvider><ActionsProvider><Probe /></ActionsProvider></ActiveToolContextProvider></DepRegistryProvider>,
  );
  const canvas = container.querySelector('canvas')!;
  const fire = (type: string, init: PointerEventInit = {}): void => {
    act(() => { canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, ...init })); });
  };
  return { canvas, fire, register: (a: Action) => { act(() => { registry!.register(a); }); } };
}

const follow = (id: string, run: (params: Record<string, unknown>) => void, held: true | 'optional' = true): Action => ({
  id, label: id, defaultBinding: { kind: 'hover', held },
  invoker: { timing: 'immediate', run: (_deps, params) => run(params as Record<string, unknown>) },
});

describe('a held hover binding that goes live mid-press', () => {
  it('hears the moves after it, in the same view', () => {
    const { fire, register } = mount([]);
    const seen: number[] = [];
    fire('pointerdown', { clientX: 5, clientY: 5, button: 0, buttons: 1 });
    fire('pointermove', { clientX: 20, clientY: 5, buttons: 1 });
    register(follow('trail', (p) => { seen.push(p.clientX as number); }));
    fire('pointermove', { clientX: 30, clientY: 5, buttons: 1 });
    expect(seen).toEqual([30]);
  });
});
