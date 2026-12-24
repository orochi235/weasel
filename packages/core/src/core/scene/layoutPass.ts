/**
 * The one computation behind a scene's container layouts: given the
 * containers one edit changed, the pose writes their layouts ask for.
 *
 * A container that lost children and whose strategy has `depart` rearranges
 * the rest through it (and may shrink). One that gained children and whose
 * strategy has `arrive` then places them through it (and may refuse, or
 * grow). Any other changed container — one that reordered children, was
 * resized, had a child moved, or gained or lost children with neither hook,
 * or with hooks that declined by answering `undefined` — is put back in its
 * resting arrangement, `fit` or `childPoses`.
 *
 * A strategy sees the container upright: an upright container and its
 * children in world, and a turned one in its own frame, placed where its
 * unturned box sits, so children are laid out along the container's axes.
 * Each result is taken back to world and rebased into its node's parent frame
 * after. A child already where the strategy puts it is left out, so a pass
 * that changes nothing writes nothing. A child the pass moves takes its own
 * descendants along (`carriedDescendants`). A container this pass resizes is
 * arranged in turn, and so is the laid-out parent of any node it resizes, so
 * nested layouts settle in the same edit. A container resized since its
 * children were last arranged, by the edit or by this pass, is handed the
 * bounds they were arranged in as `previousBounds`.
 */
import {
  composeWorldPose,
  rebaseLocalPose,
  type PoseAdapter,
  type PoseComposition,
} from './composeFrame';
import type { ContainerBounds, LayoutArrival, LayoutChild, LayoutContainer, LayoutStrategy } from '../../layout/types';
import { createPart } from '@weasel-js/registry';
import { sceneKeyOf } from '../../layout/sceneKey';
import { carriedDescendants } from './carryDescendants';
import { definesFrame, documentPose, type PoseSource, type PosedNode } from './effectivePose';
import { asRectPose } from './kitRegistry';
import { samePoseValue } from './poseSnapshot';
import { strategyView, type StrategyView } from './strategyView';
import type { LayoutFrame, Node, NodeId, Scene } from './types';

/** What the pass reads a scene through. */
export interface LayoutPassSource<TPose> extends PoseSource<TPose> {
  get(id: NodeId): (PosedNode<TPose> & { parent: NodeId | null }) | undefined;
  /** The node itself, handed to a strategy as `LayoutContainer.node` and `LayoutChild.node`. */
  node?(id: NodeId): Node<unknown, string, unknown> | undefined;
  /** The scene's key, handed to a strategy as `LayoutContainer.sceneKey`. */
  readonly sceneKey?: object;
  readonly composition: PoseComposition<TPose>;
}

// It reads through to the scene, so one serves every pass.
const layoutSources = createPart((scene: Scene<unknown, string, unknown>): LayoutPassSource<unknown> => ({
  overrides: scene.overrides,
  composition: scene.composition,
  get: (id) => scene.get(id),
  childrenOf: (id) => scene.childrenOf(id),
  node: (id) => scene.get(id) as Node<unknown, string, unknown> | undefined,
  sceneKey: sceneKeyOf(scene),
}));

/** A scene as the pass reads it, handing each strategy its nodes. */
export function sceneLayoutSource<TPose>(scene: Scene<unknown, string, TPose>): LayoutPassSource<TPose> {
  return layoutSources(scene as never) as LayoutPassSource<TPose>;
}

/** How the pass measures and resizes poses, with every default filled. */
export interface ResolvedLayoutFrame<TPose> {
  bounds(pose: TPose, id: NodeId): ContainerBounds | null;
  remap(pose: TPose, from: ContainerBounds, to: ContainerBounds, id: NodeId): TPose;
}

/** The pose writes one edit's layouts ask for, or `null` when a strategy
 *  refused the children that joined it. */
export type LayoutPassResult<TPose> = Map<NodeId, TPose> | null;

