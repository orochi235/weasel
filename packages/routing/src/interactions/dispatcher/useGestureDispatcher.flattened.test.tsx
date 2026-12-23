/** A canvas an ancestor flattens (`scaleX(0)`) maps no point: a hover there is skipped, and a drag keeps its last one. */
import { expect, it } from 'vitest';
import { act, render } from '@testing-library/react';
import { useRef } from 'react';
import { ActionsProvider, useActionsRegistry } from '../actions/ActionsProvider';
import type { Action } from '../actions/action';
import type { InvocationCtx } from '../actions/invoker';
import { ActiveToolContextProvider } from '../actions/activeToolContext';
import { DepRegistryProvider } from '../actions/depRegistry';
import { clientToCanvas } from '../../viewport/clientToCanvas';
import { useGestureDispatcher } from './useGestureDispatcher';

function Probe({ action }: { action: Action }) {
  const registry = useActionsRegistry();
  registry?.register(action);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const clientToWorld = (cx: number, cy: number) => {
    const at = clientToCanvas(canvasRef.current!, cx, cy);
    return at && { x: at[0], y: at[1] };
  };
  useGestureDispatcher({ canvasRef, actions: registry!, entriesById: new Map(), clientToWorld });
  return <canvas ref={canvasRef} />;
}

function mount() {
  const log: string[] = [];
  const said = (kind: string, ctx: InvocationCtx) => {
    log.push(`${kind} ${ctx.world.x},${ctx.world.y} by ${ctx.drag?.screenDelta?.x},${ctx.drag?.screenDelta?.y}`);
  };
  const action: Action = {
    id: 'probe.drag', label: 'drag', defaultBinding: { kind: 'drag' },
    invoker: {
      timing: 'ongoing',
      start: () => ({ onMove: (ctx) => said('move', ctx), onEnd: (ctx, how) => said(how, ctx) }),
    },
  };
  const { container } = render(
    <DepRegistryProvider>
      <ActiveToolContextProvider>
        <ActionsProvider><Probe action={action} /></ActionsProvider>
      </ActiveToolContextProvider>
    </DepRegistryProvider>,
  );
  const canvas = container.querySelector('canvas')!;
  let scaleX = 1;
  Object.defineProperty(canvas, 'offsetWidth', { value: 400 });
  Object.defineProperty(canvas, 'offsetHeight', { value: 400 });
  canvas.getBoundingClientRect = () => new DOMRect(0, 0, 400 * scaleX, 400);
  return {
    log,
    flatten: (flat: boolean) => { scaleX = flat ? 0 : 1; },
    fire: (type: string, x: number, y: number) => act(() => {
      canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, clientX: x, clientY: y }));
    }),
  };
}

it('skips the moves of a drag while its canvas is flat, and follows it again after', () => {
  const h = mount();
  h.fire('pointerdown', 20, 20);
  h.fire('pointermove', 80, 60);
  const before = h.log.length;
  h.flatten(true);
  h.fire('pointermove', 90, 70);
  expect(h.log).toHaveLength(before);
  h.flatten(false);
  h.fire('pointermove', 100, 80);
  h.fire('pointerup', 100, 80);
  expect(h.log.slice(before)).toEqual(['move 100,80 by 80,60', 'commit 100,80 by 80,60']);
});

it('ends a drag released on a flat canvas at the last point it had', () => {
  const h = mount();
  h.fire('pointerdown', 20, 20);
  h.fire('pointermove', 80, 60);
  h.flatten(true);
  h.fire('pointermove', 90, 70);
  h.fire('pointerup', 95, 75);
  expect(h.log.at(-1)).toBe('commit 80,60 by 60,40');
});

it('starts nothing from a press on a flat canvas', () => {
  const h = mount();
  h.flatten(true);
  h.fire('pointerdown', 20, 20);
  h.flatten(false);
  h.fire('pointermove', 80, 60);
  h.fire('pointerup', 80, 60);
  expect(h.log).toEqual([]);
});
