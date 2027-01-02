import type { Scale2 } from '@weasel-js/geom';
import { unionAabb } from 'core/geometry/unionBounds';
import { DRAWS_CHILDREN, DRAWS_SELF, drawnParts, type DrawnParts } from 'core/scene/nodeFields/drawnParts';
import { flagsAsShown, shownGateSource } from 'core/scene/nodeState/nodeAsShown';
import { hiddenLayerIds, partsGate, type GateSource } from 'core/scene/nodeState/nodeGates';
import type { Node, NodeId, Scene } from 'core/scene/types';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import type { PlaneMap } from 'core/viewport/parallax';
import { carryEach, carryThrough, copiesMixAxes, ContentLevels, cutEach, mayClip, type ClipLevel } from './contentLevels';

export { carriedBounds } from './contentLevels';

/** What {@link sceneContentBounds} counts. */
export interface ContentBoundsOptions {
  /** Box only what these nodes draw, in every copy the containers above them draw. Default: the roots. */
  of?: readonly NodeId[];
  /** Which layers count. Default: those the scene shows. `boxOf` leaves the same ones out of a container's box. */
  layerDraws?: (layer: string) => boolean;
  /** What a container's children cover, with nothing of its own and no clip, on the layers that count: `contentBoxes`
   *  answers it beside `boxOf`. Default: the union of `boxOf` over them. */
  childrenBoxOf?: (id: NodeId) => Bounds | null;
  /**
   * A container's box apart from what its children cover, or null for nothing: `contentBoxes` answers it beside `boxOf`.
   * Asked only where a clip is, of a container that clips, is clipped or holds one that clips. `clips` is true for one
   * that clips its children, whose box counts only where it paints something.
   *
   * Default: what a container draws itself cannot be told from what it holds, so the whole of its `boxOf` counts, what
   * its clip cuts away included. That box is never too small. A canvas given a `geometry.boundsOf` is read so.
   */
  ownBoxOf?: (id: NodeId, clips: boolean) => Bounds | null;
  /** `false` counts what clips cut away too: a box that holds the answer and takes less to work out, for a reader that can
   *  often stop at it. Default `true`. */
  clips?: boolean;
  /** View scale, which a clip outlining `{ px }` text is laid out at. Default 1. */
  scale?: number | Scale2;
  /** The plane a layer is drawn through, where `boxOf` answers in the camera's world rather than the layer's: a clip and
   *  a copy are carried there from the world they are made in. Default: no layer is a plane. */
  planeOf?: ((layer: string) => PlaneMap | null) | null;
}

/**
 * The world box everything `scene` draws covers: each shown root's box, and
 * the box of each shown container's children carried through every copy it
 * draws of them, so a group drawing copies (`copiesFromPose`, a symmetry
 * group's say) is framed with all of them. `null` when nothing is drawn. What zoom-to-fit and a
 * minimap frame. `opts.of` asks it of some nodes instead, which is what a selection's export frames.
 *
 * `boxOf` answers a node's world box, everything under it included and no copies or clips, or null
 * for a node that draws nothing. `poseOf` is the pose a container's copies and clip are
 * computed from, the one it is painted at; default its stored pose. Copies are
 * 2D affines, so this is the box in the scene's plane.
 *
 * What a container's clip (`clipFromPose`, `clip`) cuts away does not count, given `opts.ownBoxOf`; a clip that is not a
 * rectangle cuts by its box, so the answer can be larger than what is drawn and never smaller.
 *
 * Where nested containers' copies compose to more than 4,096, the box is carried one container at a time, which can
 * only answer a larger one.
 */
