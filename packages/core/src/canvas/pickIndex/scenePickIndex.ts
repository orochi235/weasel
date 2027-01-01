/**
 * The per-scene pick index: a reach tree over every node's broad box
 * (`nodeBroadBox`), tagged by layer, updated from the scene's touched-ids
 * feed. The first pick after a change the feed cannot name walks the scene
 * and only records that state; the next pick to find the scene unchanged
 * builds, so a scene changed that way before every pick never pays for a
 * build, while one edited by ops keeps its index and updates the nodes edited.
 * Nodes it cannot box conservatively hold everything and meet every query.
 */
import { createPart } from '@weasel-js/registry';
import { nodeShapesOf } from 'canvas/shapeTrait/nodeShapeRegistry';
import { createSettledCache, type SettledCache } from '@weasel-js/geom/nd';
import { markerGeneration } from '@weasel-js/stroke';
import { findNodeShape, mayOverflow, nodeShapeEntries } from 'canvas/shapeTrait/NodeShape';
import { inheritedPaintOf, inheritsPaint } from 'core/scene/nodeFields/inheritedPaint';
import { nodeAsShown, nodesAsShown } from 'core/scene/nodeState/nodeAsShown';
import { nodeMemoGeneration } from 'core/scene/nodeState/nodeMemo';
import { outsideGeneration } from 'core/scene/derived/outsideReads';
import { renderRanksOf } from 'core/scene/layers/renderRank';
import { asNodeId } from 'core/scene/types';
import type { PoseDescriptor } from 'core/geometry/poseDescriptor';
import { defaultLabelBounds } from '../nodeDraw/defaultDrawOne';
import { scenePaintedPoseOf } from '../nodeDraw/derivedPath';
import type { PickBroad, PickCandidate } from '../picking/pickWalk';
import { sceneParentsOf, sceneShownPathOf } from '../picking/scenePickReads';
import { createReachTree, type ReachTree } from '../reach/reachTree';
import { BOX_ALL, BOX_NONE, BOX_SOME, type ReachRegion, type ReachSource } from '../reach/reachTypes';
import { nodeBroadBox, type Box2 } from './nodeBroadBox';
import type { AnyScene } from 'core/scene/anyScene';

type Order = readonly PickCandidate<unknown>[];

export interface ScenePickIndex {
  /** The layers holding indexed nodes. */
  readonly layers: readonly (string | undefined)[];
  readonly maxOutsetPx: number;
}

let builds = 0;

/** How many indexes have been built from a whole scene, for tests that pin when one rebuilds. */
export function pickIndexBuildCount(): number {
  return builds;
}

/** Layers past this share one tag, which meets everywhere. */
const TAG_BITS = 30;

/** Past this share of the scene the index costs more than the walk it narrows. */
const MAX_SHARE = 0.5;

function hasCopyingAncestor(parents: Order): boolean {
  return parents.some((p) => typeof p.copiesFromPose === 'function');
}

class PickIndex implements ScenePickIndex {
  /** The largest screen-pixel reach any node's ink has had; it only grows, which only adds candidates. */
  maxOutsetPx = 0;
  /** Whether a node boxed here has had a silhouette that can reach past its pose box, so that it moves with what
   *  its painter reads outside the scene. */
  private overflowing = false;
  /** The nodes in the tree that draw copies. A change that names a removed one takes it out, and one the feed cannot
   *  name empties it, since the tree then boxes every node again. */
  private readonly copiers = new Set<string>();
  private tree: ReachTree | null = null;
  private readonly settle: SettledCache<true> = createSettledCache();
  private bits: { layers: readonly unknown[]; of: Map<string, number> } | null = null;

  constructor(private readonly scene: AnyScene, private readonly descriptor: PoseDescriptor<unknown>) {}

  get layers(): readonly string[] {
    return this.scene.layers.map((l) => l.id);
  }

  tagOf(layer: string): number {
    const { layers } = this.scene;
    if (this.bits?.layers !== layers) this.bits = { layers, of: new Map(layers.map((l, i) => [l.id, Math.min(i, TAG_BITS)])) };
    return this.bits.of.get(layer) ?? TAG_BITS;
  }

  /** Whether any node draws copies, or `undefined` where no tree has boxed them. Ask it after {@link current}. */
  get copies(): boolean | undefined {
    return this.tree === null ? undefined : this.copiers.size > 0;
  }

