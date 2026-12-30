/**
 * The render-time visibility index: a reach tree over where each node's paint
 * can reach, which `buildSceneTree` asks which children of a container can
 * paint in the view, so a subtree that cannot is never walked.
 *
 * Boxes come from the same `paintBounds` the cull reads, at the node's drawn
 * pose. A screen-sized stroke widens a box as the view zooms out, so boxes are
 * taken at the view's scale rounded down to a power of two, which holds every
 * scale up to the next one; crossing one builds a tree for the new octave.
 */
import { createPart } from '@weasel-js/registry';
import { poseFrameOf, type Affine, type Rect } from '@weasel-js/geom';
import { markerGeneration } from '@weasel-js/stroke';
import type { View } from 'core/viewport/view';
import type { Node, Scene } from 'core/scene/types';
import { asNodeId } from 'core/scene/types';
import { nodeAsShown, shownLookup } from 'core/scene/nodeAsShown';
import { drawnPoseOf } from 'core/scene/outputGrid';
import { scenePaintedPoseOf } from '../derivedPath';
import { defaultPaintBounds, defaultReachBounds } from '../defaultDrawOne';
import type { PaintBoundsFn } from '../paintCull';
import { ownCopiesOf, type CopyBearing } from '../copiesAbove';
import { sceneCullPaintBounds } from '../sceneSlotWiring';
import { effectiveShapes, nodeShapesOf } from '../nodeShapeRegistry';
import { rungsNodeCanShow } from '../lod/lodWalk';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import type { SubtreeCullFor } from '../buildSceneTree';
import { affineImage, writeBounds } from './boxes2d';
import { createReachTree, type ReachTree } from './reachTree';
import { layerPlanes } from './planeCrossings';
import { BOX_ALL, BOX_NONE, BOX_SOME, type BoxImage, type BoxKind, type ReachQuery, type ReachRegion, type ReachSource } from './reachTypes';

type AnyNode = Node<unknown, string, unknown>;
type AnyScene = Scene<unknown, string, unknown>;
type ToPose = (node: AnyNode) => unknown;

/** Layers past this share one tag, which meets everywhere. */
const TAG_BITS = 30;

/** A tag bit per layer, `layers` first in their order and any other as first asked, kept for the life of what the
 *  bits tag: a node's tags then still name its layer after the stack changes. Layers past the last bit share it,
 *  and are not remembered, so the map holds at most one entry per bit however many layers come and go. */
export function createLayerTags(layers: readonly { id: string }[]): (layer: string) => number {
  const bits = new Map<string, number>();
  const tagOf = (layer: string): number => {
    let bit = bits.get(layer);
    if (bit === undefined) {
      if (bits.size >= TAG_BITS) return TAG_BITS;
      bits.set(layer, (bit = bits.size));
    }
    return bit;
  };
  for (const l of layers) tagOf(l.id);
  return tagOf;
}

/** Trees kept per index, one per zoom octave a view of it is drawn at. */
const OCTAVES_KEPT = 3;

/** Nodes below which a scene is walked whole: the walk costs less than asking the index, measured on the
 *  visibility bench (`tests/perf/scene/visibility.bench.ts`). */
export const PRUNE_FROM_NODES = 512;

/** Screen pixels a region is widened by, past the rounding between it and the exact cull. */
const SLACK_PX = 1;

/** A view's scale rounded down to a power of two, keeping its sign. */
function octave(s: number): number {
  const a = Math.abs(s);
  if (!(a > 0) || !Number.isFinite(a)) return s;
  return Math.sign(s) * 2 ** Math.floor(Math.log2(a));
}

/** The world box `rect`'s screen pixels show under `v`. */
function worldRegion(v: View, rect: Rect): ReachRegion {
  const ax = rect.x / v.scale.x + v.x, bx = (rect.x + rect.width) / v.scale.x + v.x;
  const ay = rect.y / v.scale.y + v.y, by = (rect.y + rect.height) / v.scale.y + v.y;
  const px = SLACK_PX / Math.abs(v.scale.x), py = SLACK_PX / Math.abs(v.scale.y);
  return { box: [Math.min(ax, bx) - px, Math.min(ay, by) - py, Math.max(ax, bx) + px, Math.max(ay, by) + py] };
}

