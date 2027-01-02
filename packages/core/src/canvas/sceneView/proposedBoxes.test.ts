/** The boxes a tiled layer is drawn live over, against where the live draw puts a proposed node. */
import { describe, expect, it } from 'vitest';
import type { ProposedNode } from '@weasel-js/routing';
import { RECT_POSE_COMPOSITION } from 'core/scene/posing/composePose';
import { createScene } from 'core/scene/scene';
import { asNodeId as id, type RectPose } from 'core/scene/types';
import { buildSceneLayers } from '../sceneSlot/buildSceneLayer';
import { sceneToAdapter } from '../sceneAdapter/sceneAdapter';
import { wireSceneSlotToScene } from '../sceneSlot/sceneSlotWiring';
import type { NodePaintCtx, SceneViewDrawOne } from '../shapeTrait/NodeShape';
import { drawOne } from './tiledView.fixture';

const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const DIMS = { width: 400, height: 300, dpr: 1 };

/** The boxes proposing `node`, under a group at (100, 0), opens; `toPose` as the slot has it. */
function boxesOf(
  node: Partial<ProposedNode>, toPose?: (n: { id: string; pose: RectPose }) => RectPose, { storedHidden = false, painter = drawOne }: { storedHidden?: boolean; painter?: SceneViewDrawOne<null, 'main', RectPose> } = {},
) {
  const scene = createScene<null, 'main', RectPose>({
    systemLayers: [{ id: 'main' }], composition: RECT_POSE_COMPOSITION,
    initial: [{
      id: id('g'), kind: 'group', layer: 'main', pose: { x: 100, y: 0, width: 50, height: 50 }, data: null,
      ...(storedHidden ? { hidden: true } : {}),
    }],
  });
  if (storedHidden) scene.overrides.set(id('g'), { hidden: false });
  scene.overrides.hold().show([], [{ id: 'new', kind: 'mark', layer: 'main', parent: 'g', pose: { x: 0, y: 0, width: 40, height: 10 }, data: null, ...node }]);
  const slot = { drawOne: painter, tiles: { main: {} }, ...(toPose ? { toPose } : {}) };
  const [{ layer }] = buildSceneLayers(wireSceneSlotToScene(slot as never, scene) as never, sceneToAdapter(scene) as never, undefined, () => null) as never as
    [{ layer: { tiles: { over(view: unknown, dims: unknown): readonly (readonly number[])[] } } }];
  return layer.tiles.over(VIEW, DIMS).map((b) => b.map(Math.round));
}

describe('proposedBoxes', () => {
  it('covers coarse paint extending outside the full detail shape', () => {
    const painter = (node: unknown, pose: RectPose, _view: typeof VIEW, ctx?: NodePaintCtx) =>
      drawOne(node, ctx?.rung === 'box' ? { ...pose, width: 100 } : pose);
    const lod = [{ as: 'box', fromPx: 0 }, { as: 'full', fromPx: 100 }];
    expect(boxesOf({ lod }, undefined, { painter })).toEqual([[99, -1, 201, 11]]);
  });

  it('covers a proposed group painted without a rung', () => {
    const painter: SceneViewDrawOne<null, 'main', RectPose> = (node, pose, _view, ctx) =>
      ctx?.rung === undefined ? drawOne(node, pose) : [];
    expect(boxesOf({ kind: 'group' }, undefined, { painter })).toEqual([[99, -1, 141, 11]]);
  });

  it('creates no tile boxes for a proposed path without paint', () => {
    const painter: SceneViewDrawOne<null, 'main', RectPose> = (_node, pose) =>
      [{ kind: 'path', path: { kind: 'rect', ...pose } }];
    expect(boxesOf({}, undefined, { painter })).toEqual([]);
  });

  it('covers a node where its turn paints it', () => {
    expect(boxesOf({ pose: { x: 0, y: 0, width: 40, height: 10, rotation: Math.PI / 2 } })).toEqual([[114, -16, 126, 26]]);
  });

  it('covers a node under a container where the slot\'s toPose moves the container', () => {
    expect(boxesOf({}, (n) => (n.id === 'g' ? { ...n.pose, x: 200 } : n.pose))).toEqual([[199, -1, 241, 11]]);
  });

  it('covers a node under a stored-hidden group an override shows', () => {
    expect(boxesOf({}, undefined, { storedHidden: true })).toEqual([[99, -1, 141, 11]]);
  });
});
