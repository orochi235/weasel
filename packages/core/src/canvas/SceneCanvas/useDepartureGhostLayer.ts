/**
 * The layer `<SceneCanvas poseTransition exit>` draws removed nodes leaving
 * on: each ghost through the scene slot's `drawOne`, at the pose and opacity
 * its glide shows, inside the frame of a parent still in the scene.
 */
import { useEffect, useMemo } from 'react';
import { useLatest } from '@weasel-js/react';
import { clamp01, type Path } from '@weasel-js/geom';
import { createPart } from '@weasel-js/registry';
import type { DrawCommand } from '@weasel-js/renderer';
import type { RenderLayer } from 'core/layers/render';
import { composeChildFrame, composeWorldPose, composesFrames, frameAtOrAbove, type PoseAdapter } from 'core/scene/posing/composePose';
import { scrolledFrames, viewPoseAdapter } from 'core/scene/layout/scrollOffsets';
import { carryBoxPath } from 'core/scene/derived/depFrame';
import { definesFrame } from 'core/scene/posing/effectivePose';
import { hiddenAtOrAbove } from 'core/scene/nodeState/nodeGates';
import { sceneAncestors } from 'core/scene/nodeFields/inheritedPaint';
import { nodeAsShown, shownGateSource, withShownData } from 'core/scene/nodeState/nodeAsShown';
import type { PoseRemoval, RemovedNode } from 'core/scene/poseWrites/poseWrites';
import type { Node, NodeId, Scene } from 'core/scene/types';
import type { Departures } from '../../animation/departures';
import { ownCopiesOf } from '../bounds/copiesAbove';
import { ghostCommands, sceneGhostCtx, slotDrawnPoseOf, underDepartureLevels, type DepartureLevel, type GhostNode } from '../previews/ghostTree';
import { shownLocalPoseOf } from '../nodeDraw/derivedPath';
import { ownClipOf } from '../nodeDraw/ownClip';
import { nodeShapesOf } from '../shapeTrait/nodeShapeRegistry';
import type { LodPicksByView } from '../lod/lodState';
import type { WiredSceneSlot } from '../sceneSlot/buildSceneLayer';
import { isCustomEntry } from '../layers/layerSlots';
import type { BuiltSceneSlot } from './useSceneSlotLayers';

/** A removed node with the data and the flag it was shown by, the same object every frame so what is memoized on it holds. */
const shownAsRemoved = createPart((r: RemovedNode<unknown, { data?: unknown }>): object =>
  withShownData(r.hidden === undefined ? r.node : { ...r.node, hidden: r.hidden }, 'data' in r ? r.data : r.node.data));

type ResolvedFrame<TPose> = { pose: TPose } | null;

/** Where a removal's parent last placed it, and what of the containers above it the ghost reads. */
interface Held<TNode, TPose> {
  frame: ResolvedFrame<TPose>;
  levels: readonly DepartureLevel[];
  containers: readonly TNode[];
}

const NONE: readonly never[] = [];
const NOTHING_ABOVE: Held<never, never> = { frame: null, levels: [], containers: [] };

/** What is above a node whose parent is `parent`, still in `scene`. */
function heldUnder<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>, parent: NodeId, child: Node<TData, TLayer, TPose>, poseOf: (node: Node<TData, TLayer, TPose>) => TPose,
  slot: WiredSceneSlot<Node<TData, TLayer, TPose>, TPose>,
): Held<Node<TData, TLayer, TPose>, TPose> {
  let frame: ResolvedFrame<TPose> = null;
  if (composesFrames(scene.composition)) {
    const localPoseOf = shownLocalPoseOf(scene, slot.sourceToPose ?? slot.toPose);
    const frames = viewPoseAdapter(scene, {
      getParent: (id: string) => scene.get(id as NodeId)?.parent ?? null,
      getPose: (id: string) => localPoseOf(scene.get(id as NodeId)!),
      definesFrame: (id: string) => definesFrame(scene.get(id as NodeId)!),
    } as PoseAdapter<TPose>);
    const frameId = frameAtOrAbove(frames, parent);
    if (frameId !== null) {
      frame = { pose: child.scrollWithParent === false
        ? composeWorldPose(frames, frameId, scene.composition.compose)
        : composeChildFrame(frames, frameId, scene.composition.compose, child.id) };
    }
  }
  const containers = [...sceneAncestors((id: never) => scene.get(id), { parent } as Node<TData, TLayer, TPose>)];
  const shown = containers.map((n) => nodeAsShown(scene.overrides, n));
  const levels = containers.flatMap((node, i) => {
    if (!node.copiesFromPose && !node.clipFromPose && !node.clip && !slot.clipOf) return [];
    const level = departureLevel(scene, shown[i]!, poseOf(node), slot);
    return level ? [level] : [];
  }).reverse();
  return { frame, levels, containers: shown };
}