/** Whether boxes taken at `coarse` hold for views at `fine`: every layer's scale no larger, of the same sign. */
function holdsFor(coarse: ReadonlyMap<string, View>, fine: ReadonlyMap<string, View>): boolean {
  for (const [id, f] of fine) {
    const c = coarse.get(id);
    if (!c) return false;
    for (const k of ['x', 'y'] as const) {
      if (Math.sign(c.scale[k]) !== Math.sign(f.scale[k]) || Math.abs(c.scale[k]) > Math.abs(f.scale[k])) return false;
    }
  }
  return true;
}

class SceneVisibility {
  private readonly trees = new Map<string, { tree: ReachTree; octaves: ReadonlyMap<string, View> }>();

  constructor(
    private readonly scene: AnyScene,
    private readonly paintBounds: PaintBoundsFn<AnyNode, unknown>,
    private readonly toPose: ToPose | undefined,
  ) {
    this.tagOf = createLayerTags(scene.layers);
  }

  /** The tag bit of `layer`, for every tree this index keeps. */
  readonly tagOf: (layer: string) => number;

  private wasted = 0;

  /** Whether a draw made once should prune by this index: it holds a tree, or such draws have by now walked past half the
   *  scene's worth of nodes they did not paint, which is about what a build costs. So one page alone is walked, the
   *  pages after it are not, and a scene that fits its page never pays for an index. */
  servesOnce(): boolean {
    return this.trees.size > 0 || this.wasted * 2 >= this.scene.nodes.size;
  }

  /** Count a draw made once that painted `painted` nodes of the whole scene. */
  noteWalk(painted: number): void {
    if (this.trees.size === 0) this.wasted += Math.max(0, this.scene.nodes.size - painted);
  }

  /** The tree for views at these octaves, built when first asked for. With `coarser`, a kept tree at
   *  coarser octaves stands in rather than building one: its boxes are wider, so it prunes less but
   *  never wrongly. */
  treeFor(key: string, octaves: ReadonlyMap<string, View>, coarser = false): ReachTree {
    let kept = this.trees.get(key);
    if (kept === undefined && coarser) {
      for (const [k, t] of this.trees) if (holdsFor(t.octaves, octaves)) [key, kept] = [k, t];
    }
    if (kept !== undefined) {
      this.trees.delete(key);
      this.trees.set(key, kept);
      return kept.tree;
    }
    const tree = createReachTree(this.source(octaves));
    this.trees.set(key, { tree, octaves });
    if (this.trees.size > OCTAVES_KEPT) this.trees.delete(this.trees.keys().next().value!);
    return tree;
  }

  private source(octaves: ReadonlyMap<string, View>): ReachSource {
    return sceneReachSource(this.scene, this.paintBounds, this.toPose, octaves, this.tagOf, { crossPlaneCopies: true });
  }


}

/** A reach source over `scene`'s paint boxes, by `paintBounds` at each layer's view in `octaves`, its nodes tagged by
 *  `tagOf` their layer. With `crossPlaneCopies`, a container that draws copies of a descendant on another parallax
 *  plane reaches everywhere: the walk conjugates such a copy by the camera's plane map, so its image moves with the
 *  camera and no box kept across cameras holds it. A tiled layer draws any such node live, so its sources leave it off. */
