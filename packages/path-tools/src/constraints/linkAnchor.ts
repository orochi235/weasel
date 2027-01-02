/**
 * The gesture that makes a constraint link: Alt-drag an anchor of the open
 * path onto an anchor of another node, or onto one of its segments, and on
 * release the anchor is tied there by a link node — `coincident` with the
 * anchor, `onPath` on the segment. The drag itself is `editAnchors`'.
 */
import {
  type Action, type ActionDeps, defineAction, type InvocationCtx, isAnchor, type OngoingHandle, type OngoingInvoker,
  resolveParams, type NodeId,
} from '@weasel-js/routing';
import {
  editAnchorSetTracked,
  pathAnchorPoints,
  remapAnchorSelection,
  pathToAnchors,
  segmentAt,
  segmentBetween,
  translateAnchorBy,
  transformPath,
  type View,
  type AnchorPair,
  type AnchorSet,
  type PathConstraint,
  type PolygonPath,
  type Point,
} from '@weasel-js/geom';
import {
  annotationLayerIds, commitOps, finiteThroughout, pathOperationTags, planeMap, planeMatrix, planeToPlane,
  type PlaneMap, type EditAnchorsDep, type SceneNode, type AnyScene,
} from '@weasel-js/core';
import { editAnchorsAction, type LinkableAnchorDrag } from '../pathEdit/editAnchors/editAnchors';
import { pref, PX_UNIT } from '@weasel-js/prefs-schema';
import { isFiniteNumber } from '@weasel-js/registry';
import { constraintLinkNode, constraintLinkOf, linkHolds } from './constraintLinks';
import type {} from '../actionParamSchema';
import * as coreOps from '@weasel-js/core/ops';

/** Params for `linkAnchor`. */
export type LinkAnchorParams = {
  /** The layer link nodes go on. Default: the scene's first annotation layer, else the edited node's. */
  layer?: string;
  /** Screen px within which the released anchor counts as on a target. Default 6. */
  reachPx?: number;
};

const DEFAULT_REACH_PX = 6;
const LABEL = 'Link anchor';

/** Link anchor's params as a form, for the last-operation panel. */
export const LINK_ANCHOR_PARAMS = pref.group(LABEL, {
  reachPx: pref.number('Reach', DEFAULT_REACH_PX, {
    description: 'How near another path\'s anchor or segment the dropped anchor has to land to be tied to it.',
    min: 1, max: 30, step: 1, control: 'slider', unit: PX_UNIT,
  }),
});

const reachOf = (params: Readonly<LinkAnchorParams> | undefined): number =>
  isFiniteNumber(params?.reachPx) && params.reachPx > 0 ? params.reachPx : DEFAULT_REACH_PX;

/** What the released anchor lands on: another node, the constraint tying it there in that node's own numbering, and the point. */
export type LinkTarget = {
  id: string;
  at: Point;
  /** Map from the target path to the edited path's plane at the drop. */
  projection?: PlaneMap;
} & (
  /** `anchors`: the anchor it lands on. */
  | { kind: 'coincident'; anchors: readonly [number] }
  /** `anchors`: the segment's two anchors. */
  | { kind: 'onPath'; anchors: AnchorPair }
);

/** A {@link LinkTarget} short of its node. */
type Landing<T = LinkTarget> = T extends LinkTarget ? Omit<T, 'id'> : never;

/** The flat index of anchor `i` of subpath `sub`. */
const flatIndex = (set: AnchorSet, sub: number, i: number) =>
  set.anchors.slice(0, sub).reduce((n, s) => n + s.length, 0) + i;

/** Where `p` lands on `path`: an anchor within `reachPx` on screen, else a segment within it; null when neither. */
function landingOn(path: PolygonPath, p: Point, reachPx: number, scale: Point): Landing | null {
  const anchors = pathAnchorPoints(path);
  let best = -1;
  let bestD = reachPx;
  anchors.forEach((a, i) => {
    const d = Math.hypot((a.x - p.x) * scale.x, (a.y - p.y) * scale.y);
    if (d <= bestD) { best = i; bestD = d; }
  });
  if (best >= 0) return { kind: 'coincident', anchors: [best], at: { x: anchors[best].x, y: anchors[best].y } };
  const set = pathToAnchors(path) as AnchorSet;
  const hit = segmentAt(set, p.x, p.y, { tolerancePx: reachPx, scale, includeNearEnds: true });
  if (!hit) return null;
  const count = set.anchors[hit.sub].length;
  const a = flatIndex(set, hit.sub, hit.segIdx);
  const b = flatIndex(set, hit.sub, (hit.segIdx + 1) % count);
  const segment = segmentBetween(path, a, b);
  return segment ? { kind: 'onPath', anchors: segment, at: { x: hit.x, y: hit.y } } : null;
}