export function resolveLayoutFrame<TPose>(frame: LayoutFrame<TPose> | undefined): ResolvedLayoutFrame<TPose> {
  // Called on `frame`, so a hook that reads its receiver (a class instance's fields) keeps it.
  return {
    bounds: frame?.bounds !== undefined ? (pose) => frame.bounds!(pose) : (pose) => {
      const r = asRectPose(pose);
      return r === null ? null : { x: r.x, y: r.y, width: r.width, height: r.height };
    },
    remap: frame?.remap !== undefined
      ? (pose, from, to) => frame.remap!(pose, from, to)
      : (pose, _from, to) => ({ ...(pose as object), ...to }) as TPose,
  };
}

/** Whether a node going from `from` to `to` changed size. */
export function resized<TPose>(frame: ResolvedLayoutFrame<TPose>, id: NodeId, from: TPose, to: TPose): boolean {
  const a = frame.bounds(from, id);
  const b = frame.bounds(to, id);
  if (a === null || b === null) return a !== b;
  return a.width !== b.width || a.height !== b.height;
}

/** How many times one pass may arrange a container before giving up on it —
 *  only nested layouts that keep resizing each other get close. */
const MAX_PASSES = 16;

/** Queue each of `ids` that has a layout and is not the container arranging now. */
function queueLaidOut(
  queue: NodeId[], ids: readonly (NodeId | null)[], current: NodeId | null, layoutOf: (id: NodeId) => unknown,
): void {
  for (const c of ids) if (c !== null && c !== current && layoutOf(c) !== null && !queue.includes(c)) queue.push(c);
}

/**
 * The bounds container `id` had at stored pose `prior`, as `view` sees the container now, or `null` when they are
 * its bounds now. A container that is a frame took its children along, so its old box is put where it now sits.
 */
function boundsAt<TPose>(
  pa: PoseAdapter<TPose>,
  id: NodeId,
  prior: TPose,
  { compose, decompose }: Pick<PoseComposition<TPose>, 'compose' | 'decompose'>,
  measure: (pose: TPose) => ContainerBounds | null,
  view: StrategyView<TPose>,
): ContainerBounds | null {
  const framed = pa.definesFrame?.(id) ?? true;
  const was = composeWorldPose({ ...pa, getPose: (at) => (at === id ? prior : pa.getPose(at)) }, id, compose);
  const own = framed ? decompose(was, was) : was;
  if (own === null) return null;
  const b = measure(view.toStrategy(framed ? compose(composeWorldPose(pa, id, compose), own) : own));
  const now = view.bounds;
  return b === null || (b.x === now.x && b.y === now.y && b.width === now.width && b.height === now.height) ? null : b;
}

/** What one container's turn in the pass sees: the container and its children, as its strategy does. */
interface Turn<TPose> {
  container: LayoutContainer;
  children: LayoutChild<TPose>[];
}

/**
 * One turn of `layout` at a container: `depart` for the children that `left`, `arrive` for those that `joined`, and
 * the resting arrangement for a change neither took, each read through `view` afresh and handed to `apply`. A hook
 * that answers `undefined` declines the call, which leaves the container to the next step as its absence would. A
 * container `view` cannot see (a singular frame) is skipped. `false` when `arrive` refused.
 */
function arrangeTurn<TPose, TAt extends Turn<TPose>>(
  layout: LayoutStrategy<TPose>,
  joined: readonly NodeId[] | undefined,
  left: readonly NodeId[] | undefined,
  view: () => TAt | null,
  apply: (at: TAt, result: LayoutArrival<TPose>) => void,
): boolean {
  let arranged = false;
  if (left !== undefined && layout.depart) {
    const at = view();
    if (at === null) return true;
    const joinedSet = new Set<string>(joined ?? []);
    const staying = at.children.filter((c) => !joinedSet.has(c.id));
    const result = layout.depart(at.container, staying, new Set<string>(left));
    if (result !== undefined) {
      apply(at, result);
      arranged = true;
    }
  }
  if (joined !== undefined && layout.arrive) {
    const at = view();
    if (at === null) return true;
    const result = layout.arrive(at.container, at.children, new Set<string>(joined));
    if (result === null) return false;
    if (result !== undefined) return apply(at, result), true;
  }
  if (arranged && joined === undefined) return true;
  const at = view();
  if (at !== null) apply(at, layout.fit?.(at.container, at.children) ?? { poses: layout.childPoses(at.container, at.children) });
  return true;
}

