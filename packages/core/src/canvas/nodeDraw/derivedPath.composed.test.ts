import { describe, it, expect } from 'vitest';
import { buildSceneLayer } from '../sceneSlot/buildSceneLayer';
import { sceneToAdapter } from '../sceneAdapter/sceneAdapter';
import { wireSceneSlotToScene } from '../sceneSlot/sceneSlotWiring';
import { defaultDrawOne } from './defaultDrawOne';
import { ownClipOf } from './ownClip';
import { buildSceneViewCommands } from '../sceneView/sceneViewRender';
import { scenePickSource } from '../picking/pickWalk';
import { drawnBoundsScene, sceneDepLookup } from './derivedPath';
import { drawnBoundsOf } from '../bounds/drawnBounds';
import { worldPoseOf } from '../../interactions/actions/transforms/poseFrame';
import { nodeShapesOf } from '../shapeTrait/nodeShapeRegistry';
import { createScene } from 'core/scene/scene';
import type { DerivedDep, Node, RectPose } from 'core/scene/types';
import { IDENTITY_POSE_COMPOSITION, RECT_POSE_COMPOSITION, RIGID_POSE_COMPOSITION, type PoseComposition } from 'core/scene/posing/composePose';
import { type Path, linePath } from '@weasel-js/geom';
import type { View } from 'core/viewport/view';
import type { DrawCommand } from '@weasel-js/renderer';

const VIEW: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const rect = (x: number, y: number): RectPose => ({ x, y, width: 10, height: 10 });

/** A container at (100, 100) holding `a` and `b` at local x = 0 and 100, and
 *  a root edge deriving a line between them. Under a composing strategy the
 *  two are painted at (100, 100) and (200, 100). */
function makeFramedEdgeScene(composition: PoseComposition<RectPose> = RECT_POSE_COMPOSITION) {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }], composition });
  const box = scene.add({ kind: 'group', layer: 'main', pose: rect(100, 100), data: {} });
  const a = scene.add({ kind: 'mark', layer: 'main', pose: rect(0, 0), data: {}, parent: box });
  const b = scene.add({ kind: 'mark', layer: 'main', pose: rect(100, 0), data: {}, parent: box });
  const edge = scene.add({
    kind: 'mark', layer: 'main', pose: rect(0, 0), data: {},
    dependsOn: [a, b],
    derivePath: (_node: Node<unknown, string, RectPose>, deps: readonly (DerivedDep<RectPose> | undefined)[]) => {
      const from = deps[0]?.pose;
      const to = deps[1]?.pose;
      return from && to ? linePath({ x: from.x, y: from.y }, { x: to.x, y: to.y }) : null;
    },
  });
  return { scene, box, a, b, edge };
}

const WORLD_LINE = linePath({ x: 100, y: 100 }, { x: 200, y: 100 });

function paths(cmds: readonly DrawCommand[]): Path[] {
  const out: Path[] = [];
  for (const cmd of cmds) {
    if (cmd.kind === 'path') out.push((cmd as { path: Path }).path);
    else if (cmd.kind === 'group') out.push(...paths(cmd.children));
  }
  return out;
}

