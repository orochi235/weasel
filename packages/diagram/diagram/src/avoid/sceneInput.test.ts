import { describe, expect, it } from 'vitest';
import {
  commitOps, createScene, scenePoseFrame, type PoseComposition, type RectPose, type Scene,
} from '@weasel-js/core';
import type { ActionDeps, NodeId } from '@weasel-js/routing';
import { CONTAINER_STENCILS, containerBuild } from '../containers/containerStencils';
import { EDGE_DERIVE_PATH, withDiagramRegistry } from '../edge';
import { edgeLabelSpec, endLabelIdOf } from '../edgeLabel';
import type { DiagramEdge } from '../edgeTrait';
import { createAvoidRouter } from './router';
import { stored } from './scenes.fixture';
import { avoidSceneInput } from './sceneInput';

type AvoidScene = Scene<unknown, 'main', RectPose>;

const box = (id: string, x: number, y: number, width = 100, height = 60) =>
  ({ id: id as never, kind: 'mark' as const, layer: 'main' as const, pose: { x, y, width, height }, data: { diagram: {} } });

const connector = (id: string, from: string, to: string, extra: Partial<DiagramEdge> = {}) => ({
  id: id as never, kind: 'mark' as const, layer: 'main' as const, pose: { x: 0, y: 0, width: 0, height: 0 },
  data: { diagram: { from: {}, to: {}, router: 'avoid', ...extra } },
  dependsOn: [from as never, to as never],
  derivePath: EDGE_DERIVE_PATH,
});

const sceneOf = (initial: unknown[]): AvoidScene =>
  createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }], registry: withDiagramRegistry(), initial: initial as never });

describe('avoidSceneInput', () => {
  it('reads every label of a connector, its end labels with its middle one', () => {
    const scene = sceneOf([
      box('a', 0, 0), box('b', 400, 0), connector('ab', 'a', 'b'),
      edgeLabelSpec('ab', 'note', { layer: 'main' }),
      edgeLabelSpec('ab', '1..*', { layer: 'main', id: endLabelIdOf('ab', 'from'), label: { at: 'start', offset: 4 } }),
    ]);
    const [edge] = avoidSceneInput(scene).edges;
    expect(edge!.labels?.map((l) => l.id)).toEqual(['ab/label', endLabelIdOf('ab', 'from')]);
  });

  it('makes the label of a connector on another router an obstacle', () => {
    const scene = sceneOf([
      box('a', 0, 0), box('b', 400, 0), box('c', 0, 200), box('d', 400, 200),
      connector('ab', 'a', 'b'), connector('cd', 'c', 'd', { router: 'straight' }),
      edgeLabelSpec('cd', 'note', { layer: 'main' }),
    ]);
    expect(avoidSceneInput(scene).obstacles.find((o) => o.id === 'cd/label')).toMatchObject({ kind: 'label', edge: 'cd' });
  });

  /** A scene holding a container at (300, 200), shape `in` inside it at world (340, 260), and `out` at (0, 0). */
  function nested() {
    const scene = sceneOf([box('out', 0, 0)]);
    const built = containerBuild(CONTAINER_STENCILS.find((s) => s.id === 'container')!, { x: 300, y: 200, width: 240, height: 160 }, {
      layer: 'main', newId: () => 'box', composition: scene.composition as PoseComposition<RectPose>,
    });
    commitOps({ scene } as unknown as ActionDeps, built.ops, 'Insert');
    const local = scenePoseFrame(scene as never).localUnder('box' as NodeId, { x: 340, y: 260, width: 100, height: 60 }) as RectPose;
    scene.add({ ...box('in', local.x, local.y), parent: 'box' as NodeId } as never);
    return scene;
  }
  const boxOf = (scene: AvoidScene, id: string, frame: Map<string, RectPose>) =>
    avoidSceneInput(scene, {}, frame).obstacles.find((o) => o.id === id)!.box;

  it('reads a drag frame’s pose for a nested shape in its parent’s frame, as stored', () => {
    const scene = nested();
    const stored = scene.get('in' as never)!.pose as RectPose;
    const box = boxOf(scene, 'in', new Map([['in', { ...stored, y: stored.y + 50 }]]));
    expect(box).toMatchObject({ x: 340, y: 310 });
  });

  it('keeps a container header distinct from a node with a header-like id', () => {
    const scene = nested();
    scene.add(box('box/header', 700, 800) as never);
    scene.add(connector('inside-to-node', 'in', 'box/header') as never);
    const container = scene.get('box' as never)!.pose as RectPose;
    const node = scene.get('box/header' as never)!.pose as RectPose;
    const input = avoidSceneInput(scene);
    const router = createAvoidRouter();
    const committed = stored(input, router.update(input));
    expect(router.update(committed).size).toBe(0);
    const movedContainer = avoidSceneInput(scene, {}, new Map([['box', { ...container, x: container.x + 100 }]]));
    expect(movedContainer.obstacles).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'box', part: 'header', box: expect.objectContaining({ x: 400 }) }),
      expect.objectContaining({ id: 'box/header', box: expect.objectContaining({ x: 700 }) }),
    ]));
    const movedNode = avoidSceneInput(scene, {}, new Map([['box/header', { ...node, x: node.x + 100 }]]));
    for (const frame of [movedContainer, movedNode]) {
      router.beginPreview();
      expect(router.update(frame, { preview: true }).get('inside-to-node')).toBeInstanceOf(Array);
    }
    expect(router.update(committed).size).toBe(0);
  });

  it('moves what a dragged container holds with it', () => {
    const scene = nested();
    const stored = scene.get('box' as never)!.pose as RectPose;
    const box = boxOf(scene, 'in', new Map([['box', { ...stored, x: stored.x + 100 }]]));
    expect(box).toMatchObject({ x: 440, y: 260 });
  });

  it('reroutes a connector holding no route when a drag puts a shape on the jog it is drawn with', () => {
    const scene = sceneOf([
      box('a', 0, 0), box('b', 200, 0), box('c', 0, 1000, 20, 8),
      connector('ab', 'a', 'b', { from: { port: 'w' }, to: { port: 'w' } }),
    ]);
    const router = createAvoidRouter();
    router.seed(avoidSceneInput(scene));
    // Above both boxes, where the jog out of `a`'s far side runs, and clear of the straight line between the ports.
    const frame = avoidSceneInput(scene, {}, new Map([['c', { x: 140, y: -20, width: 20, height: 8 }]]));
    expect(router.update(frame, { preview: true }).has('ab')).toBe(true);
  });
});