function departureLevel<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>, node: Node<TData, TLayer, TPose>, pose: TPose,
  slot: WiredSceneSlot<Node<TData, TLayer, TPose>, TPose> | undefined, shownPath?: Path,
): DepartureLevel | null {
  const copies = ownCopiesOf(node, pose);
  const clip = slot?.clipOf;
  if (clip) return { container: node.id, layer: node.layer, copies, clipAt: (scale) => clip(node, pose, scale, shownPath) };
  if (!node.clip && !node.clipFromPose) return copies.length === 0 ? null : { container: node.id, layer: node.layer, copies };
  const shapes = nodeShapesOf(scene);
  const derived = node.clip === 'outline' ? shownPath ?? slot?.derivedPathOf?.(node, pose) : undefined;
  return { container: node.id, layer: node.layer, copies, clipAt: (scale) => ownClipOf(node, pose, () => derived, shapes, scale) };
}

/** A report's removed containers, including descendants carried by the reported roots. */
function removedById<TPose, N>(roots: readonly PoseRemoval<TPose, N>[]): ReadonlyMap<NodeId, RemovedNode<TPose, N>> {
  const removed = new Map<NodeId, RemovedNode<TPose, N>>();
  const visit = (r: RemovedNode<TPose, N>) => {
    removed.set(r.id, r);
    for (const child of r.children) visit(child);
  };
  for (const root of roots) visit(root);
  return removed;
}

function removedIds<TPose, N>(root: RemovedNode<TPose, N>): string[] {
  const ids: string[] = [];
  const visit = (node: RemovedNode<TPose, N>) => {
    ids.push(node.id);
    for (const child of node.children) visit(child);
  };
  visit(root);
  return ids;
}

function heldThrough<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>, parent: NodeId | null, child: Node<TData, TLayer, TPose>,
  gone: ReadonlyMap<NodeId, RemovedNode<TPose, Node<TData, TLayer, TPose>>>,
  slot: WiredSceneSlot<Node<TData, TLayer, TPose>, TPose> | undefined,
): Held<Node<TData, TLayer, TPose>, TPose> {
  type N = Node<TData, TLayer, TPose>;
  const chain: { node: N; pose: TPose; scroll: RemovedNode<TPose, N>['scroll']; path?: Path }[] = [];
  const localPoseOf = shownLocalPoseOf(scene, slot?.sourceToPose ?? slot?.toPose);
  for (let id = parent; id !== null;) {
    const removed = gone.get(id);
    const live = scene.get(id);
    if (live) chain.push({ node: nodeAsShown(scene.overrides, live), pose: localPoseOf(live), scroll: scene.scroll?.get(id) });
    else if (removed) chain.push({ node: shownAsRemoved(removed) as N, pose: removed.pose, scroll: removed.scroll, path: removed.path });
    const node: N | undefined = live ?? removed?.node;
    id = node?.parent ?? null;
  }
  const { compose } = scene.composition;
  const framed = composesFrames(scene.composition);
  let frame: ResolvedFrame<TPose> = null;
  let unscrolled: ResolvedFrame<TPose> = null;
  const levels: DepartureLevel[] = [];
  for (const reading of [...chain].reverse()) {
    const { node, pose } = reading;
    const parentFrame = node.scrollWithParent === false ? unscrolled : frame;
    const world: TPose = parentFrame === null ? pose : compose(parentFrame.pose, pose);
    if (framed && definesFrame(node)) {
      unscrolled = { pose: world };
      frame = reading.scroll && scene.composition.scroll ? { pose: scene.composition.scroll(world, reading.scroll) } : unscrolled;
    }
    if (!node.copiesFromPose && !node.clipFromPose && !node.clip && !slot?.clipOf) continue;
    const drawn = slot?.drawnPose ? slot.drawnPose(node, world) : world;
    const level = departureLevel(scene, node, drawn, slot, reading.path && carryBoxPath(reading.path, pose, drawn));
    if (level) levels.push(level);
  }
  return { frame: child.scrollWithParent === false ? unscrolled : frame, levels, containers: chain.map(({ node }) => node) };
}

/** Removals next to each other that stand under the same copying container, or under none, drawn in one walk. */
interface Batch<TNode, TPose> { levels: readonly DepartureLevel[]; roots: GhostNode<TNode, TPose>[] }

/**
 * `(removed, world pose, parent's frame, fade) => its ghost`, folding what it took along as `buildSceneTree` folds: an
 * envelope's children share its parent's frame, and a frame's children sit in its pose moved by the scroll it had when
 * it went. `fade` fades every node of it.
 */
function ghostMaker<TData, TLayer extends string, TPose>(scene: Scene<TData, TLayer, TPose>) {
  type N = Node<TData, TLayer, TPose>;
  const { compose } = scene.composition;
  const composes = composesFrames(scene.composition);
  const scrolls = scrolledFrames(scene) !== undefined;
  const ghostOf = (r: RemovedNode<TPose, N>, pose: TPose, localPose: TPose, parentFrame: ResolvedFrame<TPose>, fade: number, parentUnscrolled = parentFrame): GhostNode<N, TPose> => {
    const framed = composes && definesFrame(r.node);
    const unscrolled = framed ? { pose } : parentUnscrolled;
    const frame = !composes ? null
      : !framed ? parentFrame
      : r.scroll && scrolls && scene.composition.scroll ? { pose: scene.composition.scroll(pose, r.scroll) } : unscrolled;
    const alpha = fade * (r.alpha ?? 1);
    return {
      node: 'data' in r || r.hidden !== undefined ? shownAsRemoved(r as RemovedNode<unknown, { data?: unknown }>) as N : r.node,
      pose,
      localPose,
      dependencyChildren: r.children.map((child) => child.id),
      alpha: alpha === 1 ? undefined : alpha,
      ...(r.path ? { path: r.path, pathPose: r.pose } : {}),
      children: r.children.length === 0 ? NONE : r.children.map((c) => {
        const childFrame = c.node.scrollWithParent === false ? unscrolled : frame;
        return ghostOf(c, childFrame !== null ? compose(childFrame.pose, c.pose) : c.pose, c.pose, frame, fade, unscrolled);
      }),
    };
  };
  return ghostOf;
}

