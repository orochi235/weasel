/** A held pointer's hovers: which bindings hear them, and what is shown once the pointer leaves the surface. */
import { describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { useRef } from 'react';
import { ActionsProvider, useActionsRegistry } from '../actions/ActionsProvider';
import { ActiveToolContextProvider } from '../actions/activeToolContext';
import { DepRegistryProvider } from '../actions/depRegistry';
import type { Action } from '../actions/action';
import type { ActionsRegistry } from '../actions/registry';
import { useGestureDispatcher } from './useGestureDispatcher';

function Probe({ actions, seen }: { actions: readonly Action[]; seen: (registry: ActionsRegistry) => void }) {
  const registry = useActionsRegistry()!;
  seen(registry);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  for (const action of actions) registry.register(action);
  useGestureDispatcher({ canvasRef, actions: registry, entriesById: new Map(), classifyTarget: () => ({ bodyTarget: 'empty' }) });
  return <canvas ref={canvasRef} />;
}

function mount(actions: readonly Action[]) {
  let registry: ActionsRegistry | null = null;
  const { container } = render(
    <DepRegistryProvider><ActiveToolContextProvider><ActionsProvider>
      <Probe actions={actions} seen={(r) => { registry = r; }} />
    </ActionsProvider></ActiveToolContextProvider></DepRegistryProvider>,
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

describe('a captured pointer dragged outside the surface', () => {
  function captured() {
    const run = vi.fn();
    const { canvas, fire } = mount([follow('trail', run, 'optional')]);
    canvas.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: 0, width: 100, height: 100 });
    canvas.hasPointerCapture = () => true;
    return { run, fire };
  }

  it('runs no held hover binding for its first move out', () => {
    const { run, fire } = captured();
    fire('pointerdown', { clientX: 50, clientY: 50, button: 0, buttons: 1 });
    fire('pointermove', { clientX: 60, clientY: 50, buttons: 1 });
    fire('pointermove', { clientX: 160, clientY: 50, buttons: 1 });
    fire('pointermove', { clientX: 170, clientY: 50, buttons: 1 });
    expect(run.mock.calls.map((c) => c[0].clientX)).toEqual([60]);
  });

  it('hears its moves again once it comes back inside', () => {
    const { run, fire } = captured();
    fire('pointerdown', { clientX: 50, clientY: 50, button: 0, buttons: 1 });
    fire('pointermove', { clientX: 160, clientY: 50, buttons: 1 });
    fire('pointermove', { clientX: 70, clientY: 50, buttons: 1 });
    expect(run.mock.calls.map((c) => c[0].clientX)).toEqual([70]);
  });

  it('leaves the surface on its first move out, without waiting for the release', () => {
    const putAway = vi.fn();
    const { canvas, fire } = mount([{
      ...follow('putAway', (p) => putAway(p.clientX)), defaultBinding: { kind: 'hover', motion: 'leave', held: 'optional' },
    }]);
    canvas.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: 0, width: 100, height: 100 });
    canvas.hasPointerCapture = () => true;
    fire('pointermove', { clientX: 50, clientY: 50 });
    fire('pointerdown', { clientX: 50, clientY: 50, button: 0, buttons: 1 });
    fire('pointermove', { clientX: 160, clientY: 50, buttons: 1 });
    expect(putAway.mock.calls).toEqual([[50]]);
  });
});
