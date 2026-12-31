import { describe, expect, it, vi } from 'vitest';
import {
  createScene, defaultDrawOne, nodeShapeEntries, RIGID_POSE_COMPOSITION, sceneToAdapter, type RectPose,
} from '@weasel-js/core';
import type { DrawCommand } from '@weasel-js/renderer';
import { boundsOfPath, type Path, type View } from '@weasel-js/geom';
import { buildSceneLayer } from 'canvas/sceneSlot/buildSceneLayer';
import { mergeLayersWithDefaults } from 'canvas/SceneCanvas/SceneCanvas';
import { WORLD } from '../platformer/worldLevel';
import { freshGame, POLE } from '../platformer/world';
import { cameraView } from '../platformer/camera';
import { TILE } from '../platformer/level';
import {
  boneNodes, coinId, entityNodes, FLAG_ID, flagpoleNodes, syncScene, tileNodes,
  type WorldData, type WorldLayer,
} from '../platformer/sceneWorld';

/** The demo's canvas size and scene, and its scene slot as `<SceneCanvas>`
 *  merges it. */
const DIMS = { width: 720, height: 405, dpr: 1 };

function demoWorld() {
  const game = freshGame();
  const scene = createScene<WorldData, WorldLayer, RectPose>({
    systemLayers: [{ id: 'tiles' }, { id: 'entities' }, { id: 'player' }],
    composition: RIGID_POSE_COMPOSITION,
  });
  for (const spec of [
    ...tileNodes(WORLD), ...entityNodes(game.coins, game.enemies), ...flagpoleNodes(POLE), ...boneNodes(),
  ]) scene.add(spec);
  syncScene(scene, game, POLE, {});
  return { game, scene };
}

function paintCalls(cull: boolean, view: View): { calls: number; nodes: number } {
  const { scene } = demoWorld();
  const slot = mergeLayersWithDefaults<WorldData, WorldLayer, RectPose>({
    scene: { drawOne: defaultDrawOne as never, cull },
  }).scene;
  const layer = buildSceneLayer(
    slot as never,
    sceneToAdapter(scene) as never,
    () => null, () => null,
  );
  const spies = nodeShapeEntries().map((p) => vi.spyOn(p, 'paint'));
  layer.draw(null, view, DIMS) as DrawCommand[];
  const calls = spies.reduce((n, s) => n + s.mock.calls.length, 0);
  for (const s of spies) s.mockRestore();
  return { calls, nodes: [...scene.renderOrder()].length };
}

describe('the side-scroller with view culling', () => {
  it('skips the painter for every node the camera cannot see', () => {
    const view = cameraView(demoWorld().game.camera, DIMS);
    const off = paintCalls(false, view);
    const on = paintCalls(true, view);
    expect(off.calls).toBe(off.nodes);
    expect(on.calls).toBeLessThan(off.calls / 2);
  });

  it('culls against wherever the camera is', () => {
    const at = { x: WORLD.cols * TILE * 0.6, y: WORLD.rows * TILE * 0.5 };
    const view = cameraView({ ...demoWorld().game.camera, ...at }, DIMS);
    const off = paintCalls(false, view);
    const on = paintCalls(true, view);
    expect(on.calls).toBeGreaterThan(0);
    expect(on.calls).toBeLessThan(off.calls);
  });
});

describe('the spike and the flag', () => {
  it('are drawn across the whole of their pose boxes', () => {
    const nodes = [...tileNodes(WORLD), ...flagpoleNodes(POLE)].filter((n) => 'path' in n.data);
    expect(nodes.map((n) => n.id)).toEqual(expect.arrayContaining(['tile:20:14', 'flag']));
    for (const node of nodes) {
      const painter = nodeShapeEntries().find((p) => p.matches(node as never))!;
      const drawn = boundsOfPath(painter.silhouette!(node as never, node.pose) as Path);
      for (const k of ['x', 'y', 'width', 'height'] as const) expect(drawn[k], `${node.id} ${k}`).toBeCloseTo(node.pose[k], 3);
    }
  });
});

describe('syncScene', () => {
  it('keeps the flag on the pole the scene was built with', () => {
    const pole = { ...POLE, x: POLE.x - 10 * TILE };
    const scene = createScene<WorldData, WorldLayer, RectPose>({
      systemLayers: [{ id: 'tiles' }, { id: 'entities' }, { id: 'player' }],
    });
    for (const spec of flagpoleNodes(pole)) scene.add(spec);
    const built = scene.get(FLAG_ID)!.pose;
    const game = freshGame();
    syncScene(scene, game, pole, {});
    expect(scene.get(FLAG_ID)!.pose).toEqual(built);
    game.slide = { y: pole.baseY - 60, done: false };
    syncScene(scene, game, pole, {});
    expect(scene.get(FLAG_ID)!.pose).toEqual({ ...built, y: pole.baseY - 60 });
  });

  it('keeps the coins spinning after the run is decided', () => {
    const { game, scene } = demoWorld();
    const width = () => scene.get(coinId(0))?.pose.width;
    game.outcome = 'won';
    game.clock = 0.3;
    syncScene(scene, game, POLE, {});
    const before = width();
    game.clock = 0.6;
    syncScene(scene, game, POLE, {});
    expect(width()).not.toBeCloseTo(before ?? 0, 3);
  });
});
