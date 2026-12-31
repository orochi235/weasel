/**
 * What `inPlane` carries into a parallax plane and back out when the camera
 * moves under a held drag, and what it leaves alone.
 */
import { describe, it, expect } from 'vitest';
import type { Action, DragSample, InvocationCtx, OngoingInvoker, OngoingOverlay } from '@weasel-js/routing';
import { createScene } from '@weasel-js/core/engine';
import {
  asNodeId, insertPreviewExtent, resolveOverlays, type RectPose, type Scene, inPlane, selectionLayer,
} from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import type { SelectionApi } from '@weasel-js/routing';
import type { ViewApi } from '@weasel-js/core/engine';

type S = Scene<unknown, string, unknown>;
const CAMERA: View = { x: 100, y: 0, scale: { x: 2, y: 2 } };

function skyScene(parallax: { pan: number; zoom: number | { x: number; y: number } }): S {
  return createScene<unknown, 'sky', RectPose>({
    systemLayers: [{ id: 'sky', parallax }],
    initial: [{ id: asNodeId('sun'), kind: 'mark', layer: 'sky', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} }],
  }) as unknown as S;
}

function probe(layerOf = selectionLayer) {
  const seen: InvocationCtx[] = [];
  const action: Action = {
    id: 'probe',
    label: 'Probe',
    invoker: {
      timing: 'ongoing',
      start(ctx) {
        seen.push(ctx);
        return { onMove: (c) => { seen.push(c); }, onEnd: (c) => { seen.push(c); } };
      },
    },
  };
  return { seen, action: inPlane(action, layerOf) };
}

function ctxAt(
  scene: S, view: ViewApi, start: { x: number; y: number }, current: { x: number; y: number },
  drag: Record<string, unknown> = {},
): InvocationCtx {
  return {
    world: current,
    modifiers: { alt: false, ctrl: false, meta: false, shift: false },
    deps: {
      operands: { get: () => ['sun'], clear: () => {}, set: () => {} } as unknown as SelectionApi,
      scene,
      view,
    },
    drag: { start, current, delta: { x: current.x - start.x, y: current.y - start.y }, ...drag },
  } as unknown as InvocationCtx;
}

describe('inPlane under a camera that moves mid-drag', () => {
  // A sky that pans at half the camera's rate, so a pan moves it on screen.
  const scene = skyScene({ pan: 0.5, zoom: 0 });

  it('keeps a handle\'s fixed point where it was in the plane at the press', () => {
    const { seen, action } = probe();
    let camera = CAMERA;
    const view: ViewApi = { get: () => camera, set: () => {} };
    const affordance = { kind: 'resize', targetIds: ['sun'], fixedPoint: { x: 110, y: 60 } };
    const press = { x: 130, y: 80 };
    (action.invoker as OngoingInvoker).start(ctxAt(scene, view, press, press, { affordance }))
      .onMove!((camera = { ...CAMERA, x: 120 }, ctxAt(scene, view, press, { x: 150, y: 80 }, { affordance })));
    expect(seen[1].drag!.affordance!.fixedPoint).toEqual(seen[0].drag!.affordance!.fixedPoint);
  });

  it('keeps each trail sample where it was in the plane when it arrived, so the trail starts at the drag\'s start', () => {
    const { seen, action } = probe();
    let camera = CAMERA;
    const view: ViewApi = { get: () => camera, set: () => {} };
    const press = { x: 110, y: 60 };
    const points: DragSample[] = [{ ...press, t: 0 } as DragSample];
    const handle = (action.invoker as OngoingInvoker).start(ctxAt(scene, view, press, press, { points }));
    const first = { ...seen[0].drag!.points![0] };
    camera = { ...CAMERA, x: 120 };
    points.push({ x: 130, y: 60, t: 1 } as DragSample);
    handle.onMove!(ctxAt(scene, view, press, { x: 130, y: 60 }, { points }));
    const trail = seen[1].drag!.points!;
    expect(trail[0]).toEqual(first);
    expect({ x: trail[0].x, y: trail[0].y }).toEqual(seen[1].drag!.start);
  });

  it.each(['commit', 'cancel'] as const)('keeps earlier samples where they landed when the %s hands over a fresh array', (reason) => {
    const { seen, action } = probe();
    let camera = CAMERA;
    const view: ViewApi = { get: () => camera, set: () => {} };
    const press = { x: 110, y: 60 };
    const points: DragSample[] = [{ ...press, t: 0 } as DragSample];
    const handle = (action.invoker as OngoingInvoker).start(ctxAt(scene, view, press, press, { points }));
    camera = { ...CAMERA, x: 120 };
    points.push({ x: 130, y: 60, t: 1 } as DragSample);
    handle.onMove!(ctxAt(scene, view, press, { x: 130, y: 60 }, { points }));
    const before = seen[1].drag!.points!.map((p) => ({ ...p }));
    camera = { ...CAMERA, x: 160 };
    const released = [...points, { x: 140, y: 60, t: 2 } as DragSample];
    handle.onEnd!(ctxAt(scene, view, press, { x: 140, y: 60 }, { points: released }), reason);
    const trail = seen[2].drag!.points!;
    expect(trail.slice(0, 2)).toEqual(before);
    expect(trail).toHaveLength(3);
  });
});

describe('inPlane insert previews', () => {
  function previewing(scene: S, preview: OngoingOverlay) {
    const action = inPlane({
      id: 'previewOnly', label: 'Preview only',
      invoker: { timing: 'ongoing', start: () => ({ overlay: () => preview }) },
    } as Action, () => 'sky');
    const view: ViewApi = { get: () => CAMERA, set: () => {} };
    const handle = (action.invoker as OngoingInvoker).start(ctxAt(scene, view, { x: 0, y: 0 }, { x: 0, y: 0 }));
    return handle.overlay!() as Extract<OngoingOverlay, { kind: 'insertPreview' }>;
  }

  it('passes a consumer kind\'s extras through untouched, whatever their keys', () => {
    const extras = { center: { x: 4, y: 4 }, radius: 4, a: { x: 1, y: 1 }, samples: [{ x: 1, y: 1 }] };
    const out = previewing(skyScene({ pan: 1, zoom: 0 }), {
      kind: 'insertPreview', shape: 'sticker', extras, bounds: { x: 0, y: 0, width: 8, height: 8 },
    });
    expect(out.extras).toEqual(extras);
  });

  it('draws a polygon in a plane that scales its axes apart as it lands, stretched on screen', () => {
    // x: the sky does not zoom, so plane x = 2·camera x − 100; y: it zooms with the camera, so plane y = camera y.
    const ov: OngoingOverlay = {
      kind: 'insertPreview', shape: 'polygon', bounds: { x: 40, y: 40, width: 20, height: 20 },
      extras: { kind: 'polygon', center: { x: 50, y: 50 }, radius: 10, sides: 4, rotation: 0 },
    };
    const plane = insertPreviewExtent(ov).bounds;
    const [drawn] = resolveOverlays([previewing(skyScene({ pan: 1, zoom: { x: 0, y: 1 } }), ov)]);
    const b = (drawn as Extract<ReturnType<typeof resolveOverlays>[number], { kind: 'insertPreview' }>).bounds;
    expect(b.x).toBeCloseTo((plane.x + 100) / 2, 9);
    expect(b.width).toBeCloseTo(plane.width / 2, 9);
    expect(b.y).toBeCloseTo(plane.y, 9);
    expect(b.height).toBeCloseTo(plane.height, 9);
  });
});