  /** The tree, current; null while the scene has not held still since a change the feed could not name. */
  current(): ReachTree | null {
    if (this.tree !== null) {
      if (this.tree.ensure(false)) return this.tree;
      this.tree = null;
      this.settle.clear();
    }
    const { scene } = this;
    const key = [
      scene.getVersion(), scene.overrides.getGeneration(), scene.scroll?.getGeneration() ?? 0,
      nodeMemoGeneration(), markerGeneration(), outsideGeneration(),
    ];
    if (this.settle.read(key, () => true) === null) return null;
    builds++;
    const tree = createReachTree(this.source());
    tree.ensure();
    this.tree = tree;
    return tree;
  }

  private source(): ReachSource {
    const { scene, descriptor } = this;
    const poseOf = scenePaintedPoseOf(scene);
    const pathOf = sceneShownPathOf(scene);
    const parentsOf = sceneParentsOf(scene);
    const shapes = nodeShapesOf(scene);
    const box: Box2 = [0, 0, 0, 0];
    let markers = markerGeneration();
    let outside = outsideGeneration();
    // A build asks for a node's box, its tags and its children in turn, and an update for its box and tags: one lookup.
    let heldId: string | null = null;
    let held: ReturnType<AnyScene['get']>;
    const nodeOf = (id: string): ReturnType<AnyScene['get']> => {
      if (id !== heldId) {
        held = scene.get(asNodeId(id));
        heldId = id;
      }
      return held;
    };
    /** Whether nothing is overridden, so a root is shown as it is stored. */
    let bare = false;
    return {
      dim: 2,
      changesSince: (token) => {
        heldId = null;
        bare = scene.overrides.ids().length === 0;
        const changed = scene.changesSince(token);
        // A marker's shape and the faces overflowing text is set in both land outside the scene.
        const landed = this.overflowing && outsideGeneration() !== outside;
        if (markerGeneration() === markers && !landed) {
          this.forgetCopiers(changed.ids);
          return changed;
        }
        markers = markerGeneration();
        outside = outsideGeneration();
        this.copiers.clear();
        return { ...changed, ids: 'unknown', parents: new Set(), structural: true };
      },
      childrenOf: (id) => (id === null ? scene.roots : nodeOf(id)?.children ?? []),
      parentOf: (id) => {
        const node = scene.get(asNodeId(id));
        return node === undefined ? undefined : node.parent;
      },
      ownBox: (id, out, at) => {
        const raw = nodeOf(id);
        if (raw === undefined) return BOX_NONE;
        const stored = bare && raw.parent === null && raw.derivePose === undefined && raw.dependsOn === undefined;
        if (raw.copiesFromPose !== undefined) this.copiers.add(id);
        else if (this.copiers.size > 0) this.copiers.delete(id);
        // Boxed as shown, so a data override that grows a node's ink is met where it is painted.
        const node = (stored ? raw : nodeAsShown(scene.overrides, raw)) as unknown as PickCandidate<unknown>;
        const parents = parentsOf(node);
        // Also hit wherever a copy of it is painted, which its own box does not cover: an ancestor's, or
        // its own where it is drawn in place of its children.
        if (typeof node.copiesFromPose === 'function' || hasCopyingAncestor(parents)) return BOX_ALL;
        if (!this.overflowing && mayOverflow(findNodeShape(node as never, shapes))) this.overflowing = true;
        let outsetPx: number;
        try {
          const inherited = inheritsPaint(node) ? inheritedPaintOf(node, parents) : undefined;
          const at = stored ? raw.pose : poseOf(node as never);
          const path = stored ? undefined : pathOf(node, at);
          if (path === null) return BOX_NONE;
          outsetPx = nodeBroadBox(node, at, path, inherited, descriptor, box, shapes);
        } catch {
          return BOX_ALL;
        }
        // A label the kit lays over a container is painted past its box, and a page whose canvas a worker paints has no
        // record of it. Its size moves with what is read outside the scene, as overflowing text's does.
        if (raw.children !== undefined && raw.children.length > 0) {
          const label = defaultLabelBounds(node as never, stored ? raw.pose : poseOf(node as never), shapes);
          if (label !== null) {
            this.overflowing = true;
            box[0] = Math.min(box[0], label.x);
            box[1] = Math.min(box[1], label.y);
            box[2] = Math.max(box[2], label.x + label.width);
            box[3] = Math.max(box[3], label.y + label.height);
          }
        }
        if (!Number.isFinite(outsetPx) || !box.every(Number.isFinite) || box[0] > box[2] || box[1] > box[3]) return BOX_ALL;
        if (outsetPx > this.maxOutsetPx) this.maxOutsetPx = outsetPx;
        out.set(box, at);
        return BOX_SOME;
      },
      tagsOf: (id) => {
        const node = nodeOf(id);
        return node === undefined ? 0 : 1 << this.tagOf(node.layer);
      },
    };
  }

