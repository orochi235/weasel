/**
 * The broken-link marks on a real `<SceneCanvas>` with a declared view of its own camera: the overlay draws in the
 * surface and in the view, each through its own camera, and not in a view that hides the nodes' layer.
 * `WeaselRenderer` is replaced by a recorder so `<Canvas>` gets past its WebGL bail-out.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { act, cleanup } from '@testing-library/react';
import { renderWithKeys as render } from '@weasel-js/react/testing/giveKeys';
import { IDENTITY_POSE_COMPOSITION, SceneCanvas, createScene, type RenderLayer } from '@weasel-js/core';
import { viewWorldToScreen, polygonFromPoints, type PolygonPath, type View } from '@weasel-js/geom';
import { constraintLinkNode } from './constraintLinks';
import { createConstraintLinkMarks } from './constraintLinkMarks';

vi.mock('@weasel-js/renderer', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@weasel-js/renderer')>()),
  WeaselRenderer: class {
    get dpr(): number { return globalThis.devicePixelRatio || 1; }
    render(): void {}
    withImageReads<T>(paint: () => T): T { return paint(); }
    lastFrameStats() { return { retained: { composited: 0, declined: 0 } }; }
    resize(): void {}
    setTarget(): void {}
    dispose(): void {}
    registerProgram(): void {}
  },
}));

beforeAll(() => {
  const proto = HTMLCanvasElement.prototype as unknown as Record<string, unknown>;
  const gl = { enable: () => {} };
  proto.getContext = function getContext(kind: string) { return kind === 'webgl2' ? gl : null; };
});
afterEach(() => cleanup());

const nextFrame = () => act(async () => {
  await new Promise<void>((r) => requestAnimationFrame(() => r()));
});

const poly = (...pts: [number, number][]) => polygonFromPoints(pts.map(([x, y]) => ({ x, y }))) as PolygonPath;

/** A square and a triangle whose anchor 0, at (40, -20), the link holds on the square's top edge. */
function scene() {
  const s = createScene<Record<string, unknown>, 'main', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });
  const square = s.add({ kind: 'mark', layer: 'main', pose: poly([0, 0], [100, 0], [100, 100], [0, 100]), data: {} });
  const triangle = s.add({ kind: 'mark', layer: 'main', pose: poly([40, -20], [40, -50], [10, -50]), data: {} });
  s.add(constraintLinkNode<unknown>({
    layer: 'main', nodes: [triangle, square], constraint: { kind: 'onPath', anchor: 0, segment: [3, 4] },
  }) as never);
  return s;
}

/** The entry, with what its overlay drew in each view this frame: the view id, its camera, and the dashed line's
 *  start, which sits on the held anchor. */
function recorded() {
  const entry = createConstraintLinkMarks({ stroke: '#0e9f8e', conflictStroke: '#e5484d' });
  const overlay = entry.overlay as RenderLayer<unknown>;
  const drawn = new Map<string | null, { view: View; from: { x: number; y: number } | null }>();
  const draw = overlay.draw;
  overlay.draw = (data, view, dims) => {
    const out = draw(data, view, dims);
    const dashed = out.find((c) => (c as { stroke?: { dash?: number[] } }).stroke?.dash) as { path: PolygonPath } | undefined;
    drawn.set((data as { viewId: string | null }).viewId, {
      view, from: dashed ? { x: dashed.path.coords[0]!, y: dashed.path.coords[1]! } : null,
    });
    return out;
  };
  return { entry, drawn };
}

const INSET: View = { x: -200, y: -100, scale: { x: 3, y: 3 } };

describe('broken constraint links on a canvas with a view of its own camera', () => {
  it('draws the held anchor\'s mark in the surface and in the view, each through its own camera', async () => {
    const { entry, drawn } = recorded();
    render(
      <SceneCanvas scene={scene()} width={600} height={400} layers={{}} ambient={[entry]}
        views={[{ id: 'inset', bounds: { x: 300, y: 200, width: 200, height: 150 }, view: INSET }]} />,
    );
    await nextFrame();
    const surface = drawn.get(null);
    const inset = drawn.get('inset');
    expect(surface?.from).toEqual(viewWorldToScreen(surface!.view, { x: 40, y: -20 }));
    expect(inset?.view).toMatchObject({ scale: { x: 3, y: 3 } });
    const want = viewWorldToScreen(inset!.view, { x: 40, y: -20 });
    expect(inset!.from!.x).toBeCloseTo(want.x, 3);
    expect(inset!.from!.y).toBeCloseTo(want.y, 3);
  });

  it('draws no mark in a view that hides the nodes\' layer', async () => {
    const { entry, drawn } = recorded();
    render(
      <SceneCanvas scene={scene()} width={600} height={400} layers={{}} ambient={[entry]}
        views={[{ id: 'inset', bounds: { x: 300, y: 200, width: 200, height: 150 }, view: INSET, layerVisibility: { 'scene:main': false } }]} />,
    );
    await nextFrame();
    expect(drawn.get(null)?.from).not.toBeNull();
    expect(drawn.get('inset')?.from ?? null).toBeNull();
  });
});