export function sceneReachSource(
  scene: AnyScene, paintBounds: PaintBoundsFn<AnyNode, unknown>, toPose: ToPose | undefined,
  octaves: ReadonlyMap<string, View>, tagOf: (layer: string) => number,
  { crossPlaneCopies = false }: { crossPlaneCopies?: boolean } = {},
): ReachSource {
  const otherPlanes = crossPlaneCopies ? otherPlaneTags(scene, tagOf) : null;
  const reachBounds = paintBounds === defaultPaintBounds ? defaultReachBounds : paintBounds;
  const bounds = sceneCullPaintBounds(scene, reachBounds, shownLookup(scene), toPose);
  const painted = scenePaintedPoseOf(scene, toPose as never) as (node: AnyNode) => unknown;
  const drawnAt = drawnPoseOf(scene);
  const fallback = octaves.values().next().value as View | undefined;
  // Each view as `bounds` is handed it, noting a read of its origin: a box taken from the origin holds only for the
  // view it was taken at, and the tree is kept across pans.
  let originRead = false;
  const probes = new Map<View, View>();
  const probeOf = (v: View): View => {
    let p = probes.get(v);
    if (p === undefined) {
      p = {
        get x() { originRead = true; return v.x; },
        get y() { originRead = true; return v.y; },
        scale: v.scale,
      };
      probes.set(v, p);
    }
    return p;
  };
  // The node `ownBox` is boxing, read by `boundsAt` for each of its rungs.
  let asked: AnyNode | undefined;
  let askedPose: unknown;
  let askedView: View | undefined;
  const boundsAt = (rung: string | undefined): Bounds | null => {
    try {
      return bounds(asked!, askedPose, askedView!, rung === undefined ? undefined : { rung });
    } catch {
      return null;
    }
  };
  let markers = markerGeneration();
  // Where the walk draws a node, so a copy computed from its pose is boxed where it is painted.
  const drawnAtPose = (node: AnyNode): unknown => {
    const pose = painted(node);
    return drawnAt ? drawnAt(nodeAsShown(scene.overrides, node), pose) : pose;
  };
  return {
    dim: 2,
    changesSince: (token) => {
      const changed = scene.changesSince(token);
      // A layer's parallax changing names no node; every copy is asked again after it.
      if (changed.ids === 'unknown') otherPlanes?.reset();
      // A marker's shape lands outside the scene, and moves every box that draws one.
      if (markerGeneration() === markers) return changed;
      markers = markerGeneration();
      return { ...changed, ids: 'unknown', parents: new Set(), structural: true };
    },
    childrenOf: (id) => (id === null ? scene.roots : scene.get(asNodeId(id))?.children ?? []),
    parentOf: (id) => {
      const node = scene.get(asNodeId(id));
      return node === undefined ? undefined : node.parent;
    },
    ownBox: (id, out, at) => {
      const node = scene.get(asNodeId(id));
      if (node === undefined) return BOX_NONE;
      const drawn = drawnAtPose(node);
      const view = octaves.get(node.layer) ?? fallback;
      if (view === undefined) return BOX_ALL;
      originRead = false;
      asked = node;
      askedPose = drawn;
      askedView = probeOf(view);
      const rungs = rungsNodeCanShow(node, effectiveShapes(nodeShapesOf(scene)));
      const kind = rungs === null ? writeBounds(boundsAt(undefined), poseFrameOf(drawn), out, at)
        : overRungs(rungs, poseFrameOf(drawn), out, at, boundsAt);
      // Bounds that read where the view is are unbounded here; the exact per-frame cull, handed the real view, judges them.
      if (originRead) {
        probes.delete(view);
        return BOX_ALL;
      }
      return kind === BOX_SOME && node.consumesChildren !== true ? withStandIns(ownCopiesOf(node as CopyBearing<unknown>, drawn), out, at) : kind;
    },
    tagsOf: (id) => {
      const node = scene.get(asNodeId(id));
      return node === undefined ? 0 : 1 << tagOf(node.layer);
    },
    imagesOf: (id, childTags = 0) => {
      const node = scene.get(asNodeId(id));
      if (node?.copiesFromPose === undefined) return null;
      const copies = ownCopiesOf(node as CopyBearing<unknown>, drawnAtPose(node));
      if (copies.length === 0) return null;
      if (otherPlanes !== null && (childTags & otherPlanes.of(node.layer)) !== 0) return [UNBOUNDED_IMAGE];
      return copies.map(affineImage);
    },
  };
}

