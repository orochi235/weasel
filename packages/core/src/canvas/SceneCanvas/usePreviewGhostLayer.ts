/**
 * Preview-ghost render layer for `<SceneCanvas>`. Renders in-flight gesture
 * poses on top of the committed scene by reusing the scene slot's `drawOne`.
 * Which ids are displaced (`previewIds`) and where (`previewPose`) comes from
 * the drawing view's preview sources on the draw envelope: that view's
 * in-flight handles. The nodes a handle would add (`previewAdds`) are ghosts
 * like any other, each in its place among the siblings ghosted with it.
 *
 * This replaces the per-tool `drawGhost` fold-in — a single SceneCanvas
 * concern instead of every consumer wiring it.
 */
import { useEffect, useMemo, useReducer } from 'react';
import { useLatest } from '@weasel-js/react';
import type { DrawCommand } from '@weasel-js/renderer';
import type { RenderLayer } from 'core/layers/render';
import { sceneAncestors } from 'core/scene/nodeFields/inheritedPaint';
import { nodeAsShown, shownGateSource, withShownData } from 'core/scene/nodeState/nodeAsShown';
import { hiddenAtOrAbove } from 'core/scene/nodeState/nodeGates';
import type { Node, NodeId, Scene } from 'core/scene/types';
import { flattenPreviews, resolveShownPreviews, type PreviewNode } from 'interactions/actions/previews/resolvePreviews';
import type { Dispatcher } from '@weasel-js/routing';
import { copyLevels, type CopyLevel } from '../bounds/copiesAbove';
import { previewSourcesFrom } from '../nodeDraw/drawEnvelope';
import { ghostCommands, sceneGhostCtx, slotDrawnPoseOf, underCopiesAbove, type GhostNode } from '../previews/ghostTree';
import { isCustomEntry } from '../layers/layerSlots';
import type { BuiltSceneSlot } from './useSceneSlotLayers';

const GHOST_ALPHA = 0.85;
const NONE: readonly never[] = [];

/** `entry` as a ghost, each node with the data the gesture previews it with. */
function ghostOf<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>, entry: PreviewNode<TData, TLayer, TPose>,
): GhostNode<Node<TData, TLayer, TPose>, TPose> {
  const shown = entry.added ? entry.node : nodeAsShown(scene.overrides, entry.node);
  return {
    node: entry.data === shown.data ? shown : withShownData(shown, entry.data),
    pose: entry.pose,
    localPose: entry.localPose,
    dependencyChildren: entry.dependencyChildren,
    children: entry.children.length === 0 ? NONE : entry.children.map((c) => ghostOf(scene, c)),
  };
}

/** Roots drawn in one walk: those the same containers draw copies of, or those none does. */
interface Batch<TNode, TPose> { levels: readonly CopyLevel[]; roots: GhostNode<TNode, TPose>[] }

/** `roots` in batches. A root under a hidden container still in the scene is left out, as the scene leaves it out. */
function batchesOf<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  roots: readonly PreviewNode<TData, TLayer, TPose>[],
  poseOf: (node: Node<TData, TLayer, TPose>) => TPose,
): Batch<Node<TData, TLayer, TPose>, TPose>[] {
  type B = Batch<Node<TData, TLayer, TPose>, TPose>;
  const loose: B = { levels: NONE, roots: [] };
  /** Per container, the batch what is under it goes in, or null where it is hidden. */
  let sites: Map<NodeId, B | null> | undefined;
  for (const root of roots) {
    const parent = root.node.parent ?? null;
    let batch: B | null | undefined = loose;
    if (parent !== null) {
      batch = (sites ??= new Map()).get(parent);
      if (batch === undefined) {
        const levels = hiddenAtOrAbove(shownGateSource(scene), parent) ? null : copyLevels(scene, parent, poseOf);
        const nearest = levels?.at(-1)?.container;
        batch = levels === null ? null : nearest === undefined ? loose : sites.get(nearest) ?? { levels, roots: [] };
        sites.set(parent, batch);
        if (nearest !== undefined) sites.set(nearest, batch);
      }
    }
    batch?.roots.push(ghostOf(scene, root));
  }
  const batches = loose.roots.length > 0 ? [loose] : [];
  if (sites !== undefined) for (const batch of new Set(sites.values())) if (batch !== null && batch !== loose) batches.push(batch);
  return batches;
}