export function sceneContentBounds<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  boxOf: (id: NodeId) => Bounds | null,
  poseOf?: (node: Node<TData, TLayer, TPose>) => TPose,
  opts: ContentBoundsOptions = {},
): Bounds | null {
  const draws = opts.layerDraws ?? shownLayers(scene);
  const flagsOf = flagsAsShown(scene.overrides);
  const gate = partsGate(shownGateSource(scene), draws);
  const partsOf = (node: Node<TData, TLayer, TPose>): DrawnParts => gate(flagsOf ? flagsOf(node) : node);
  const levels = new ContentLevels(scene, poseOf, opts);
  const fold = new ContentFold(scene, levels, boxOf, draws, flagsOf ?? itself, opts);
  const parts: Boxes = [];

  if (opts.of === undefined) {
    for (const node of scene.nodes.values()) {
      if ((node.copiesFromPose || mayClip(node)) && (partsOf(node) & DRAWS_CHILDREN) !== 0) fold.note(node);
    }
    for (const id of scene.roots) {
      const node = scene.get(id);
      if (node) fold.boxes(node, partsOf(node), false, parts);
    }
    fold.addCopiesUnder(null, parts);
    return unionAabb(parts);
  }
  /** The clips nodes asked of are under, what those nodes draw held at each. */
  let clips: ClipLevel[] | null = null;
  for (const id of opts.of) {
    const node = scene.get(id);
    if (!node) continue;
    const own = partsOf(node);
    const above = levels.of(node.parent);
    const clip = above === null ? null : above.clip;
    let out = parts;
    if (clip !== null) {
      if (clip.held === null) { clip.held = []; (clips ??= []).push(clip); }
      out = clip.held;
    }
    if ((own & DRAWS_CHILDREN) !== 0) fold.noteUnder(node);
    const from = out.length;
    fold.boxes(node, own, clip !== null, out);
    if (above !== null && above.places > 1) {
      if (clip !== null) carryEach(out.slice(from), above, out);
      else for (const b of out.slice(from)) if (b) carryThrough(b, above, out);
    }
    fold.addCopiesUnder(clip, out);
  }
  if (clips !== null) for (const clip of clips) cutOut(clip, parts);
  return unionAabb(parts);
}

type Boxes = (Bounds | null)[];

const itself = <T>(node: T): T => node;

function shownLayers(scene: GateSource): (layer: string) => boolean {
  const hidden = hiddenLayerIds(scene);
  return (layer) => hidden === null || !hidden.has(layer);
}

/** Add to `out` what is left of what `innermost` holds, once it and each clip above it has cut it, everywhere it is drawn. */
function cutOut(innermost: ClipLevel, out: Boxes): void {
  let boxes: Boxes = innermost.held!;
  for (let clip: ClipLevel | null = innermost; clip !== null; clip = clip.outside?.clip ?? null) {
    const left: Boxes = cutEach(boxes, clip.box);
    if (clip.outside !== null) carryEach(left.slice(), clip.outside, left);
    boxes = left;
  }
  for (const b of boxes) out.push(b);
}

/**
 * Boxes what nodes draw, each in the frame of the nearest clip above it, as {@link ContentLevels} holds them. Under a
 * clip (`cut`) each node is boxed by itself, so that each is cut by itself. {@link note} has to have met the containers
 * at and under a node before it is boxed.
 */
class ContentFold<TData, TLayer extends string, TPose> {
  /** The containers met that draw copies and are under no clip. A clip holds those under it. */
  copiers: Node<TData, TLayer, TPose>[] | null = null;
  /** The containers met that clip, and everything above them. */
  private clipping: Set<NodeId> | null = null;

  constructor(
    private readonly scene: Scene<TData, TLayer, TPose>,
    private readonly levels: ContentLevels<TData, TLayer, TPose>,
    private readonly boxOf: (id: NodeId) => Bounds | null,
    private readonly draws: (layer: string) => boolean,
    private readonly flagsOf: (node: Node<TData, TLayer, TPose>) => Node<TData, TLayer, TPose>,
    private readonly opts: Pick<ContentBoundsOptions, 'childrenBoxOf' | 'ownBoxOf' | 'layerDraws'>,
  ) {}

  /** Take in a container that draws its children. */
  note(node: Node<TData, TLayer, TPose>): void {
    if (node.copiesFromPose) ((this.levels.of(node.parent)?.clip ?? this).copiers ??= []).push(node);
    if (this.clipOf(node) !== null) {
      this.clipping ??= new Set();
      for (let id: NodeId | null = node.id; id !== null && !this.clipping.has(id); id = this.scene.get(id)?.parent ?? null) this.clipping.add(id);
    }
  }