describe('a derived path under a composing pose strategy', () => {
  it('headless: is drawn between the composed poses of its dependencies', () => {
    const { scene } = makeFramedEdgeScene();
    const cmds = buildSceneViewCommands(scene, VIEW, defaultDrawOne);
    expect(paths(cmds)).toContainEqual(WORLD_LINE);
  });

  it('live: the scene-wired slot draws and clips from the composed poses', () => {
    const { scene, edge } = makeFramedEdgeScene();
    const slot = wireSceneSlotToScene({ drawOne: defaultDrawOne }, scene);
    const node = scene.get(edge)!;
    expect(paths(slot.drawOne(node, node.pose, VIEW))).toEqual([WORLD_LINE]);
    expect(slot.derivedPathOf!(node, node.pose)).toEqual(WORLD_LINE);
  });

  it('is drawn where it is picked', () => {
    const { scene, edge } = makeFramedEdgeScene();
    const node = scene.get(edge)!;
    const picked = scenePickSource(scene).derivedPathOf!(node as never);
    const slot = wireSceneSlotToScene({ drawOne: defaultDrawOne }, scene);
    expect(slot.derivedPathOf!(node, node.pose)).toEqual(picked);
    expect(picked).toEqual(WORLD_LINE);
  });

  it('follows the container when it moves', () => {
    const { scene, box, edge } = makeFramedEdgeScene();
    const slot = wireSceneSlotToScene({ drawOne: defaultDrawOne }, scene);
    const node = scene.get(edge)!;
    expect(slot.derivedPathOf!(node, node.pose)).toEqual(WORLD_LINE);
    scene.setPose(box, rect(0, 50));
    expect(slot.derivedPathOf!(scene.get(edge)!, node.pose))
      .toEqual(linePath({ x: 0, y: 50 }, { x: 100, y: 50 }));
  });

  it('leaves an absolute-pose scene reading stored poses', () => {
    const { scene, edge } = makeFramedEdgeScene(IDENTITY_POSE_COMPOSITION as PoseComposition<RectPose>);
    const slot = wireSceneSlotToScene({ drawOne: defaultDrawOne }, scene);
    const node = scene.get(edge)!;
    expect(slot.derivedPathOf!(node, node.pose)).toEqual(linePath({ x: 0, y: 0 }, { x: 100, y: 0 }));
  });
});

describe('a dependency read under a composing pose strategy', () => {
  it('carries its scene, so its outline is asked of the scene\'s own painters', () => {
    const { scene, a } = makeFramedEdgeScene();
    const dep = sceneDepLookup(scene)(a);
    expect(dep?.scene).toBeDefined();
    expect(nodeShapesOf(dep!.scene!)).toBe(nodeShapesOf(scene));
  });
});

describe('a pose override path on a node nested in a translated container', () => {
  const sceneWithOverride = (composition = RECT_POSE_COMPOSITION) => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }], composition });
    const box = scene.add({ kind: 'group', layer: 'main', pose: rect(100, 100), data: {} });
    const leaf = scene.add({ kind: 'mark', layer: 'main', pose: rect(0, 0), data: {}, parent: box });
    scene.overrides.set(leaf, { path: linePath({ x: 0, y: 0 }, { x: 10, y: 10 }) });
    return { scene, leaf };
  };
  const WORLD_DRAG = linePath({ x: 100, y: 100 }, { x: 110, y: 110 });

  it('headless: reaches the painter in the box of the painted pose', () => {
    const { scene, leaf } = sceneWithOverride();
    const seen: Array<Path | null | undefined> = [];
    buildSceneViewCommands(scene, VIEW, (node, pose, view, ctx) => {
      if (node.id === leaf) seen.push(ctx?.derivedPath);
      return defaultDrawOne(node, pose, view, ctx);
    });
    expect(seen).toEqual([WORLD_DRAG]);
  });

  it('is picked where it is painted', () => {
    const { scene, leaf } = sceneWithOverride();
    const src = scenePickSource(scene as never);
    expect(src.derivedPathOf?.(scene.get(leaf) as never, src.poseOf(scene.get(leaf) as never))).toEqual(WORLD_DRAG);
  });

  it('reaches a wired slot\'s path lookup in the box of the painted pose', () => {
    const { scene, leaf } = sceneWithOverride();
    const wired = wireSceneSlotToScene({ drawOne: defaultDrawOne }, scene);
    expect(wired.derivedPathOf?.(scene.get(leaf)!, worldPoseOf(scene, leaf)!)).toEqual(WORLD_DRAG);
  });

  it('is boxed where it is painted', () => {
    const { scene, leaf } = sceneWithOverride();
    const world = worldPoseOf(scene, leaf)!;
    expect(drawnBoundsOf(drawnBoundsScene(scene), leaf, world, { includeStroke: false })).toEqual({ x: 100, y: 100, width: 10, height: 10 });
  });

  it('is boxed with every turn it is painted with, its container\'s included', () => {
    const { scene, leaf } = sceneWithOverride(RIGID_POSE_COMPOSITION);
    scene.setPose(scene.get(leaf)!.parent!, { ...rect(100, 100), rotation: Math.PI / 2 });
    const box = drawnBoundsOf(drawnBoundsScene(scene), leaf, worldPoseOf(scene, leaf)!, { includeStroke: false });
    expect(box.rotation).toBeCloseTo(Math.PI / 2);
  });
});