/** The box at `out[at…]` holding what a node paints at every rung of `rungs`, each taken
 *  through `frame`: a rung that paints nothing adds nothing, and one `boundsAt` cannot bound makes the node unbounded.
 *  The render walk picks a rung after the index has pruned, and exempts a coarser one from its exact cull, so the
 *  index has to hold them all. */
function overRungs(
  rungs: readonly string[], frame: Affine | null, out: Float64Array, at: number,
  boundsAt: (rung: string | undefined) => Bounds | null,
): BoxKind {
  let some = false;
  const one = RUNG_BOX;
  for (let i = 0; i < rungs.length; i++) {
    const rung = rungs[i]!;
    if (rung === 'none' || rungs.indexOf(rung) < i) continue;
    const kind = writeBounds(boundsAt(rung === 'full' ? undefined : rung), frame, one, 0);
    if (kind === BOX_ALL) return BOX_ALL;
    if (kind !== BOX_SOME) continue;
    for (const k of [0, 1]) {
      out[at + k] = some ? Math.min(out[at + k]!, one[k]!) : one[k]!;
      out[at + 2 + k] = some ? Math.max(out[at + 2 + k]!, one[2 + k]!) : one[2 + k]!;
    }
    some = true;
  }
  return some ? BOX_SOME : BOX_NONE;
}

const RUNG_BOX = new Float64Array(4);

/** An image no finite box holds. */
const UNBOUNDED_IMAGE: BoxImage = () => BOX_ALL;

/** Per layer, the tags of the layers on another parallax plane than it, read again after `reset`: none while no layer
 *  is a plane, and the shared overflow tag, and any tag no layer now holds, whenever one is. */
function otherPlaneTags(scene: AnyScene, tagOf: (layer: string) => number): { of(layer: string): number; reset(): void } {
  let masks: Map<string, number> | null = null;
  return {
    of(layer) {
      if (masks === null) {
        masks = new Map();
        const planes = layerPlanes(scene.layers);
        if (planes !== null) {
          let held = 0;
          for (const l of scene.layers) held |= 1 << tagOf(l.id);
          const stray = ~held | (1 << TAG_BITS);
          for (const l of scene.layers) {
            let mask = stray;
            for (const m of scene.layers) if (planes.get(m.id) !== planes.get(l.id)) mask |= 1 << tagOf(m.id);
            masks.set(l.id, mask & ~(tagOf(l.id) < TAG_BITS ? 1 << tagOf(l.id) : 0));
          }
        }
      }
      return masks.get(layer) ?? (masks.size === 0 ? 0 : ~0);
    },
    reset() { masks = null; },
  };
}

/** The box at `out[at…]` grown to hold each of `copies` of it. A rung that skips a container's children draws its own
 *  box in each copy in their place, and the box is taken before any rung is chosen. */
function withStandIns(copies: readonly Affine[], out: Float64Array, at: number): BoxKind {
  if (copies.length === 0) return BOX_SOME;
  const own = out.slice(at, at + 4);
  const image = new Float64Array(4);
  for (const m of copies) {
    if (affineImage(m)(own, 0, image, 0) === BOX_ALL) return BOX_ALL;
    for (const k of [0, 1]) {
      out[at + k] = Math.min(out[at + k]!, image[k]!);
      out[at + 2 + k] = Math.max(out[at + 2 + k]!, image[2 + k]!);
    }
  }
  return BOX_SOME;
}

/** How many `paintBounds` / `toPose` pairs a scene keeps an index for, the least recently used dropped past it.
 *  An inline function is a new pair on every render. */
const INDEXES_KEPT = 4;

interface Kept { paintBounds: PaintBoundsFn<AnyNode, unknown>; toPose: ToPose | undefined; index: SceneVisibility }

const INDEXES = createPart((_scene: object): Kept[] => []);