  /** Take out of {@link copiers} what a change removed from the scene, or everything for a change the feed cannot name. */
  private forgetCopiers(ids: ReadonlySet<string> | 'unknown'): void {
    if (this.copiers.size === 0) return;
    if (ids === 'unknown') {
      this.copiers.clear();
      return;
    }
    for (const id of this.copiers) {
      if (ids.has(id) && this.scene.get(asNodeId(id)) === undefined) this.copiers.delete(id);
    }
  }

  /** The nodes the boxes reach and those named `also`, in render order, or null when that is most of the scene. */
  candidates(tree: ReachTree, broadFor: (layer: string) => PickBroad | null, order: Order, also: readonly string[]): Order | null {
    const regions: (ReachRegion | undefined)[] = [];
    let wanted = 0;
    for (const layer of this.scene.layers) {
      const broad = broadFor(layer.id);
      if (broad === null) continue;
      const bit = this.tagOf(layer.id);
      wanted |= 1 << bit;
      if (bit === TAG_BITS) {
        regions[bit] = undefined;
        continue;
      }
      const { x, y, width, height } = broad.box;
      const k = broad.pxPerWorld;
      const by = this.maxOutsetPx > 0 && k !== undefined ? (k > 0 ? this.maxOutsetPx / k : Infinity) : 0;
      if (by === Infinity) {
        regions[bit] = undefined;
        continue;
      }
      regions[bit] = { box: [x - by, y - by, x + width + by, y + height + by] };
    }
    const rank = renderRanksOf(this.scene.renderOrderNodes());
    const limit = Math.floor(order.length * MAX_SHARE);
    const found: number[] = [];
    let over = false;
    tree.collect({ wanted, regions }, (id) => {
      const at = rank.get(id);
      if (at !== undefined) found.push(at);
      if (found.length <= limit) return true;
      over = true;
      return false;
    });
    if (over) return null;
    if (also.length > 0) {
      const held = new Set(found);
      for (const id of also) {
        const at = rank.get(id);
        if (at !== undefined && !held.has(at)) found.push(at);
      }
    }
    found.sort((a, b) => a - b);
    return found.map((i) => order[i]!);
  }
}

const INDEXES = createPart((_scene: object) => new WeakMap<PoseDescriptor<unknown>, PickIndex>());

function indexOf(scene: AnyScene, descriptor: PoseDescriptor<unknown>): PickIndex {
  const perScene = INDEXES(scene);
  let index = perScene.get(descriptor);
  if (index === undefined) perScene.set(descriptor, (index = new PickIndex(scene, descriptor)));
  // Registers the built-in painters first, which bumps the memo generation.
  nodeShapeEntries(nodeShapesOf(scene));
  return index;
}

/** The index for `scene` read through `descriptor`, or null when this pick walks instead. */
export function scenePickIndex(scene: AnyScene, descriptor: PoseDescriptor<unknown>): ScenePickIndex | null {
  const index = indexOf(scene, descriptor);
  return index.current() === null ? null : index;
}

/** What `PickSource.copies` answers for a scene source whose index {@link indexedCandidates} has just read. */
export function indexedCopies(scene: AnyScene, descriptor: PoseDescriptor<unknown>): boolean | undefined {
  return indexOf(scene, descriptor).copies;
}

/** What `PickSource.candidates` answers for a scene source with an index; the nodes `also` names are among them. */
export function indexedCandidates(
  scene: AnyScene,
  descriptor: PoseDescriptor<unknown>,
  broadFor: (layer: string | undefined) => PickBroad | null | undefined,
  also: readonly string[] = [],
): readonly PickCandidate<unknown>[] | null {
  const index = indexOf(scene, descriptor);
  const tree = index.current();
  if (tree === null) return null;
  const broads = new Map<string, PickBroad | null>();
  for (const layer of index.layers) {
    const broad = broadFor(layer);
    if (broad === undefined) return null;
    if (broad !== null && Number.isNaN(broad.box.x + broad.box.y + broad.box.width + broad.box.height)) return null;
    broads.set(layer, broad);
  }
  const order = nodesAsShown(scene.overrides, scene.renderOrderNodes()) as unknown as Order;
  return index.candidates(tree, (layer) => broads.get(layer) ?? null, order, also);
}
