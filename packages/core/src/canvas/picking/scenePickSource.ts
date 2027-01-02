/** The pick source over a `Scene`: its render order, painted poses and gates,
 *  and, given a descriptor, the pick index that narrows the walk. */
import { nodeShapesOf } from '../shapeTrait/nodeShapeRegistry';
import type { Path, View } from '@weasel-js/geom';
import type { Node, Scene } from 'core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import { asNodeId } from 'core/scene/types';
import { annotationLayerIds } from 'core/scene/layers/annotation';
import { nodeGates } from 'core/scene/nodeState/nodeGates';
import { composesFrames } from 'core/scene/posing/composeFrame';
import { isDocument } from 'core/scene/saving/documentOf';
import { deriveParallaxView, planeMap, type ParallaxOptions, type PlaneMap } from 'core/viewport/parallax';
import type { PoseDescriptor } from 'core/geometry/poseDescriptor';
import { derivedFramePose, resolveDerivedPath, sceneDepLookupAt, scenePaintedPoseOf } from '../nodeDraw/derivedPath';
import { effectivePose } from 'core/scene/posing/effectivePose';
import { indexedCandidates, indexedCopies } from '../pickIndex/scenePickIndex';
import { overOfRecord, overPaintsMeeting } from './overPaintReads';
import type { PickBroad, PickCandidate, PickSource, ViewPickGates } from './pickWalk';
import { derivesPath } from 'core/scene/derived/builtInOutlines';
import { sceneParentsOf, sceneShownPathOf } from './scenePickReads';
import { flagsAsShown, nodeAsShown, nodesAsShown, shownGateSource } from 'core/scene/nodeState/nodeAsShown';

/** How a pick over a scene reads it: the asking view's poses, alpha, layers and camera, and whether to index it. */
export interface ScenePickSourceOptions<TPose> extends ViewPickGates {
  /** Pose lookup, when the caller holds an adapter that already resolves
   *  overrides. Defaults to `effectivePose` against the scene's own. */
  getPose?: (id: string) => TPose;
  /** The asking view's composed alpha — `alphaFor(id)` times override alpha.
   *  Defaults to the override alpha alone, which is all a bare scene knows. */
  alphaOf?: (id: string) => number;
  /** The asking view's answer to "does this scene layer reach the screen",
   *  which is `layerVisibility` and `layerOrder` on top of the scene's own
   *  `visible` flag. Consulted after the scene's flag, never instead of it. */
  layerIsPainted?: (layer: string) => boolean;
  /** Where the asking view paints each layer, when it moves them from the scene's own order. */
  layerRanks?: () => ReadonlyMap<string, number> | null;
  /** The asking view's camera. With it, a layer carrying `parallax` is picked
   *  through its plane; without it, every layer is taken to move with the
   *  camera. */
  camera?: View;
  /** Box every node once per scene change, so a query carrying a `broad` box
   *  visits only the nodes it can hit. `descriptor` must be the one the
   *  query reads poses through. */
  index?: { descriptor: PoseDescriptor<unknown> };
  /** What the asking view drew each node as last frame — see `PickSource.lod`. */
  lod?: PickSource<TPose>['lod'];
}

