/**
 * Constraints between nodes. A link is a node of its own: its `dependsOn`
 * names the nodes it ties, in order, and its `data.constraintLink` holds one
 * `PathConstraint` whose anchors are numbered over theirs one after another —
 * with two nodes of 4 and 5 anchors, anchor 6 is the second node's anchor 2.
 * Being a node, it is saved and undone with the scene, and deleting a node it
 * ties deletes it too. It draws nothing and takes no clicks; keep it on a
 * layer that is not exported, such as an annotation layer.
 *
 * An edit of any node a link ties solves every node the links reach in one
 * solve: an anchor held on another node's segment slides along it when
 * dragged and follows it when that node is edited. A whole-node transform —
 * move, resize, rotate, flip, nudge — of a node a link ties carries the
 * linked nodes with it.
 */
import {
  constrainPathsEdit,
  constraintAnchors,
  constraintFitsPaths,
  pathAnchorPoints,
  segmentBetween,
  unsatisfiedPathConstraints,
  type AnchorPair,
  type ConstraintPoint,
  type PathConstraint,
  type PathLink,
  type ConstraintProjection,
  type PathsEditItem,
  type PointOrigin,
  type PolygonPath,
} from '@weasel-js/geom';
import {
  registerNodeShape, toPlane, pathEditPathOf, type PathEditExtension, shownNodeOf, nodeShapesOf, type AddNodeSpec,
  type NodeShapeEntry, type PathEditFinishCtx, type PathEditOther, type PathTransformFinishCtx, type RectPose,
  type AnyScene,
} from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { deepEqual } from '@weasel-js/registry';
import { segmentsOf } from './constraintMarkLayout';
import { constraintAxisOf, constraintsOf } from './pathConstraints';

/** What a link node keeps in `data`. */
export interface ConstraintLinkData {
  constraintLink: PathConstraint;
  /** Maps from each linked node's world into the link's creation frame. */
  constraintLinkFrame?: readonly (ConstraintProjection | null)[];
}

/** The constraint `data` holds as a link, or null when it is not one. */
export function constraintLinkOf(data: unknown): PathConstraint | null {
  const c = (data as Partial<ConstraintLinkData> | null | undefined)?.constraintLink;
  return c && typeof c === 'object' && typeof c.kind === 'string' ? c : null;
}

/** The painter for link nodes: they draw nothing, have no outline to pick, and take no room. */
export const CONSTRAINT_LINK_SHAPE: NodeShapeEntry = {
  id: 'path-tools:constraint-link',
  matches: (node) => constraintLinkOf(node.data) !== null,
  paint: () => [],
  bounds: () => null,
};

let linkShapeRegistered = false;

/** Register {@link CONSTRAINT_LINK_SHAPE} ahead of the kit's painters, once. */
export function registerConstraintLinkShape(): void {
  if (linkShapeRegistered) return;
  linkShapeRegistered = true;
  registerNodeShape(CONSTRAINT_LINK_SHAPE, { priority: 'high' });
}

/** Options for {@link constraintLinkNode}. */
export type ConstraintLinkNodeOptions<TPose> = {
  layer: string;
  /** The nodes it ties, in the order its anchors number them. */
  nodes: readonly string[];
  constraint: PathConstraint;
  /** Optional reference frame for links between independently rendered planes. */
  projections?: readonly (ConstraintProjection | null)[];
  id?: string;
} & (RectPose extends TPose
  ? {
    /** Default: an empty box at the origin. */
    pose?: TPose;
  }
  : {
    /** Required in a scene whose poses an empty box is not one of. */
    pose: TPose;
  });

/** A link node, ready for `scene.add`. Registers the painter that keeps link nodes from drawing. */
export function constraintLinkNode<TPose = RectPose>(
  opts: ConstraintLinkNodeOptions<TPose>,
): AddNodeSpec<ConstraintLinkData, string, TPose> {
  registerConstraintLinkShape();
  return {
    kind: 'mark',
    layer: opts.layer,
    // The options leave `pose` out only where an empty box is a `TPose`.
    pose: opts.pose ?? ({ x: 0, y: 0, width: 0, height: 0 } as TPose),
    data: { constraintLink: opts.constraint, ...(opts.projections ? { constraintLinkFrame: opts.projections } : {}) },
    dependsOn: opts.nodes as NodeId[],
    pickable: false,
    ...(opts.id ? { id: opts.id as NodeId } : {}),
  };
}

interface Link {
  id: string;
  nodes: readonly string[];
  constraint: PathConstraint;
  projections?: readonly (ConstraintProjection | null)[];
}

type LinkReader = Pick<PathEditFinishCtx, 'node' | 'dependents'>;

function linkAt(ctx: LinkReader, id: string): Link | null {
  const node = ctx.node(id);
  const constraint = constraintLinkOf(node?.data);
  const nodes = node?.dependsOn;
  if (!constraint || !Array.isArray(nodes)) return null;
  const projections = (node?.data as ConstraintLinkData | undefined)?.constraintLinkFrame;
  return { id, nodes, constraint, ...(Array.isArray(projections) ? { projections } : {}) };
}

