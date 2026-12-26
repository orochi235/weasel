/** What a tree of drafts draws, measured before it is in a scene. */
import {
  contentBoxes, IDENTITY_POSE_COMPOSITION, nodeShapesOf, paintsGroupBox, sceneContentBounds, unionAabb, type NodeShapes, type RectPose, type Scene,
} from '@weasel-js/core';
import type { SvgSceneDraft } from './unpack';

/** The layer of each group that paints no box: a layer that is not shown leaves out the group and not what it holds. */
const FRAMES = 'frames';
const LAYERS = [{ id: 'drawn' }, { id: FRAMES, visible: false }];

/** `drafts` as the scene core's bounds readers take, each pose in world. */
function draftScene(drafts: readonly SvgSceneDraft<unknown>[], shapes: NodeShapes) {
  const children = new Map<string | null, string[]>();
  const nodes = new Map<string, object>();
  for (const d of drafts) {
    const siblings = children.get(d.parentId);
    if (siblings) siblings.push(d.id);
    else children.set(d.parentId, [d.id]);
    nodes.set(d.id, {
      id: d.id, kind: d.kind, parent: d.parentId, pose: d.pose, data: d.data,
      layer: d.kind === 'group' && !paintsGroupBox(d.data, d.pose) ? FRAMES : LAYERS[0].id,
      ...(d.clip ? { clip: d.clip } : {}), ...(d.hidden ? { hidden: true } : {}),
      ...(d.kind === 'mark' && d.boolean ? { consumesChildren: true } : {}),
    });
  }
  const none: readonly string[] = [];
  return {
    nodes, layers: LAYERS, shapes, composition: IDENTITY_POSE_COMPOSITION, overrides: { read: () => undefined, ids: () => none, getGeneration: () => 0 }, roots: children.get(null) ?? none,
    get: (id: string) => nodes.get(id), childrenOf: (id: string) => children.get(id) ?? none,
  } as unknown as Scene<unknown, string, unknown> & { shapes: NodeShapes };
}

/** The union of the roots' own poses, as any container's pose is of its children's. */
export const rootPoseBounds = (drafts: readonly SvgSceneDraft<unknown>[]): RectPose | null =>
  unionAabb(drafts.filter((d) => d.parentId === null).map((d) => d.pose));

/** The world box of what `drafts` draw: strokes counted, and what is hidden or a clip cuts away not. Null where nothing
 *  is drawn. `scene` is the one they are for, whose painters draw them. */
export function drawnDraftBounds(drafts: readonly SvgSceneDraft<unknown>[], scene: object): RectPose | null {
  const view = draftScene(drafts, nodeShapesOf(scene));
  const boxes = contentBoxes(view, (id) => view.get(id)?.pose);
  return sceneContentBounds(view, boxes.boxOf, undefined, { ownBoxOf: boxes.ownBoxOf, childrenBoxOf: boxes.childrenBoxOf });
}