/** The visibility index of `scene` boxed by `paintBounds`, one per pair. */
function visibilityOf(scene: AnyScene, paintBounds: PaintBoundsFn<AnyNode, unknown>, toPose?: ToPose): SceneVisibility {
  const kept = INDEXES(scene);
  const at = kept.findIndex((k) => k.paintBounds === paintBounds && k.toPose === toPose);
  const entry = at >= 0 ? kept.splice(at, 1)[0]! : { paintBounds, toPose, index: new SceneVisibility(scene, paintBounds, toPose) };
  kept.unshift(entry);
  if (kept.length > INDEXES_KEPT) kept.length = INDEXES_KEPT;
  return entry.index;
}

/** Test seam: how many visibility indexes `scene` holds. Not re-exported. */
export function __visibilityIndexCountForTest(scene: object): number {
  return INDEXES(scene).length;
}

/** Record what a region render painted of `scene`, for {@link sceneSubtreeCull}'s `once` to weigh an index by. */
export function noteOnceWalk<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>, paintBounds: PaintBoundsFn<Node<TData, TLayer, TPose>, TPose>, painted: number,
): void {
  if (!enabled || scene.nodes.size < PRUNE_FROM_NODES) return;
  visibilityOf(scene as AnyScene, paintBounds as PaintBoundsFn<AnyNode, unknown>).noteWalk(painted);
}

let enabled = true;

/** Test seam: run `fn` with nothing pruned, for a reference to hold a pruned walk against. Not re-exported. */
export function __withoutSubtreeCullForTest<T>(fn: () => T): T {
  enabled = false;
  try {
    return fn();
  } finally {
    enabled = true;
  }
}

/**
 * What `buildSceneTree` prunes by for `scene` drawn into `rect` (screen pixels):
 * the children of each container whose paint, by `paintBounds`, can reach the
 * view of one of the layers the walk draws. `paintBounds` is the slot's own,
 * before the scene's wrapping; `toPose` the slot's. With `coarser`, as for a tile
 * bake, which is drawn once, a tree kept at a coarser zoom serves rather than
 * a new one being built. With `once`, as for a region render, the same, and it
 * is not pruned at all until such draws have walked past enough to pay for an index ({@link noteOnceWalk}).
 */
export function sceneSubtreeCull<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  paintBounds: PaintBoundsFn<Node<TData, TLayer, TPose>, TPose>,
  rect: Rect,
  toPose?: (node: Node<TData, TLayer, TPose>) => TPose,
  { coarser = false, once = false }: { coarser?: boolean; once?: boolean } = {},
): SubtreeCullFor | undefined {
  if (!enabled || scene.nodes.size < PRUNE_FROM_NODES) return undefined;
  const index = visibilityOf(scene as AnyScene, paintBounds as PaintBoundsFn<AnyNode, unknown>, toPose as ToPose | undefined);
  if (once && !index.servesOnce()) return undefined;
  return (viewOf, wanted) => {
    const octaves = new Map<string, View>();
    // Each layer's octave under its own id: the same scales over reordered layers box each layer differently.
    const keys: (string | number)[] = [];
    for (const l of scene.layers) {
      const v = viewOf(l.id);
      const sx = octave(v.scale.x), sy = octave(v.scale.y);
      octaves.set(l.id, { x: v.x, y: v.y, scale: { x: sx, y: sy } });
      keys.push(l.id, sx, sy);
    }
    const tree = index.treeFor(keys.join('\u0000'), octaves, coarser || once);
    tree.ensure();
    const regions: (ReachRegion | undefined)[] = [];
    let bits = 0;
    for (const layer of wanted) {
      const bit = index.tagOf(layer);
      bits |= 1 << bit;
      if (bit < TAG_BITS) regions[bit] = worldRegion(viewOf(layer), rect);
    }
    const q: ReachQuery = { wanted: bits, regions };
    return (parent, children) => tree.childrenMeeting(parent, children, q);
  };
}