/** Every link reached from `starts` through the nodes links tie, and those nodes, `starts` first. */
function linkedFrom(ctx: LinkReader & Pick<PathEditFinishCtx, 'path'>, starts: readonly string[]): { nodes: string[]; links: Link[] } {
  const nodes = [...starts];
  const links = new Map<string, Link>();
  for (let k = 0; k < nodes.length; k++) {
    for (const id of ctx.dependents(nodes[k])) {
      const link = links.has(id) ? null : linkAt(ctx, id);
      if (!link || !link.nodes.every((n) => ctx.path(n) !== null)) continue;
      links.set(id, link);
      for (const n of link.nodes) if (!nodes.includes(n)) nodes.push(n);
    }
  }
  return { nodes, links: [...links.values()] };
}

/** What {@link finishLinkedEdit} answers. */
export interface LinkedEdit {
  path: PolygonPath;
  constraints: readonly PathConstraint[];
  others: PathEditOther[];
}

/**
 * `worldPath`, an edit of `ctx.id`, finished with every node links reach from
 * it solved alongside: its path, its own constraints renumbered, and the
 * other nodes and links that change with it. `own`, when given, stands in for
 * the edited node's constraints, and the other nodes give way to the edit as
 * they do to a whole-node transform. Undefined when no link reaches it; null
 * when the constraints cannot hold, or when the edit would renumber or drop a
 * locked link, which cannot be written.
 */
export function finishLinkedEdit(
  ctx: PathEditFinishCtx,
  worldPath: PolygonPath,
  origins?: readonly (PointOrigin | null)[],
  own?: readonly PathConstraint[],
): LinkedEdit | null | undefined {
  const { nodes, links } = linkedFrom(ctx, [ctx.id]);
  if (links.length === 0) return undefined;
  const items: PathsEditItem[] = [];
  for (const [k, id] of nodes.entries()) {
    const node = ctx.node(id);
    const before = ctx.path(id);
    if (!node || !before) return undefined;
    items.push({
      before,
      after: k === 0 ? worldPath : before,
      constraints: k === 0 && own ? own : constraintsOf(node.data),
      axisAngle: constraintAxisOf(node),
      locked: ctx.locked?.(id),
      ...(k === 0 ? { origins, replaces: own !== undefined } : own ? { yields: true } : {}),
    });
  }
  const pathLinks: PathLink[] = links.map((l) => ({ constraint: l.constraint, paths: l.nodes.map((n) => nodes.indexOf(n)), projections: l.projections }));
  const done = constrainPathsEdit(items, pathLinks);
  if (!done.converged) return null;
  const others: PathEditOther[] = [];
  done.items.forEach((item, k) => {
    if (k === 0 || ctx.locked?.(nodes[k])) return;
    const had = constraintsOf(ctx.node(nodes[k])?.data);
    const changed = !deepEqual(had, item.constraints);
    if (item.path !== items[k].after || changed) {
      others.push({ id: nodes[k], path: item.path, ...(changed ? { data: { constraints: item.constraints } } : {}) });
    }
  });
  for (const [k, { constraint }] of done.links.entries()) {
    const link = links[k];
    if (constraint && deepEqual(constraint, link.constraint)) continue;
    if (ctx.locked?.(link.id)) {
      // One that named nothing its paths have loses nothing to the edit.
      if (constraintFitsPaths(link.nodes.map((n) => ctx.path(n)!), link.constraint)) return null;
      continue;
    }
    others.push(constraint ? { id: link.id, data: { constraintLink: constraint } } : { id: link.id, remove: true });
  }
  const had = own ?? constraintsOf(ctx.node(ctx.id)?.data);
  const [first] = done.items;
  return { path: first.path, constraints: deepEqual(had, first.constraints) ? had : first.constraints, others };
}

/**
 * The other nodes a whole-node transform of `ctx.ids` changes so the links
 * reaching them hold: each transformed node is held as the transform left it
 * and the linked nodes give way, their own constraints kept. A link between
 * transformed nodes only is carried as it is, as their own constraints are.
 * Empty when the links cannot all hold — the transform stands, and
 * {@link constraintLinkConflictsOf} reports what it broke.
 */
export function finishLinkedTransform(ctx: PathTransformFinishCtx): PathEditOther[] {
  const moved = new Set(ctx.ids);
  const reached = linkedFrom(ctx, ctx.ids);
  const links = reached.links.filter((l) => l.nodes.some((n) => !moved.has(n)));
  if (links.length === 0) return [];
  const nodes = reached.nodes.filter((n) => links.some((l) => l.nodes.includes(n)));
  const items: PathsEditItem[] = [];
  for (const id of nodes) {
    const node = ctx.node(id);
    const after = ctx.path(id);
    const before = moved.has(id) ? ctx.before(id) : after;
    if (!node || !after || !before) return [];
    items.push(moved.has(id)
      ? { before, after, constraints: [], locked: true }
      : { before, after, constraints: constraintsOf(node.data), axisAngle: constraintAxisOf(node), yields: true, locked: ctx.locked?.(id) });
  }
  const done = constrainPathsEdit(items, links.map((l) => ({ constraint: l.constraint, paths: l.nodes.map((n) => nodes.indexOf(n)), projections: l.projections })));
  if (!done.converged) return [];
  return done.items.flatMap((item, k) => (moved.has(nodes[k]) || ctx.locked?.(nodes[k]) || item.path === items[k].after ? [] : [{ id: nodes[k], path: item.path }]));
}

