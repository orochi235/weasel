/**
 * Input and deps resolved for the view an event landed in, not for view zero:
 * the pointer coordinates a paste reads, the world rect a paste centers on,
 * and the dispatcher an Escape cancels.
 */
import { describe, it, expect, vi, beforeAll } from 'vitest';
import { render, fireEvent, createEvent, act } from '@testing-library/react';
import { useEffect } from 'react';
import { SceneCanvas } from '../SceneCanvas/SceneCanvas';
import { CanvasView } from './CanvasView';
import { createScene } from 'core/scene/scene';
import { usePointerContext, type PointerContextValue } from '@weasel-js/routing/react';
import { useOptionalViewRegistry, type ViewRegistry } from './viewRegistry';
import type { View } from 'core/viewport/view';

type D = { kind: 'rect' };
type P = { x: number; y: number; width: number; height: number };

/** The panel occupies x ∈ [100, 200) of a 300×200 canvas at the client origin. */
const PANEL = { x: 100, y: 0, width: 100, height: 100 };
const PANEL_VIEW: View = { x: 1000, y: 2000, scale: { x: 2, y: 2 } };

beforeAll(() => {
  const proto = HTMLCanvasElement.prototype as unknown as Record<string, unknown>;
  proto.getContext = vi.fn(() => null);
  proto.setPointerCapture = vi.fn();
  proto.releasePointerCapture = vi.fn();
});

function mount() {
  const scene = createScene<D, 'main', P>({ systemLayers: [{ id: 'main' }] });
  let pointerCtx: PointerContextValue | null = null;
  let registry: ViewRegistry | null = null;
  function Probe() {
    const c = usePointerContext();
    const r = useOptionalViewRegistry();
    useEffect(() => { pointerCtx = c; registry = r; });
    return null;
  }
  const r = render(
    <SceneCanvas scene={scene} layers={{}} width={300} height={200}>
      <CanvasView id="panel" bounds={PANEL} defaultView={PANEL_VIEW} />
      <Probe />
    </SceneCanvas>,
  );
  return {
    canvas: r.container.querySelector('canvas')!,
    pointerCtx: (): PointerContextValue => pointerCtx!,
    panel: () => registry!.list().find((v) => v.id === 'panel')!,
  };
}

function pointerMoveAt(el: Element, clientX: number, clientY: number) {
  const move = createEvent.pointerMove(el, { pointerId: 1 });
  Object.defineProperty(move, 'clientX', { value: clientX });
  Object.defineProperty(move, 'clientY', { value: clientY });
  fireEvent(el, move);
}

describe('pointer world coordinates follow the view under the cursor', () => {
  it('reports panel-space coords and the panel id inside it, canvas-space outside it', () => {
    const h = mount();
    // Outside the panel: the canvas's own identity camera.
    pointerMoveAt(h.canvas, 42, 17);
    expect(h.pointerCtx().get()).toEqual({ world: { x: 42, y: 17 }, viewId: null });
    // Inside it: panel-local (50, 10) through a 2× camera at (1000, 2000).
    pointerMoveAt(h.canvas, 150, 10);
    expect(h.pointerCtx().get()).toEqual({ world: { x: 1025, y: 2005 }, viewId: 'panel' });
  });
});

it('reports click and double-click hits in the routed view and identifies its world', () => {
  const scene = createScene<D, 'main' | 'top', P>({ systemLayers: [{ id: 'main' }, { id: 'top' }] });
  const pose = { x: 1020, y: 2000, width: 20, height: 20 };
  const visible = scene.add({ kind: 'mark', layer: 'main', pose, data: { kind: 'rect' } });
  scene.add({ kind: 'mark', layer: 'top', pose, data: { kind: 'rect' } });
  const onClick = vi.fn();
  const onDoubleClick = vi.fn();
  const { container } = render(
    <SceneCanvas scene={scene} layers={{}} width={300} height={200} onClick={onClick} onDoubleClick={onDoubleClick}>
      <CanvasView id="panel" bounds={PANEL} defaultView={PANEL_VIEW} layerVisibility={{ 'scene:top': false }} />
    </SceneCanvas>,
  );
  const canvas = container.querySelector('canvas')!;
  const click = () => act(() => {
    const point = { bubbles: true, clientX: 150, clientY: 10, pointerId: 1 };
    canvas.dispatchEvent(new PointerEvent('pointerdown', point));
    canvas.dispatchEvent(new PointerEvent('pointerup', point));
  });
  click();
  click();
  const hit = expect.objectContaining({ id: visible, viewId: 'panel', world: { x: 1025, y: 2005 } });
  expect.soft(onClick).toHaveBeenLastCalledWith(hit);
  expect(onDoubleClick).toHaveBeenCalledWith(hit);
});

describe('a view answers the ingestion and dispatcher deps for itself', () => {
  it('centers a paste on its own camera', () => {
    const h = mount();
    const deps = h.panel().target.deps!();
    expect(deps.ingestion!.viewportWorldRect()).toEqual({
      x: 1000, y: 2000, width: PANEL.width / 2, height: PANEL.height / 2,
    });
  });

  it('cancels its own in-flight gesture, not the surface\'s', () => {
    const h = mount();
    const panel = h.panel();
    const spy = vi.spyOn(panel.target.dispatcher, 'cancelAll');
    panel.target.deps!().dispatcher!.cancelAll('cancel');
    expect(spy).toHaveBeenCalledWith('cancel');
  });
});