/** The layer painting an ongoing action's preview ghosts, repainted on every dispatcher pump. */
export function usePreviewGhostLayer<TData, TLayer extends string, TPose>(args: {
  scene: Scene<TData, TLayer, TPose>;
  sceneSlot: BuiltSceneSlot<TData, TLayer, TPose>;
  /**
   * The surface's dispatcher, subscribed to only so a pump repaints — preview
   * poses mutate silently inside handles otherwise. What gets *painted* is the
   * drawing view's own `getPreviewSources()`, off the draw envelope.
   */
  dispatcher?: Dispatcher | null;
}): RenderLayer<unknown> {
  const { scene, sceneSlot, dispatcher } = args;

  // Refs let the layer body read the last committed scene/slot without
  // re-creating the layer on every host render.
  const sceneRef = useLatest(scene);
  const sceneSlotRef = useLatest(sceneSlot);

  // Subscribe to dispatcher state changes so the canvas re-renders on every
  // ongoing-action pump (preview poses mutate silently inside handles
  // otherwise — single-frame ghost stuck on the start pose).
  const [, forceRerender] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (!dispatcher) return;
    const unsub = dispatcher.subscribe(forceRerender);
    return unsub;
  }, [dispatcher]);

  return useMemo<RenderLayer<unknown>>(() => ({
    id: 'preview-ghost',
    label: 'Preview ghost',
    draw: (data, view, dims) => {
      const slot = sceneSlotRef.current;
      if (!slot || isCustomEntry(slot) || !slot.drawOne) return [];
      // Whose gesture this frame is showing belongs to the view being drawn,
      // not to the surface that built the layer.
      const sources = previewSourcesFrom(data);
      const sc = sceneRef.current;
      const roots = resolveShownPreviews(sources, sc, slot.sourceToPose ?? slot.toPose);
      if (roots.length === 0) return [];

      const poseOf = slotDrawnPoseOf(sc, slot);
      const anySettled = roots.some((r) => r.opaque);
      const ghostBatches = batchesOf(sc, anySettled ? roots.filter((r) => !r.opaque) : roots, poseOf);
      const settledBatches = anySettled ? batchesOf(sc, roots.filter((r) => r.opaque), poseOf) : [];
      // A root's containers are read as previewed too, where one is.
      let previewed: Map<string, TData> | undefined;
      const ctx = sceneGhostCtx(sc, slot, { data, view, dpr: dims.dpr }, function* (root) {
        previewed ??= new Map(flattenPreviews(roots).map((e) => [e.id as string, e.data]));
        for (const n of sceneAncestors((id: never) => sc.get(id), root)) {
          yield previewed.has(n.id) ? { kind: n.kind, data: previewed.get(n.id) } : nodeAsShown(sc.overrides, n);
        }
      }, undefined, () => ghostBatches.concat(settledBatches).flatMap((batch) => batch.roots));
      const draw = (batches: typeof ghostBatches): DrawCommand[] => {
        const out: DrawCommand[] = [];
        for (const b of batches) out.push(...underCopiesAbove(ghostCommands(b.roots, slot, ctx), b.levels, ctx));
        return out;
      };
      const ghosted = draw(ghostBatches);
      const settled = draw(settledBatches);
      if (ghosted.length === 0 && settled.length === 0) return [];
      // World-space commands; drawLayers wraps in viewToMat3 automatically.
      const out: DrawCommand[] = [];
      if (settled.length > 0) out.push({ kind: 'group', children: settled });
      if (ghosted.length > 0) out.push({ kind: 'group', alpha: slot.ghostAlpha ?? GHOST_ALPHA, children: ghosted });
      return out;
    },
  }), [sceneRef, sceneSlotRef]);
}