/** A link that does not hold in the committed paths of the nodes it ties. */
export interface BrokenConstraintLink {
  /** The link node. */
  id: string;
  /** The nodes it ties, in the order its anchors number them. */
  nodes: readonly string[];
  constraint: PathConstraint;
  /** Their anchors one after another in the link's reference frame, as its constraint numbers them; null when one of them has no path. */
  points: ConstraintPoint[] | null;
  /** How many of `points` each of `nodes` holds, in order, which maps an index of `points` to a node and its own
   *  anchor; null with `points`. */
  anchorCounts: readonly number[] | null;
  /** The segments its constraint measures that the paths draw, numbered as `points` and in the order their path runs them; the rest are measured straight. */
  segments?: readonly AnchorPair[];
  /** The node whose plane holds the link's reference frame, which `points` are in: its first node's, the frame
   *  the link was made in, whether or not the nodes share a plane. */
  referenceNode: string;
}

/** Whether a link holds on the paths of the nodes it ties, read in its creation frame. */
export function linkHolds(
  paths: readonly PolygonPath[], constraint: PathConstraint, projections?: Link['projections'],
): boolean {
  const maps = paths.flatMap((path, i) => pathAnchorPoints(path).map(() => projections?.[i]));
  return unsatisfiedPathConstraints(paths, [constraint], {
    projections: [constraintAnchors(constraint).map((a) => maps[a])],
  }).length === 0;
}

function pointsInLinkFrame(path: PolygonPath, map: ConstraintProjection | null | undefined): ConstraintPoint[] {
  return pathAnchorPoints(path).map((p) => map ? {
    ...p,
    ...toPlane(map, p),
    inHandle: p.inHandle && toPlane(map, p.inHandle),
    outHandle: p.outHandle && toPlane(map, p.outHandle),
  } : p);
}

/** The segments `c` measures that one of `paths` draws, numbered over them all: an `onPath` constraint's segment
 *  among them, which its marks are not laid along. */
function drawnSegments(paths: readonly PolygonPath[], c: PathConstraint): AnchorPair[] {
  let base = 0;
  const measured = c.kind === 'onPath' ? [c.segment] : segmentsOf(c);
  return paths.flatMap((path) => {
    const from = base;
    base += pathAnchorPoints(path).length;
    return measured.flatMap(([a, b]) => {
      const s = segmentBetween(path, a - from, b - from);
      return s ? [[from + s[0], from + s[1]] as const] : [];
    });
  });
}

/** Link node `id` when its constraint does not hold, else null — null too when `id` is no link. */
export function brokenConstraintLink(scene: AnyScene, id: string, extensions: readonly PathEditExtension[] = []): BrokenConstraintLink | null {
  const link = linkAt({ node: (nid) => scene.get(nid as NodeId) ?? null, dependents: () => [] }, id);
  if (!link) return null;
  const byNode = new Map([...new Set(link.nodes)].map((n) => [n, pathEditPathOf(shownNodeOf(scene, n, 'document'), extensions, nodeShapesOf(scene))]));
  const paths = link.nodes.map((n) => byNode.get(n) ?? null);
  const present = paths.filter((p): p is PolygonPath => p !== null);
  if (present.length !== paths.length) return { ...link, points: null, anchorCounts: null, referenceNode: link.nodes[0] };
  if (linkHolds(present, link.constraint, link.projections)) return null;
  const points = present.flatMap((p, i) => pointsInLinkFrame(p, link.projections?.[i]));
  const anchorCounts = present.map((p) => pathAnchorPoints(p).length);
  return { ...link, points, anchorCounts, segments: drawnSegments(present, link.constraint), referenceNode: link.nodes[0] };
}

/** Every link in `scene` whose constraint does not hold. */
export function brokenConstraintLinks(scene: AnyScene, extensions: readonly PathEditExtension[] = []): BrokenConstraintLink[] {
  return [...scene.renderOrderNodes()].flatMap((n) => {
    const broken = constraintLinkOf(n.data) ? brokenConstraintLink(scene, n.id, extensions) : null;
    return broken ? [broken] : [];
  });
}

/** The ids of the link nodes tying `id` whose constraint does not hold in the nodes' committed paths. */
export function constraintLinkConflictsOf(scene: AnyScene, id: string, extensions: readonly PathEditExtension[] = []): string[] {
  if (!scene.get(id as NodeId)) return [];
  return scene.removalClosure([id as NodeId]).flatMap((lid) => {
    const broken = lid === id ? null : brokenConstraintLink(scene, lid, extensions);
    return broken?.nodes.includes(id) ? [broken.id] : [];
  });
}