/** What `createApply` reads and writes of the pass it serves. */
interface ApplyEnv<TPose> {
  source: LayoutPassSource<TPose>;
  frame: ResolvedLayoutFrame<TPose>;
  pa: PoseAdapter<TPose>;
  world(id: NodeId): TPose;
  poseOf(id: NodeId): TPose;
  write(id: NodeId, pose: TPose | null): void;
  /** Each container's stored pose when this pass last arranged it, which `apply` records. */
  arrangedAt: Map<NodeId, TPose>;
}

/** The nodes stored in `id`'s frame that `posed` leaves out: its children, and through a child that is an envelope,
 *  that child's own. One that is a frame takes its descendants along. */
function heldOmitted<TPose>(source: LayoutPassSource<TPose>, id: NodeId, posed: ReadonlyMap<string, unknown>): NodeId[] {
  const out: NodeId[] = [];
  for (const c of source.childrenOf(id)) {
    const node = source.get(c);
    if (node === undefined || posed.has(c)) continue;
    if (definesFrame(node)) out.push(c);
    else for (const m of heldOmitted(source, c, NO_POSES)) out.push(m);
  }
  return out;
}

const NO_POSES: ReadonlyMap<string, unknown> = new Map();

/** Write one turn's result: the container's new bounds, keeping the world pose of each child the result leaves out,
 *  then each child it places, carrying that child's descendants. */
function createApply<TPose>(env: ApplyEnv<TPose>) {
  const { source, frame, pa, world, poseOf, write } = env;
  const { compose, decompose } = source.composition;
  /** Moves `id`'s descendants by however far its write just moved it from `before`. */
  const carry = (id: NodeId, before: ContainerBounds | null): void => {
    const after = frame.bounds(world(id), id);
    if (before === null || after === null) return;
    const dx = after.x - before.x;
    const dy = after.y - before.y;
    if (dx === 0 && dy === 0) return;
    const carried = carriedDescendants(
      { childrenOf: (cid) => source.childrenOf(cid), poses: pa, composition: source.composition },
      id,
      (pose, cid) => {
        const b = frame.bounds(pose, cid);
        return b === null ? null : frame.remap(pose, b, { ...b, x: b.x + dx, y: b.y + dy }, cid);
      },
    );
    for (const [cid, pose] of carried) write(cid, pose);
  };
  /** Write `containerId` resized to `bounds`, keeping where every child `posed` leaves out is in the world. */
  const resize = (containerId: NodeId, at: StrategyView<TPose> & { container: LayoutContainer }, bounds: ContainerBounds, posed: ReadonlyMap<string, unknown>): void => {
    const node = source.get(containerId)!;
    const kept = definesFrame(node) ? heldOmitted(source, containerId, posed).map((id) => [id, world(id)] as const) : [];
    const was = world(containerId);
    const sized = at.toWorld(frame.remap(at.upright, at.container.bounds, bounds, containerId));
    write(containerId, rebaseLocalPose(pa, sized, node.parent, compose, decompose));
    if (kept.length === 0 || samePoseValue(was, world(containerId))) return;
    for (const [id, w] of kept) write(id, rebaseLocalPose(pa, w, source.get(id)!.parent, compose, decompose));
  };
  return (containerId: NodeId, at: StrategyView<TPose> & { container: LayoutContainer }, result: LayoutArrival<TPose>): void => {
    if (result.bounds) resize(containerId, at, result.bounds, result.poses);
    for (const [cid, pose] of result.poses) {
      const id = cid as NodeId;
      if (source.get(id)?.parent !== containerId) continue;
      const before = frame.bounds(world(id), id);
      write(id, rebaseLocalPose(pa, at.toWorld(pose), containerId, compose, decompose));
      carry(id, before);
    }
    env.arrangedAt.set(containerId, poseOf(containerId));
  };
}

