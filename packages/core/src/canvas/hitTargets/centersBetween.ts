import { boundsOfPaths, invert, meanScale, multiply, scale as scaleMat, transformPath, type Affine, type Path } from '@weasel-js/geom';
import { pathIntersect } from '@weasel-js/geom/booleans';
import { pickWalk, type AdapterPickGates, type PickCandidate, type PickQuery, type PickSource } from 'canvas/picking/pickWalk';
import { adapterPickSource, type PickAdapter } from 'canvas/picking/adapterPickSource';
import { framedBounds, poseDescriptorForNode, visualBoundsViaDescriptor, type PoseDescriptor } from 'core/geometry/poseDescriptor';
import { isPolygonPathPose } from 'core/geometry/autoPoseDescriptor';
import { poseOutline, regionBoundsOf } from 'core/geometry/regionHit';
import { rectFromPlane, type PlaneMap } from 'core/viewport/parallax';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import { derivedWorldBounds } from '../shapeTrait/NodeShape';
import { shapeRegion } from '../deps/hitTestArea';

/**
 * A range for the select tool over a bare adapter: every node a pick can reach, and its ancestors' clips leave
 * showing, whose center lies in the box `from` and `to` span, as each is drawn in world (turned and framed), in paint
 * order. Empty when either end is not reachable.
 */
export function centersBetween<TPose>(
  adapter: PickAdapter<TPose>,
  descriptor: PoseDescriptor<TPose>,
  gates: AdapterPickGates & { scale?: number; toScreen?: Affine } = {},
): (from: string, to: string) => string[] {
  return centersAmong(() => adapterPickSource(adapter, gates), descriptor, gates.scale, undefined, gates.toScreen);
}

/** {@link centersBetween} over any pick source, so a range passes over what that source's walk
 *  does: a scene's locked and hidden layers among them. A node on a parallax plane is boxed
 *  where it is painted, in the asking camera's world. */
export function centersAmong<TPose>(
  source: () => PickSource<TPose>,
  descriptor: PoseDescriptor<TPose>,
  scale?: number,
  eligible?: (id: string) => boolean,
  toScreen?: Affine,
): (from: string, to: string) => string[] {
  return (from, to) => {
    if (eligible && (!eligible(from) || !eligible(to))) return [];
    const { boxes, ids } = visibleBoxes(source(), descriptor, scale, toScreen);
    const a = boxes.get(from);
    const b = boxes.get(to);
    if (!a || !b) return [];
    const x0 = Math.min(a.x, b.x), y0 = Math.min(a.y, b.y);
    const x1 = Math.max(a.x + a.width, b.x + b.width), y1 = Math.max(a.y + a.height, b.y + b.height);
    return ids.filter((id) => {
      if (eligible && !eligible(id)) return false;
      const r = boxes.get(id)!;
      const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
      return cx >= x0 && cx <= x1 && cy >= y0 && cy <= y1;
    });
  };
}

function visibleBoxes<TPose>(source: PickSource<TPose>, descriptor: PoseDescriptor<TPose>, scale: number | undefined, toScreen: Affine | undefined) {
  const order = source.order();
  const src = { ...source, order: () => order, overOf: undefined };
  const boxes = new Map<string, Bounds>();
  let ids = pickWalk(src, boxQuery(boxes, descriptor, { scale, toScreen }));
  const authored = new Set(ids);
  for (const id of boxes.keys()) if (!authored.has(id)) boxes.delete(id);
  if (src.copies?.() ?? order.some((node) => node.copiesFromPose !== undefined)) {
    ids = pickWalk(src, boxQuery(boxes, descriptor, { scale, authored, toScreen }));
    const visible = new Set(ids);
    for (const id of boxes.keys()) if (!visible.has(id)) boxes.delete(id);
  }
  return { boxes, ids };
}

interface QueryFrame {
  scale?: number;
  toScreen?: Affine;
  plane?: PlaneMap;
  authored?: ReadonlySet<string>;
  fromCopy?: Affine;
}

/** Collect candidate boxes during the walk. Only its returned ids can use those boxes. */
function boxQuery<TPose>(boxes: Map<string, Bounds>, descriptor: PoseDescriptor<TPose>, frame: QueryFrame): PickQuery<TPose> {
  const { scale, plane, authored, fromCopy, toScreen } = frame;
  const boxOf = (node: PickCandidate<TPose>, pose: TPose, derived?: Path | null): Bounds | null => {
    if (derived) return derivedWorldBounds(derived, pose);
    const own = poseDescriptorForNode(descriptor, node);
    return regionBoundsOf(node, pose, own as PoseDescriptor<unknown>) === null ? null : visualBoundsViaDescriptor(pose, own);
  };
  return {
    scale,
    intersectClips: true,
    hits: (node, pose, derived) => {
      if (authored?.has(node.id)) return fromCopy === undefined;
      const box = boxOf(node, pose, derived);
      if (box === null) return false;
      const placed = fromCopy === undefined ? box : boundsOfPaths([transformPath({ kind: 'rect', ...box }, fromCopy)]);
      if (placed === null) return false;
      boxes.set(node.id, plane === undefined ? placed : rectFromPlane(plane, placed));
      return true;
    },
    clipAdmits: (clip, node, pose, derived, shapes, inherited) => {
      const box = boxOf(node, pose, derived);
      if (box === null) return false;
      const desc = poseDescriptorForNode(descriptor, node);
      const ink = shapeRegion(node, pose, derived, inherited, shapes, scale, () =>
        poseOutline(isPolygonPathPose(pose) ? pose : framedBounds(pose, desc), box), toScreen);
      const meets = (path: Path) => boundsOfPaths([pathIntersect(clip, path)]) !== null;
      return ink.meets(meets, () => meets(ink.outline()));
    },
    inPlane: (map) => boxQuery(boxes, descriptor, {
      ...frame, plane: map, scale: scale === undefined ? undefined : scale / meanScale(map.scale),
      toScreen: multiply(toScreen ?? scaleMat(scale ?? 1, scale ?? 1), scaleMat(1 / map.scale.x, 1 / map.scale.y)),
    }),
    ...(authored === undefined ? {} : {
      inCopy: (map: Affine) => {
        const out = invert(map);
        if (out === null) return undefined;
        const copyScale = (scale ?? 1) / Math.sqrt(Math.abs(map[0] * map[3] - map[1] * map[2]));
        return boxQuery(boxes, descriptor, { ...frame, scale: copyScale, toScreen: multiply(toScreen ?? scaleMat(scale ?? 1, scale ?? 1), out), fromCopy: fromCopy ? multiply(fromCopy, out) : out });
      },
    }),
  };
}