/**
 * The node other than `editingId` that world point `p` lands on, read
 * through `dep`'s editable paths: the nearest anchor within `reachPx` screen
 * px, else a segment within it. Link nodes, and hidden or locked nodes, are
 * passed over. Null when it lands on nothing.
 */
export function linkTargetAt(
  scene: Pick<AnyScene, 'renderOrderNodes'> & Partial<Pick<AnyScene, 'isLocked' | 'isHidden'>>,
  dep: Pick<EditAnchorsDep, 'editingId' | 'getEditablePath'>,
  p: Point,
  reachPx: number,
  scale: Point = { x: 1, y: 1 },
  projectionOf?: (id: string) => PlaneMap | null,
): LinkTarget | null {
  const nodes = [...scene.renderOrderNodes()].reverse() as SceneNode<unknown, string, unknown>[];
  let coincident: LinkTarget | null = null;
  let onPath: LinkTarget | null = null;
  const distance = (hit: Point) => Math.hypot((hit.x - p.x) * scale.x, (hit.y - p.y) * scale.y);
  for (const node of nodes) {
    if (node.id === dep.editingId || constraintLinkOf(node.data)) continue;
    if (scene.isHidden?.(node.id) || scene.isLocked?.(node.id)) continue;
    const path = dep.getEditablePath(node.id) as PolygonPath | null | undefined;
    if (path?.kind !== 'polygon') continue;
    const projection = projectionOf?.(node.id);
    const editingPath = projection ? transformPath(path, planeMatrix(projection), { autoOrigin: true }) as PolygonPath : path;
    const landed = landingOn(editingPath, p, reachPx, scale);
    if (!landed) continue;
    const hit = { id: node.id, ...landed, ...(projection ? { projection } : {}) };
    if (landed.kind === 'coincident') {
      if (coincident === null || distance(landed.at) < distance(coincident.at)) coincident = hit;
    } else if (onPath === null || distance(landed.at) < distance(onPath.at)) {
      onPath = hit;
    }
  }
  return coincident ?? onPath;
}

/** The link tying anchor `anchor` of a path of `count` anchors to `target`, numbered over the edited path then the target. */
export function linkConstraint(anchor: number, count: number, target: LinkTarget): PathConstraint {
  if (target.kind === 'coincident') return { kind: 'coincident', anchors: [anchor, count + target.anchors[0]] };
  const [a, b] = target.anchors;
  return { kind: 'onPath', anchor, segment: [count + a, count + b] };
}

const pressedAnchor = (ctx: InvocationCtx): number => {
  const m = ctx.drag?.affordance?.kind.match(/^anchor:(\d+)$/);
  return m ? parseInt(m[1], 10) : -1;
};

function linkLayer(scene: AnyScene, editedLayer: string, params: Readonly<LinkAnchorParams> | undefined): string | undefined {
  const accepts = (id: string) => scene.layers.some((layer) => layer.id === id && !layer.locked);
  if (params?.layer) return accepts(params.layer) ? params.layer : undefined;
  return [...annotationLayerIds(scene.layers), editedLayer].find(accepts);
}

/** The ops that leave anchor `anchor` of `path`, the edit of the open node, on `target` and tied there. Empty when the dep cannot make them. */
function linkOps(deps: ActionDeps, path: PolygonPath, anchor: number, target: LinkTarget, params: Readonly<LinkAnchorParams> | undefined) {
  const dep = deps.editAnchors!;
  const scene = deps.scene as AnyScene;
  const edited = scene.get(dep.editingId as NodeId);
  const p = pathAnchorPoints(path)[anchor];
  if (!edited || !p || !dep.editOps) return [];
  const layer = linkLayer(scene, edited.layer, params);
  if (!layer) return [];
  const placed = editAnchorSetTracked(path, (set) => translateAnchorBy(set, anchor, target.at.x - p.x, target.at.y - p.y));
  const finalPath = placed?.path ?? path;
  const finished = dep.finishEdit ? dep.finishEdit(dep.editingId, finalPath, placed?.origins) : { path: finalPath, others: [] };
  if (!finished) return [];
  const editedPoints = pathAnchorPoints(finished.path as PolygonPath);
  const changed = finished.others.find((other) => other.id === target.id);
  if (changed?.remove) return [];
  const targetPath = changed?.path ?? dep.getEditablePath(target.id);
  if (!targetPath || (targetPath as PolygonPath).kind !== 'polygon') return [];
  const linkedAnchor = finished.finishOrigins
    ? remapAnchorSelection(finalPath, finished.path as PolygonPath, finished.finishOrigins, [anchor])[0]
    : anchor;
  if (linkedAnchor === undefined) return [];
  const constraint = linkConstraint(linkedAnchor, editedPoints.length, target);
  const projections = target.projection ? [null, target.projection] : undefined;
  if (!linkHolds([finished.path as PolygonPath, targetPath as PolygonPath], constraint, projections)) return [];
  const label = LABEL;
  const edit = dep.editOps(dep.editingId, finalPath, label, placed?.origins);
  if (edit.length === 0) return [];
  const spec = constraintLinkNode<unknown>({
    layer,
    nodes: [dep.editingId, target.id],
    constraint,
    projections,
  });
  const node = { ...spec, id: scene.mintId(), parent: null } as SceneNode<unknown, string, unknown>;
  return [...edit, coreOps.insert({ node, label })];
}