export function useDepartureGhostLayer<TData, TLayer extends string, TPose>(args: {
  scene: Scene<TData, TLayer, TPose>;
  sceneSlot: BuiltSceneSlot<TData, TLayer, TPose>;
  departures: Departures<TPose, Node<TData, TLayer, TPose>>;
  capture?: boolean;
}): RenderLayer<unknown> {
  const sceneRef = useLatest(args.scene);
  const slotRef = useLatest(args.sceneSlot);
  const { scene, departures, capture = true } = args;
  type N = Node<TData, TLayer, TPose>;

  const placed = useMemo(() => {
    const held = new WeakMap<object, Held<N, TPose>>();
    return { get: held.get.bind(held), set: held.set.bind(held) };
  }, []);
  const rungs = useMemo(() => new WeakMap<object, LodPicksByView>(), []);
  useEffect(() => {
    if (!capture) return;
    return scene.onPoseWrite((_writes, removals) => {
      if (removals.length === 0) return;
      const slot = slotRef.current;
      if (slot && !isCustomEntry(slot) && slot.lodState?.snapshotPicks) {
        for (const removal of removals) rungs.set(removal, slot.lodState.snapshotPicks(removedIds(removal)));
      }
      const removed = removedById(removals);
      const tracking = new Set([...removals, ...departures.shown().map(({ removal }) => removal)]);
      for (const removal of tracking) {
        const parent = removal.parent;
        if (parent === null || (!scene.get(parent) && !removed.has(parent))) continue;
        placed.set(removal, heldThrough(scene, parent, removal.node, removed, slot && !isCustomEntry(slot) ? slot : undefined));
      }
    });
  }, [scene, departures, capture, placed, rungs, slotRef]);

  return useMemo<RenderLayer<unknown>>(() => {
    return {
      id: 'departure-ghost',
      label: 'Departing nodes',
      draw: (data, view, dims) => {
        const slot = slotRef.current;
        const leaving = departures.shown();
        if (leaving.length === 0 || !slot || isCustomEntry(slot) || !slot.drawOne) return [];
        const sc = sceneRef.current;
        const { compose } = sc.composition;
        const ghostOf = ghostMaker(sc);
        const poseOf = slotDrawnPoseOf(sc, slot);
        const above = new Map<string, readonly N[]>();
        const batches: Batch<N, TPose>[] = [];
        // What leaves together fades as one group; nodes leaving one after another each carry their own fade.
        const together = leaving.every((d) => d.alpha === leaving[0]!.alpha);
        for (const { removal, pose, alpha } of leaving) {
          const parent = removal.parent !== null && sc.get(removal.parent) ? removal.parent : null;
          // As the scene paints it: nothing under a hidden container still in the scene.
          if (hiddenAtOrAbove(shownGateSource(sc), parent)) continue;
          // A parent that leaves during the glide leaves its child where, and as, it last drew it.
          const held: Held<N, TPose> = parent === null ? placed.get(removal) ?? NOTHING_ABOVE : heldUnder(sc, parent, removal.node, poseOf, slot);
          if (parent !== null) placed.set(removal, held);
          const { frame, levels, containers } = held;
          if (containers.length > 0) above.set(removal.id, containers);
          const last = batches.at(-1);
          const batch = last !== undefined && last.levels.at(-1)?.container === levels.at(-1)?.container ? last : { levels, roots: [] };
          if (batch !== last) batches.push(batch);
          batch.roots.push(ghostOf(removal, frame !== null ? compose(frame.pose, pose) : pose, pose, frame, together ? 1 : clamp01(alpha)));
        }
        const ctx = sceneGhostCtx(sc, slot, { data, view, dpr: dims.dpr }, (root) => above.get(root.id) ?? NONE, (viewId, id) => {
          for (const { removal } of leaving) {
            const pick = rungs.get(removal)?.(viewId, id);
            if (pick !== undefined) return pick;
          }
          return undefined;
        }, () => batches.flatMap((batch) => batch.roots));
        return batches.map(({ levels, roots }): DrawCommand => ({
          kind: 'group', ...(together ? { alpha: clamp01(leaving[0]!.alpha) } : {}),
          children: underDepartureLevels(ghostCommands(roots, slot, ctx), levels, ctx),
        }));
      },
    };
  }, [departures, placed, rungs, sceneRef, slotRef]);
}