it('carries an absolute pose override path into the painted box', () => {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }], composition: IDENTITY_POSE_COMPOSITION as PoseComposition<RectPose> });
  const leaf = scene.add({ kind: 'mark', layer: 'main', pose: rect(0.5, 0), data: {} });
  scene.overrides.set(leaf, { path: linePath({ x: 0.5, y: 0 }, { x: 10.5, y: 10 }) });
  const slot = wireSceneSlotToScene({ drawOne: (_node, _pose, _view, ctx) => {
    expect(ctx?.derivedPath).toEqual(linePath({ x: 1, y: 0 }, { x: 11, y: 10 }));
    return [];
  } }, scene);
  slot.drawOne(scene.get(leaf)!, rect(1, 0), VIEW);
});

it('keeps a computed path turned when its parent cancels the pose rotation', () => {
  const { scene, box, edge } = makeFramedEdgeScene(RIGID_POSE_COMPOSITION);
  scene.setPose(box, { ...rect(100, 100), rotation: -Math.PI / 2 });
  const child = scene.add({
    kind: 'mark', layer: 'main', parent: box, pose: { ...rect(0, 0), rotation: Math.PI / 2 },
    data: {}, dependsOn: [edge], derivePath: () => WORLD_LINE,
  });
  const node = scene.get(child)!;
  const painted = worldPoseOf(scene, child)!;
  const slot = wireSceneSlotToScene({ drawOne: defaultDrawOne }, scene);
  expect(paths(slot.drawOne(node, painted, VIEW))).not.toEqual([WORLD_LINE]);
  expect(scenePickSource(scene).poseOf(node).rotation).toBeCloseTo(Math.PI / 2);
  expect(drawnBoundsOf(drawnBoundsScene(scene), child, painted).rotation).toBeCloseTo(Math.PI / 2);
});

function clips(cmds: readonly DrawCommand[]): Path[] {
  return cmds.flatMap((cmd) => cmd.kind !== 'group' ? [] : [...(cmd.clip ? [cmd.clip] : []), ...clips(cmd.children)]);
}

it('clips to the container shape shown by a data override', () => {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const clipper = scene.add({ kind: 'mark', layer: 'main', pose: rect(0, 0), data: { shape: 'rect' }, clip: 'outline' });
  scene.add({ kind: 'mark', layer: 'main', parent: clipper, pose: rect(0, 0), data: {} });
  scene.overrides.set(clipper, { data: () => ({ shape: 'ellipse' }) });
  const node = scene.get(clipper)!;
  expect(clips(buildSceneViewCommands(scene, VIEW, defaultDrawOne))).toEqual([
    ownClipOf({ ...node, data: { shape: 'ellipse' } } as typeof node, node.pose),
  ]);
});

it('clips a bare adapter’s derived outline in the same frame as its paint', () => {
  const scene = createScene<object, 'main', RectPose>({
    systemLayers: [{ id: 'main' }], composition: RIGID_POSE_COMPOSITION,
  });
  const parent = scene.add({ kind: 'group', layer: 'main', pose: { ...rect(0, 0), rotation: Math.PI / 2 }, data: {} });
  const dep = scene.add({ kind: 'mark', layer: 'main', pose: rect(2, 3), data: {} });
  const outline: Path = { kind: 'rect', x: 2, y: 3, width: 4, height: 8 };
  const clipper = scene.add({
    kind: 'mark', layer: 'main', parent, pose: rect(0, 0), data: {}, clip: 'outline',
    dependsOn: [dep], derivePath: () => outline,
  });
  scene.add({ kind: 'mark', layer: 'main', parent: clipper, pose: rect(0, 0), data: {} });
  const layer = buildSceneLayer({ drawOne: defaultDrawOne }, sceneToAdapter(scene), undefined, () => null);
  const bare = clips(layer.draw(undefined, VIEW, { width: 100, height: 100, dpr: 1 }));
  const wired = clips(buildSceneViewCommands(scene, VIEW, defaultDrawOne));
  expect(wired).toHaveLength(1);
  expect(bare).toEqual(wired);
});
