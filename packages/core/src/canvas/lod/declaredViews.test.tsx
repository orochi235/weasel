/**
 * A view declared on a canvas draws the canvas's layers through its own camera, so it has rungs of its own: neither
 * overwrites the other's, and a press, a region select and a snap in each read the view they were made in.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { useOptionalDepRegistry, type DepRegistry } from '@weasel-js/routing/react';
import { createScene } from 'core/scene/scene';
import { asNodeId, type RectPose } from 'core/scene/types';
import type { SnapDep } from 'interactions/actions/depTypes/snapDep';
import { hitTestRect, regionPickOptions } from '../deps/hitTestArea';
import { SceneCanvas } from '../SceneCanvas/SceneCanvas';
import type { FeaturePreset } from '../SceneCanvas/features';
import type { PresetBuildContext } from '../SceneCanvas/presetBuild';

vi.mock('@weasel-js/renderer', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@weasel-js/renderer')>()),
  WeaselRenderer: class {
    get dpr(): number { return globalThis.devicePixelRatio || 1; }
    withImageReads<T>(paint: () => T): T { return paint(); }
    render(): void {}
    lastFrameStats() { return { retained: { composited: 0, declined: 0 } }; }
    resize(): void {}
    dispose(): void {}
  },
}));

beforeEach(() => {
  const proto = HTMLCanvasElement.prototype as unknown as Record<string, unknown>;
  proto.getContext = (kind: string) => (kind === 'webgl2' ? { enable: () => {} } : null);
  proto.setPointerCapture = () => {};
  proto.releasePointerCapture = () => {};
});

const FREE = { suspend: false, constrain: false };
const fill = { paint: { kind: 'solid' as const, color: '#336699' } };

/** A canvas at 1x beside an inset at 8x, over a 10-unit group collapsed below 24 px that holds one rect. */
async function mounted() {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const pose = { x: 10, y: 10, width: 10, height: 10 };
  const g = scene.add({ id: asNodeId('g'), kind: 'group', layer: 'main', pose, data: { background: fill } });
  scene.add({ id: asNodeId('m'), kind: 'mark', layer: 'main', parent: g, pose: { ...pose, x: 0, y: 0 }, data: { shape: 'rect', fill } });
  let ctx!: PresetBuildContext;
  let deps!: DepRegistry;
  const spy: FeaturePreset = { id: 'spy', build: (c) => { ctx = c; return {}; } };
  const Deps = () => { deps = useOptionalDepRegistry()!; return null; };
  render(
    <SceneCanvas scene={scene as never} width={200} height={200} dpr={1} features={[spy]}
      layers={{ scene: { lod: { collapseBelowPx: 24 } } } as never}
      views={[{ id: 'inset', bounds: { x: 100, y: 0, width: 100, height: 100 }, defaultView: { x: 10, y: 10, scale: { x: 8, y: 8 } } }]}>
      <Deps />
    </SceneCanvas>,
  );
  await act(() => new Promise<void>((r) => requestAnimationFrame(() => r())));
  const snap = () => (deps.get as (n: string) => unknown)('snap') as SnapDep;
  return { scene, pick: ctx.pick, snap };
}

describe('level of detail in a declared view', () => {
  it('lands a press on what each view draws', async () => {
    const { pick } = await mounted();
    expect(pick.everyIn({ x: 15, y: 15 })).toEqual(['g']);
    expect(pick.everyIn({ x: 15, y: 15 }, 'inset')).toEqual(['g', 'm']);
  });

  it('selects in a region what each view draws', async () => {
    const { pick, scene } = await mounted();
    const own = { get: () => ({ x: 0, y: 0, scale: { x: 1, y: 1 } }) };
    const inset = { viewId: 'inset', get: () => ({ x: 10, y: 10, scale: { x: 8, y: 8 } }) };
    const ids = (v: typeof own) => hitTestRect(scene as never, { x: 9, y: 9, width: 12, height: 12 }, regionPickOptions(v, undefined, pick.lodFor(v)));
    expect([ids(own), ids(inset)]).toEqual([['g'], ['m']]);
  });

  it('snaps to the anchors each view draws', async () => {
    const { snap } = await mounted();
    // Beside the mark's corner at (10, 10): drawn in the inset, folded into the group's box on the canvas.
    const held = (viewId?: string) => snap().begin({ gesture: 'point', press: { x: 0, y: 0 }, ...(viewId ? { viewId } : {}) })
      .at({ x: 10.5, y: 10.5 }, FREE).held;
    expect([held(), held('inset')]).toEqual([false, true]);
  });
});
