/** A parallax scene layer kept as tiles: in its plane's world, which the camera slides. */
import { describe, expect, it } from 'vitest';
import { mat3, viewToMat3 } from '@weasel-js/geom';
import type { DrawCommand } from '@weasel-js/renderer';
import { createScene } from 'core/scene/scene';
import { asNodeId as id, type RectPose } from 'core/scene/types';
import { deriveParallaxView, type ParallaxOptions } from 'core/viewport/parallax';
import type { View } from 'core/viewport/view';
import { drawOne, paintBounds, quadsIn, SIZE, tiledView, xsIn } from './tiledView.fixture';
import { buildSceneLayers } from '../sceneSlot/buildSceneLayer';
import { sceneToAdapter } from '../sceneAdapter/sceneAdapter';
import { sceneViewFrame } from './sceneViewRender';

const FAR: ParallaxOptions = { pan: 0.5, zoom: 0.5, anchor: { x: 10, y: 20 } };
const VIEW: View = { x: 40, y: 30, scale: { x: 2, y: 2 } };
const TILES = { far: { tilePx: 64, fadeMs: 0 } };
const at = (x: number, y = 10): RectPose => ({ x, y, width: 10, height: 10 });

function sceneOf() {
  return createScene<null, 'far' | 'near', RectPose>({
    systemLayers: [{ id: 'far', parallax: FAR }, { id: 'near' }],
    initial: [
      { id: id('f'), kind: 'mark', layer: 'far', pose: at(50, 40), data: null },
      { id: id('n'), kind: 'mark', layer: 'near', pose: at(60, 40), data: null },
    ],
  });
}

/** Where each rect lands on screen, by the x it was drawn at, quads standing for what was baked into them. */
function placed(cmds: readonly DrawCommand[], baker: ReturnType<typeof tiledView>['baker'], m = mat3.identity()): Map<number, [number, number]> {
  const out = new Map<number, [number, number]>();
  for (const c of cmds) {
    if (c.kind === 'group') for (const [k, v] of placed(c.children, baker, c.transform ? mat3.multiply(m, c.transform) : m)) out.set(k, v);
    else if (c.kind === 'path' && c.path.kind === 'rect') {
      const { x, y } = c.path;
      out.set(x, [m[0]! * x + m[3]! * y + m[6]!, m[1]! * x + m[4]! * y + m[7]!]);
    } else if (c.kind === 'tile') {
      // A texel of the tile lands at its share of the quad.
      const s = c.source!, k = c.width / s.width;
      const q = mat3.multiply(m, new Float32Array([k, 0, 0, 0, k, 0, c.x - s.x * k, c.y - s.y * k, 1]) as never);
      for (const [key, v] of placed(baker.drawn.get(c.tile) ?? [], baker, q)) out.set(key, v);
    }
  }
  return out;
}

/** Where the origin of each clip lands on screen. */
function clipsIn(cmds: readonly DrawCommand[], m = mat3.identity()): [number, number][] {
  return cmds.flatMap((c) => {
    if (c.kind !== 'group') return [];
    const at = c.transform ? mat3.multiply(m, c.transform) : m;
    return [...(c.clip ? [[at[6]!, at[7]!] as [number, number]] : []), ...clipsIn(c.children, at)];
  });
}