  /** {@link note} for every container at or under one that draws its children. */
  noteUnder(node: Node<TData, TLayer, TPose>): void {
    const pending = [node];
    while (pending.length > 0) {
      const current = pending.pop()!;
      if (current.copiesFromPose || mayClip(current)) this.note(current);
      const children = this.scene.childrenOf(current.id);
      for (let i = children.length - 1; i >= 0; i--) {
        const child = this.scene.get(children[i]!);
        if (child && (drawnParts(this.flagsOf(child), true) & DRAWS_CHILDREN) !== 0) pending.push(child);
      }
    }
  }

  /** The boxes of what a node with `own` parts draws as authored: its own, or its children's where only they draw. */
  boxes(node: Node<TData, TLayer, TPose>, own: DrawnParts, cut: boolean, out: Boxes): void {
    if ((own & DRAWS_SELF) === 0) {
      if ((own & DRAWS_CHILDREN) !== 0) this.boxesUnder(node, cut, out);
    } else if (this.opts.ownBoxOf && (own & DRAWS_CHILDREN) !== 0 && (cut || this.opts.layerDraws || this.clipsUnder(node.id))) {
      out.push(this.opts.ownBoxOf(node.id, this.clipOf(node) !== null));
      this.boxesUnder(node, cut, out);
    } else {
      out.push(this.boxOf(node.id));
      if (!this.opts.ownBoxOf && (own & DRAWS_CHILDREN) !== 0 && this.clipsUnder(node.id)) {
        this.boxesUnder(node, cut, out);
      }
    }
  }

  /** The copies drawn by the containers met whose nearest clip above is `clip`, which are then let go. */
  addCopiesUnder(clip: ClipLevel | null, out: Boxes): void {
    const at = clip ?? this;
    const met = at.copiers as Node<TData, TLayer, TPose>[] | null;
    if (met === null) return;
    at.copiers = null;
    for (const node of met) this.addCopies(node, clip !== null, out);
  }

  private clipOf(node: Node<TData, TLayer, TPose>): ClipLevel | null {
    return mayClip(node) ? this.levels.clipOf(node.id) : null;
  }

  private clipsUnder(id: NodeId): boolean {
    return this.clipping !== null && this.clipping.has(id);
  }

  private boxesUnder(node: Node<TData, TLayer, TPose>, cut: boolean, out: Boxes): void {
    const clip = this.clipOf(node);
    if (clip !== null) for (const b of this.leftUnder(clip)) out.push(b);
    else if (this.opts.childrenBoxOf && !cut && !this.clipsUnder(node.id)) out.push(this.opts.childrenBoxOf(node.id));
    else this.childBoxes(node.id, cut, out);
  }

  private childBoxes(id: NodeId, cut: boolean, out: Boxes): void {
    for (const c of this.scene.childrenOf(id)) {
      const child = this.scene.get(c);
      if (child) this.boxes(child, drawnParts(this.flagsOf(child), this.draws(child.layer)), cut, out);
    }
  }

  /** What `clip` leaves of its container's children, the copies drawn below it included. */
  private leftUnder(clip: ClipLevel): readonly Bounds[] {
    if (clip.left === null) {
      const held: Boxes = [];
      this.childBoxes(clip.id, true, held);
      this.addCopiesUnder(clip, held);
      clip.left = cutEach(held, clip.box);
    }
    return clip.left;
  }

  /** What a container that draws its children draws of them again, below the nearest clip above it. */
  private addCopies(node: Node<TData, TLayer, TPose>, cut: boolean, out: Boxes): void {
    const clip = this.clipOf(node);
    const level = clip === null ? this.levels.of(node.id) : clip.outside;
    if (level === this.levels.of(node.parent)) return;
    const held: Boxes = [];
    const separate = cut || copiesMixAxes(level);
    this.boxesUnder(node, separate, held);
    if (separate) { carryEach(held, level, out); return; }
    const box = unionAabb(held);
    if (box) carryThrough(box, level, out);
  }
}