export function runLayoutPass<TPose>(
  source: LayoutPassSource<TPose>,
  layoutOf: (id: NodeId) => LayoutStrategy<TPose> | null,
  arrivals: ReadonlyMap<NodeId, readonly NodeId[]>,
  changed: ReadonlySet<NodeId>,
  frame: ResolvedLayoutFrame<TPose>,
  departures: ReadonlyMap<NodeId, readonly NodeId[]> = new Map(),
  priorPoses: ReadonlyMap<NodeId, TPose> = new Map(),
): LayoutPassResult<TPose> {
  // Poses already decided in this pass, so a container resized here is the
  // frame its children are rebased into.
  const out = new Map<NodeId, TPose>();
  const poseOf = (id: NodeId): TPose => out.get(id) ?? documentPose(source, source.get(id)!);
  const pa: PoseAdapter<TPose> = {
    getPose: (id) => poseOf(id as NodeId),
    getParent: (id) => source.get(id as NodeId)?.parent ?? null,
    definesFrame: (id) => {
      const node = source.get(id as NodeId);
      return node === undefined || definesFrame(node);
    },
  };
  const world = (id: NodeId): TPose => composeWorldPose(pa, id, source.composition.compose);

  const queue: NodeId[] = [...new Set<NodeId>([...arrivals.keys(), ...changed])];
  const passes = new Map<NodeId, number>();
  // A pose that cannot be stored, under a singular frame, is not written: the node stays where it is.
  const write = (id: NodeId, pose: TPose | null): void => {
    if (pose === null) return;
    const before = poseOf(id);
    if (samePoseValue(before, pose)) return;
    out.set(id, pose);
    if (!resized(frame, id, before, pose)) return;
    // One its own `depart` or `arrive` resized is arranged already; its parent's arrangement is laid out around it.
    queueLaidOut(queue, [id, source.get(id)?.parent ?? null], current, layoutOf);
  };
  let current: NodeId | null = null;
  // Each container's stored pose when this pass last arranged it.
  const arrangedAt = new Map<NodeId, TPose>();

  /** The container and its children as the strategy sees them, with every
   *  write this pass has made so far folded in. */
  const frameOf = (containerId: NodeId) => {
    const view = strategyView(
      world(containerId),
      source.composition,
      (p) => frame.bounds(p, containerId),
      (p, from, to) => frame.remap(p, from, to, containerId),
    );
    if (view === null) return null;
    const children: LayoutChild<TPose>[] = source.childrenOf(containerId)
      .map((cid) => ({ id: cid as string, pose: view.toStrategy(world(cid)), node: source.node?.(cid) }));
    const container: LayoutContainer = {
      id: containerId as string,
      bounds: view.bounds,
      node: source.node?.(containerId),
      sceneKey: source.sceneKey,
      previousBounds: previousBounds(containerId, view),
    };
    return { ...view, container, children };
  };
  /** The bounds `containerId`'s children were last arranged in, or `undefined` when they are its bounds now. */
  const previousBounds = (containerId: NodeId, view: StrategyView<TPose>): ContainerBounds | undefined => {
    // A container neither the edit nor this pass has moved has the pose its children were arranged at.
    const prior = arrangedAt.get(containerId) ?? priorPoses.get(containerId)
      ?? (out.has(containerId) ? documentPose(source, source.get(containerId)!) : undefined);
    if (prior === undefined || samePoseValue(prior, poseOf(containerId))) return undefined;
    return boundsAt(pa, containerId, prior, source.composition, (p) => frame.bounds(p, containerId), view) ?? undefined;
  };
  const apply = createApply({ source, frame, pa, world, poseOf, write, arrangedAt });

  while (queue.length > 0) {
    const containerId = queue.shift()!;
    current = containerId;
    const n = (passes.get(containerId) ?? 0) + 1;
    passes.set(containerId, n);
    if (n > MAX_PASSES) continue;
    const layout = layoutOf(containerId);
    if (layout === null || source.get(containerId) === undefined) continue;
    const joined = n === 1 ? arrivals.get(containerId) : undefined;
    const left = n === 1 ? departures.get(containerId) : undefined;
    if (!arrangeTurn(layout, joined, left, () => frameOf(containerId), (at, result) => apply(containerId, at, result))) return null;
  }
  // A node a later turn put back where it was stored is not moved.
  for (const [id, pose] of out) if (samePoseValue(pose, documentPose(source, source.get(id)!))) out.delete(id);
  return out;
}