/** The drop is measured in the edited path's plane, with every other plane mapped into it at that camera. */
function dropFrame(scene: AnyScene, editingId: string, camera: View | undefined) {
  const planeOf = (id: string) => {
    const node = scene.get(id as NodeId);
    const parallax = scene.layers.find((layer) => layer.id === node?.layer)?.parallax;
    return camera && parallax ? planeMap(camera, parallax) : null;
  };
  const edited = planeOf(editingId);
  const scale = camera && { x: camera.scale.x / (edited?.scale.x ?? 1), y: camera.scale.y / (edited?.scale.y ?? 1) };
  return { scale, projectionOf: (id: string) => planeToPlane(planeOf(id), edited) };
}

/**
 * Link anchor. With Alt held at the press, dragging an anchor of the open
 * path moves it as `editAnchors` does, snapping as it does; released on an
 * anchor of another node, or on one of its segments, within `reachPx`
 * (params: {@link LinkAnchorParams}), it lands exactly there and a link node
 * ties it — `coincident` with the anchor, `onPath` on the segment — in the
 * same undo step as the move. Released anywhere else, or where no link can be
 * made, it is a plain move. The last-operation panel replays the drop with
 * another reach.
 */
export const linkAnchorAction = defineAction({
  id: 'linkAnchor',
  label: LABEL,
  tags: pathOperationTags('drag'),
  defaultBinding: [{
    spec: { kind: 'drag', target: { kindOf: isAnchor }, mods: { alt: true, shift: 'optional', ctrl: 'optional' } },
    opts: { id: 'linkAnchor.drag' },
  }],
  eligible: { capability: 'anchors.edit' },
  // `editAnchors` runs the drag, its plane mapping included.
  requires: [...new Set([...editAnchorsAction.requires, 'scene', 'applyOps', 'view'])] as Action['requires'] & string[],
  params: LINK_ANCHOR_PARAMS,
  invoker: {
    timing: 'ongoing',
    replays: true,
    start(ctx, opts): OngoingHandle {
      const dep = ctx.deps.editAnchors;
      const anchor = pressedAnchor(ctx);
      if (!dep?.editingId || !ctx.deps.scene || anchor < 0) return {};
      const id = dep.editingId;
      // The dispatcher hands `onEnd` empty deps; the press's are the ones to read.
      const deps = ctx.deps;
      const move = (editAnchorsAction.invoker as OngoingInvoker).start(ctx, opts) as LinkableAnchorDrag;
      if (!move.onEnd || !move.editedPath || !move.finishLinked) return move;
      /** Where the drag left the path, for a replay to land it again. */
      let dropped: { path: PolygonPath; camera: View | undefined } | null = null;
      const targetOf = (path: PolygonPath, params: Readonly<LinkAnchorParams> | undefined, camera: View | undefined) => {
        const p = pathAnchorPoints(path)[anchor];
        const scene = deps.scene as AnyScene;
        const { scale, projectionOf } = dropFrame(scene, id, camera);
        return p ? linkTargetAt(scene, dep, p, reachOf(params), scale, projectionOf) : null;
      };
      return {
        ...move,
        kind: 'link-anchor',
        onEnd(endCtx, reason): void {
          // A release past the last move is a frame of its own: take it before reading where the drag left the path.
          if (reason === 'commit' && endCtx.drag && finiteThroughout(endCtx.world)) move.onMove?.(endCtx);
          const path = reason === 'commit' ? move.editedPath!() : null;
          const params = resolveParams(opts?.params);
          const camera = deps.view?.get();
          const target = path && targetOf(path, params, camera);
          if (path) dropped = { path, camera };
          const ops = path && target ? linkOps(deps, path, anchor, target, params) : [];
          if (ops.length === 0) {
            move.onEnd!(endCtx, reason);
            return;
          }
          move.finishLinked!();
          commitOps(deps, ops, LABEL);
        },
        replay(params): void {
          if (!dropped) return;
          const { path, camera } = dropped;
          const target = targetOf(path, params, camera);
          const ops = target ? linkOps(deps, path, anchor, target, params) : [];
          if (ops.length > 0) commitOps(deps, ops, LABEL);
          else dep.applyEdit(id, path, 'Edit anchors');
        },
      };
    },
  },
});