describe('a tiled parallax layer', () => {
  it('lands each node where the live layer does, under any camera', () => {
    const scene = sceneOf();
    const v = tiledView(scene, TILES);
    for (const camera of [undefined, { x: 5, y: -5, scale: { x: 1.5, y: 1.5 } }, null]) {
      const tiled = v.settle(VIEW, camera);
      expect(v.host.stats().liveDraws).toBe(0);
      expect(quadsIn(tiled)).toBeGreaterThan(0);
      const live = sceneViewFrame({
        scene, view: VIEW, ...SIZE, drawOne: drawOne as never, paintBounds: paintBounds as never, ...(camera === undefined ? {} : { camera }),
      });
      const want = placed(live, v.baker), got = placed(tiled, v.baker);
      for (const x of [50, 60]) for (const i of [0, 1]) expect(got.get(x)![i]).toBeCloseTo(want.get(x)![i]!, 2);
    }
  });

  it('slides its tiles under a pan, baking nothing it holds', () => {
    const v = tiledView(sceneOf(), TILES);
    v.settle(VIEW);
    const moved = { ...VIEW, x: VIEW.x + 4 };
    const out = v.frame(moved);
    expect(v.host.stats().baked).toBe(0);
    expect(JSON.stringify(out)).toContain(JSON.stringify(viewToMat3(deriveParallaxView(moved, FAR))));
  });

  it('shows an edit, and a node a gesture would add, live in the plane', () => {
    const scene = sceneOf();
    const v = tiledView(scene, TILES);
    v.settle(VIEW);
    scene.setPose(id('f'), at(54, 40));
    const out = v.frame(VIEW);
    expect(xsIn(out)).toContain(54);
    const live = sceneViewFrame({ scene, view: VIEW, ...SIZE, drawOne: drawOne as never });
    expect(placed(out, v.baker).get(54)![0]).toBeCloseTo(placed(live, v.baker).get(54)![0], 3);
    v.settle(VIEW);
    scene.overrides.hold().show([], [{ id: 'new', kind: 'mark', layer: 'far', pose: at(58, 40), data: null }]);
    expect(xsIn(v.frame(VIEW))).toContain(58);
  });

  it('draws live while a container on another plane clips one of its nodes, and from tiles once none does', () => {
    const scene = sceneOf();
    const box = scene.add({ kind: 'group', layer: 'far', pose: { x: 0, y: 0, width: 200, height: 200 }, data: null, clipFromPose: () => ({ kind: 'rect', x: 0, y: 0, width: 200, height: 200 }) });
    scene.add({ id: id('c'), kind: 'mark', layer: 'near', parent: box, pose: at(70, 40), data: null });
    const v = tiledView(scene, { near: TILES.far });
    expect(quadsIn(v.settle(VIEW))).toBe(0);
    expect(v.baker.drawn.size).toBe(0);
    scene.remove(id('c'));
    expect(quadsIn(v.settle(VIEW))).toBeGreaterThan(0);
  });

  it('draws live while a gesture would add a node under a clip on another plane, placing the clip as the live layer does', () => {
    const scene = sceneOf();
    scene.add({
      id: id('box'), kind: 'group', layer: 'far', pose: { x: 0, y: 0, width: 200, height: 200 }, data: null,
      clipFromPose: () => ({ kind: 'rect', x: 0, y: 0, width: 200, height: 200 }),
    });
    const v = tiledView(scene, { near: TILES.far });
    expect(quadsIn(v.settle(VIEW))).toBeGreaterThan(0);
    const hold = scene.overrides.hold();
    hold.show([], [{ id: 'new', kind: 'mark', layer: 'near', parent: 'box', pose: at(70, 40), data: null }]);
    const live = sceneViewFrame({ scene, view: VIEW, ...SIZE, drawOne: drawOne as never, paintBounds: paintBounds as never });
    const during = v.frame(VIEW);
    expect(quadsIn(during)).toBe(0);
    expect(clipsIn(during)).toHaveLength(1);
    expect(clipsIn(during)).toEqual(clipsIn(live));
    hold.show([], []);
    expect(quadsIn(v.settle(VIEW))).toBeGreaterThan(0);
  });

  it('keeps its tiles in the world again once the layer is no plane', () => {
    const scene = sceneOf();
    const v = tiledView(scene, TILES);
    v.settle(VIEW);
    scene.setLayerParallax('far', undefined as never);
    const out = v.settle(VIEW);
    expect(quadsIn(out)).toBeGreaterThan(0);
    expect(placed(out, v.baker).get(50)![0]).toBeCloseTo((50 - VIEW.x) * VIEW.scale.x, 2);
  });
});

it.each([false, true])('draws cross-plane clips live with a custom plane (bare: %s)', (bare) => {
  const scene = sceneOf();
  const box = scene.add({
    kind: 'group', layer: 'far', pose: at(30, 30), data: null,
    clipFromPose: () => ({ kind: 'rect', ...at(30, 30), width: 100, height: 100 }),
  });
  scene.add({ id: id('kid'), kind: 'mark', layer: 'near', parent: box, pose: at(70, 40), data: null });
  const tiles = { near: { ...TILES.far, plane: (view: View) => view } };
  for (const view of [VIEW, { ...VIEW, x: 45, scale: { x: 4, y: 4 } }]) {
    if (bare) {
      const layer = buildSceneLayers({ drawOne, tiles }, sceneToAdapter(scene), undefined, () => null)
        .find(({ key }) => key === 'scene:near')!.layer;
      expect(layer.tiles?.plane?.(view)).toBeNull();
    } else {
      const tiled = tiledView(scene, tiles);
      const cmds = tiled.settle(view);
      const live = sceneViewFrame({ scene, view, ...SIZE, drawOne: drawOne as never, paintBounds: paintBounds as never });
      expect(quadsIn(cmds)).toBe(0);
      expect(clipsIn(cmds)).toEqual(clipsIn(live));
    }
  }
});

it('draws a tiled child live when its container picks a rung at a different zoom', () => {
  const scene = sceneOf();
  scene.setLayerParallax('far', { pan: 1, zoom: 0 });
  const box = scene.add({
    kind: 'group', layer: 'far', pose: at(30, 30), data: null,
    lod: [{ as: 'box', fromPx: 0 }, { as: 'full', fromPx: 30 }],
  });
  scene.add({ id: id('kid'), kind: 'mark', layer: 'near', parent: box, pose: at(70, 40), data: null });
  const tiled = tiledView(scene, { near: TILES.far });
  for (const view of [VIEW, { ...VIEW, x: 45, scale: { x: 4, y: 4 } }]) {
    const cmds = tiled.settle(view);
    const live = sceneViewFrame({ scene, view, ...SIZE, drawOne: drawOne as never, paintBounds: paintBounds as never });
    expect(quadsIn(cmds)).toBe(0);
    expect(xsIn(cmds)).toEqual(xsIn(live));
  }
});
