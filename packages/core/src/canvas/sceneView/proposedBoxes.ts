/**
 * Where the nodes a gesture would add paint in a tiled scene layer. A tile outlives the gesture, so no
 * bake holds them; the layer is drawn live over these boxes while they are proposed (`TileOptions.over`).
 */
import { commandsBox, viewToMat3, type DrawCommand } from '@weasel-js/renderer';
import type { TileBox } from '@weasel-js/tiles';
import type { LayerDims } from 'core/layers/dims';
import type { View } from 'core/viewport/view';
import type { WiredSceneSlot } from '../sceneSlot/buildSceneLayer';
import { buildSceneTree } from '../sceneSlot/buildSceneTree';
import { slotTreeGeometry, type SceneSlotWalk } from '../sceneSlot/sceneSlotWalk';
import { rungsNodeCanShow } from '../lod/lodWalk';

/** Screen pixels a box is widened by, for the edge an antialiased paint spreads into. */
const EDGE_PX = 1;

/**
 * The world boxes the proposed nodes on scene layer `forLayer` paint in under `view`, under every copy
 * and clip above them, or `'all'` when nothing bounds one. Nodes `hidden` holds, which this view shows
 * some other way, are left out.
 */
export function proposedBoxes<TNode extends { id: string }, TPose>(
  cfg: WiredSceneSlot<TNode, TPose>, walk: SceneSlotWalk<TNode, TPose>, forLayer: string,
  hidden: ReadonlySet<string> | null, view: View, dims: LayerDims,
): 'all' | readonly TileBox[] {
  const proposed = cfg.proposed?.() ?? null;
  if (proposed === null || walk.adapter === undefined) return [];
  let unbounded = false;
  const drawOne = (obj: TNode, pose: TPose, v: View): DrawCommand[] => {
    if (!proposed.has(obj.id) || hidden?.has(obj.id) || cfg.alphaFor?.(obj.id) === 0) return [];
    const rungs = rungsNodeCanShow(obj, cfg.shapes);
    if (rungs === null) return walk.paint(obj, pose, v, { dpr: dims.dpr });
    if ((obj as { copiesFromPose?: unknown }).copiesFromPose !== undefined) {
      // A stand-in can be copied even though the container's own paint at full detail is not.
      unbounded = true;
      return [];
    }
    return rungs.flatMap((rung) => rung === 'none' ? [] : walk.paint(obj, pose, v, { dpr: dims.dpr, rung }));
  };
  const [group] = buildSceneTree(
    proposed.over(walk.adapter) as unknown as Parameters<typeof buildSceneTree>[0],
    drawOne as unknown as Parameters<typeof buildSceneTree>[1],
    view,
    {
      ...slotTreeGeometry(cfg, walk), forLayer, camera: null, prune: proposed.only,
    } as unknown as Parameters<typeof buildSceneTree>[3],
  );
  if (unbounded) return 'all';
  if (group?.kind !== 'group') return [];
  const transform = viewToMat3(view);
  const out: TileBox[] = [];
  for (const node of group.children) {
    if (!paints(node)) continue;
    // Measured on screen, where a screen-sized stroke has its width.
    const b = commandsBox([{ kind: 'group', transform, children: [node] }]);
    if (b === null) return 'all';
    const xs = [b.x - EDGE_PX, b.x + b.width + EDGE_PX].map((x) => x / view.scale.x + view.x);
    const ys = [b.y - EDGE_PX, b.y + b.height + EDGE_PX].map((y) => y / view.scale.y + view.y);
    out.push([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]);
  }
  return out;
}

/** Whether `cmd` holds anything but empty groups. */
function paints(cmd: DrawCommand): boolean {
  return cmd.kind !== 'group' || cmd.children.some(paints);
}
