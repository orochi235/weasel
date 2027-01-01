/**
 * What the click-driven path commands share: the press they act at and how
 * far it reaches, the strokes of the scene they act on, and the outlines that
 * stop or cut them.
 */
import type { ActionDeps } from '@weasel-js/routing';
import { transformPath, type Path } from '@weasel-js/geom';
import { type NodeId, nodeOutline, type PathNode, pathNodeInPlane, pathNodesOf, planeMatrix, planeOf, planeToPlane, shownNodeOf, type AnyNode, type AnyScene, type PlaneMap } from '@weasel-js/core';
import type { ImmediateParams } from '@weasel-js/routing';
import { pref, PX_UNIT } from '@weasel-js/prefs-schema';

/** Default reach of a click from the stroke it acts on, in screen pixels. */
export const DEFAULT_STROKE_REACH_PX = 6;

/** The `radiusPx` leaf of a click command's params form: how far its click reaches. */
export const strokeReachPref = () => pref.number('Reach', DEFAULT_STROKE_REACH_PX, {
  description: 'How near a stroke the click has to land to act on it.',
  min: 1, max: 30, step: 1, control: 'slider', unit: PX_UNIT,
});

/** What a click command reads to find its press: the click's point, or a hover's, and how far it reaches. */
export type StrokePressParams = {
  /** How far, in screen px, a click reaches for the stroke it acts on. Default 6. */
  radiusPx?: number;
} & Pick<ImmediateParams, 'press' | 'world'>;

/** A world point, how far from it on screen a stroke may be, and the view's per-axis scale that measures it. */
export interface StrokePress {
  at: { x: number; y: number };
  radiusPx: number;
  scale: { x: number; y: number };
}

/** The press in `params` — a click's, or else a hover's pointer — its reach
 *  in screen px, and the view's scale; null with neither point. */
export function pressOf(deps: ActionDeps, p: Readonly<StrokePressParams> | undefined): StrokePress | null {
  const at = p?.press ?? p?.world;
  if (!at) return null;
  const scale = deps.view?.get().scale ?? { x: 1, y: 1 };
  const radiusPx = p?.radiusPx ?? DEFAULT_STROKE_REACH_PX;
  return { at, radiusPx, scale };
}

type OrderedScene = AnyScene;

function renderOrder(deps: ActionDeps | undefined): readonly AnyNode[] {
  const scene = deps?.scene as OrderedScene | undefined;
  return scene?.renderOrderNodes?.() ?? [];
}

/** `ids` with every container among them replaced by its leaves, depth first, less the locked and hidden ones; a
 *  leaf reached twice, as a group and its descendant both listed, appears once. */
export function leavesOf(
  scene: { childrenOf?(id: NodeId): readonly NodeId[]; isLocked?(id: NodeId): boolean; isHidden?(id: NodeId): boolean },
  ids: readonly string[],
): NodeId[] {
  const out = new Set<NodeId>();
  const visit = (id: NodeId) => {
    if (scene.isLocked?.(id) || scene.isHidden?.(id)) return;
    const kids = scene.childrenOf?.(id) ?? [];
    if (kids.length === 0) out.add(id);
    else for (const kid of kids) visit(kid);
  };
  for (const id of ids) visit(id as NodeId);
  return [...out];
}

const drawn = (scene: OrderedScene | undefined, id: string) => !scene?.isHidden?.(id as NodeId);

/** A node whose drawn path or pose a derivation computes, so an edit to its stored path never shows. */
const derived = (n: AnyNode) => !!(n as { derivePath?: unknown }).derivePath || !!(n as { derivePose?: unknown }).derivePose;

/** Every leaf of the scene holding an editable path that is drawn, not
 *  locked, and not computed by a derivation, back to front: what a gesture
 *  with nothing selected may change. A derived mark is still drawn, so it
 *  stays in {@link strokeOutlines}. */
export function scenePathNodes(deps: ActionDeps | undefined, plane?: PlaneMap | null): PathNode[] {
  const scene = deps?.scene as OrderedScene | undefined;
  if (!scene) return [];
  const ids = renderOrder(deps).flatMap((n) => (drawn(scene, n.id) && !scene.isLocked?.(n.id) && !derived(n) ? [n.id] : []));
  const nodes = pathNodesOf(scene, ids);
  return plane === undefined ? nodes : nodes.map((node) => pathNodeInPlane(node, deps?.view, plane));
}

/** The drawn outline of every leaf, locked ones included, by id: what a
 *  stroke is cut at or stopped by. */
export function strokeOutlines(deps: ActionDeps | undefined, plane?: PlaneMap | null): ReadonlyMap<string, Path> {
  const scene = deps?.scene as OrderedScene | undefined;
  const out = new Map<string, Path>();
  for (const node of renderOrder(deps)) {
    if (node.kind !== 'mark' || !drawn(scene, node.id)) continue;
    const outline = nodeOutline(node, shownNodeOf(scene!, node.id)?.pose);
    if (!outline) continue;
    const map = plane === undefined ? null : planeToPlane(planeOf(deps?.view, node.layer), plane);
    out.set(node.id, map ? transformPath(outline, planeMatrix(map), { expandCorners: true }) : outline);
  }
  return out;
}

/** Every outline in `outlines` but `id`'s own. */
export function outlinesBesides(outlines: ReadonlyMap<string, Path>, id: string): Path[] {
  const out: Path[] = [];
  for (const [at, path] of outlines) if (at !== id) out.push(path);
  return out;
}