/** The pick source walking `scene` as the asking view shows it: its layers, overrides, alpha and camera. */
export function scenePickSource<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  opts: ScenePickSourceOptions<TPose> = {},
): PickSource<TPose> {
  const enumerable = typeof scene.overrides?.ids === 'function';
  // Partial scene stand-ins carry only `layers` and `get`, which is all the gates read.
  const gates = nodeGates((enumerable ? shownGateSource(scene) : scene) as never);
  // Pick candidates carry a plain string id; the scene answers them all the same.
  const asShown = <N extends { id: string; data?: unknown }>(node: N): N =>
    (scene.overrides ? nodeAsShown(scene.overrides, node as N & { id: NodeId }) : node);
  const allAsShown = <N extends { id: string; data?: unknown }>(nodes: readonly N[]): readonly N[] =>
    (enumerable ? nodesAsShown(scene.overrides, nodes as readonly (N & { id: NodeId })[]) : nodes.map(asShown));
  const flagsOf = enumerable ? flagsAsShown(scene.overrides) : null;
  const annotations = annotationLayerIds(scene.layers);
  const { getPose, alphaOf, layerIsPainted } = opts;

  // Resolved once per walk rather than once per candidate. Needs enumeration — a
  // partial scene stand-in carrying only `read` falls back to reading per node.
  let faded: Set<string> | null = null;
  if (!alphaOf && enumerable) {
    for (const id of scene.overrides.ids()) {
      const a = scene.overrides.read(id)?.alpha;
      if (a === undefined || a > 0) continue;
      faded ??= new Set();
      faded.add(id);
    }
  }
  const readAlpha = alphaOf
    ?? (enumerable
      ? (faded ? (id: string) => (faded.has(id) ? 0 : 1) : undefined)
      : (id: string) => scene.overrides.read(asNodeId(id))?.alpha ?? 1);

  // A composing strategy makes a node's own pose local, so picking folds the
  // parent chain the same way the render walk does: one definition of both.
  const paintedPoseOf = scenePaintedPoseOf(scene);
  // Snapshotted like `faded`: a source answers one walk.
  const unoverridden = enumerable && scene.overrides.ids().length === 0;
  // What `effectivePose` answers for a node that derives no pose, without its per-node reads.
  const ownPoseOf = composesFrames(scene.composition) ? null
    : unoverridden || isDocument(scene) ? (node: PickCandidate<TPose>) => node.pose
    : (node: PickCandidate<TPose>) => scene.overrides.read(node.id as NodeId)?.pose ?? node.pose;
  const paintedOf = getPose
    ? (node: PickCandidate<TPose>) => getPose(node.id)
    : ownPoseOf === null
      ? (node: PickCandidate<TPose>) => paintedPoseOf(node as never) as TPose
      : (node: PickCandidate<TPose>) =>
        ((node as { derivePose?: unknown }).derivePose === undefined ? ownPoseOf(node) : paintedPoseOf(node as never));
  // A derived path is drawn through its own frame, not the turns its containers add.
  const poseOf = getPose || ownPoseOf !== null ? paintedOf : (node: PickCandidate<TPose>): TPose => {
    const painted = paintedOf(node);
    if ((node as { dependsOn?: unknown }).dependsOn === undefined) return painted;
    if (!unoverridden && scene.overrides.read(node.id as NodeId)?.path !== undefined) return painted;
    // One that derives only its pose, or no path this time, is drawn at its painted pose.
    if (derivedPathOf(node, painted) == null) return painted;
    return derivedFramePose(painted, effectivePose(scene, node as never));
  };

  const shownPathOf = sceneShownPathOf(scene);
  const derivedPathOf = getPose
    ? pathsPosedBy(scene, paintedOf)
    // With no override carrying a path, only a node that derives one shows a computed path.
    : unoverridden
      ? (node: PickCandidate<TPose>, pose?: TPose): Path | null | undefined =>
        (derivesPath(node as never) ? shownPathOf(node, pose) : undefined)
      : shownPathOf;

  const planeOf = opts.camera ? createLayerPlaneLookup(scene.layers, opts.camera) : null;

  /** The camera as `layer` is drawn through it. */
  const viewOf = (layer: string | undefined): View | undefined => {
    const parallax = opts.camera && scene.layers.find((l) => l.id === layer)?.parallax;
    return parallax ? deriveParallaxView(opts.camera!, parallax) : opts.camera;
  };
  const overOf = overOfRecord<TPose>(opts.lod, viewOf);

  // The index boxes nodes at the scene's painted poses; a custom `getPose` must be shown to agree first.
  // A partial stand-in has no versions for it to key on.
  const index = getPose || typeof scene.getVersion !== 'function' ? undefined : opts.index;
  let copies: boolean | undefined;
  return {
    ...(planeOf ? { planeOf } : {}),
    ...(opts.lod ? { lod: opts.lod } : {}),
    ...(overOf ? { overOf } : {}),
    ...(index ? {
      candidates: (broadFor: (layer: string | undefined) => PickBroad | null | undefined) => {
        const found = indexedCandidates(scene as never, index.descriptor, broadFor, overPaintsMeeting(opts.lod, viewOf, scene, broadFor)) as readonly PickCandidate<TPose>[] | null;
        copies = indexedCopies(scene as never, index.descriptor);
        return found === null ? null : allAsShown(found);
      },
      copies: () => copies,
    } : {}),
    ...(opts.layerRanks ? { layerRanks: opts.layerRanks } : {}),
    order: () => allAsShown(scene.renderOrderNodes() as unknown as readonly PickCandidate<TPose>[]),
    derivedPathOf,
    poseOf,
    parentsOf: sceneParentsOf(scene),
    shapes: nodeShapesOf(scene),
    // Absent entirely when nothing is faded, so the walk skips the gate.
    ...(readAlpha ? { alphaOf: readAlpha } : {}),
    isLocked: gates.locked as (node: PickCandidate<TPose>) => boolean,
    isHidden: (flagsOf ? (node: PickCandidate<TPose>) => gates.hidden(flagsOf(node as never)) : gates.hidden) as (node: PickCandidate<TPose>) => boolean,
    ...(annotations.size > 0 || layerIsPainted
      ? {
        layerIsPainted: (layer: string) =>
          !annotations.has(layer) && (layerIsPainted === undefined || layerIsPainted(layer)),
      }
      : {}),
  };
}

/** `(node) => the path it shows`, for a caller that says itself where each node is: an override's, or the one it
 *  derives from its dependencies as `paintedOf` places them, since that is where the renderer draws them. */
function pathsPosedBy<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  paintedOf: (node: PickCandidate<TPose>) => TPose,
): (node: PickCandidate<TPose>) => Path | null | undefined {
  const shownPathOf = sceneShownPathOf(scene);
  const overridePathOf = (node: PickCandidate<TPose>): Path | null | undefined =>
    (scene.overrides?.read(node.id as NodeId)?.path === undefined ? undefined : shownPathOf(node, paintedOf(node)));
  const childrenOf = (id: NodeId): readonly NodeId[] => scene.childrenOf(id);
  // The scene's own dependencies, posed by `paintedOf`, so one adapter answers every field a derivation reads.
  const { lookup: depOf, slot } = sceneDepLookupAt(scene, paintedOf as unknown as (node: Node<TData, TLayer, TPose>) => TPose);
  return (node) => {
    const n = node as unknown as Node<TData, TLayer, TPose>;
    return overridePathOf(node) ?? (derivesPath(n) ? resolveDerivedPath(n, depOf, childrenOf, slot, scene) : undefined);
  };
}

/** Each parallax layer's plane map under `camera`, or null when no layer is a
 *  plane — which keeps the per-layer lookup off the walk entirely. */
export function createLayerPlaneLookup(
  layers: readonly { id: string; parallax?: ParallaxOptions }[] | undefined,
  camera: View,
): ((layer: string) => PlaneMap | null) | null {
  let maps: Map<string, PlaneMap> | null = null;
  for (const l of layers ?? []) {
    if (!l.parallax) continue;
    maps ??= new Map();
    maps.set(l.id, planeMap(camera, l.parallax));
  }
  if (maps === null) return null;
  const found = maps;
  return (layer) => found.get(layer) ?? null;
}
