/**
 * The box of a node as drawn — its pose box with the stroke included — which
 * is what selection chrome, resize, rotate, and alignment sit on. Places that
 * store geometry (a group's derived pose, booleans, export) keep reading the
 * pose box through `framedBounds`.
 */
import { worldBoxReader } from './worldBounds';
import { inkCtx, withInherited } from './boundsInkContext';
import { framedBounds, poseDescriptorForNode, type PoseDescriptor } from 'core/geometry/poseDescriptor';
import {
  inkExtentsBetween,
  NO_INK_EXTENTS,
  outsetBox,
  type InkExtents,
} from 'core/geometry/inkExtents';
import { localToWorld, targetCorners, targetTransformOf, worldToLocal } from 'core/geometry/targetFrame';
import { axisAlignedBounds, unionAabb } from 'core/geometry/unionBounds';
import type { Node, NodeId } from 'core/scene/types';
import { DRAWS_CHILDREN, DRAWS_SELF, drawnParts } from 'core/scene/nodeFields/drawnParts';
import { hiddenLayerIds, type GatedLayer } from 'core/scene/nodeState/nodeGates';
import { planeToPlane, toPlane, type PlaneMap } from 'core/viewport/parallax';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import { boundsOfPath, type Path, type Scale2 } from '@weasel-js/geom';
import { AUTO_POSE_DESCRIPTOR } from 'core/geometry/autoPoseDescriptor';
import { findNodeShape, type NodeInkCtx, type NodeShapes } from '../shapeTrait/NodeShape';
import { groupBoxDrawnBounds, paintsGroupBox } from '../nodeShapes/groupBoxPainter';
import { defaultLabelBounds } from '../nodeDraw/defaultDrawOne';
import { overlaidLabelOf } from '../shapeTrait/overlaidLabel';

/** The scene reads {@link drawnBoundsOf} makes. `childrenOf` absent: every
 *  node is a leaf. `derivedPathOf` absent: every node is measured by its pose,
 *  a path-derived one included — `drawnBoundsScene` supplies it for a `Scene`. */
export interface DrawnBoundsScene {
  get(id: NodeId): Node<unknown, string, unknown> | undefined;
  childrenOf?(id: NodeId): readonly NodeId[];
  /** Its layers. A node on one with `visible: false` is not painted, though its children are. */
  readonly layers?: readonly GatedLayer[];
  /** The path a node drawn at `pose` shows in place of its pose's: `null` for one that derives a path and
   *  has nothing to draw, `undefined` for one that shows its own. */
  derivedPathOf?(id: NodeId, pose?: unknown): Path | null | undefined;
  /** The pose whose turn a derived path is painted in, for a node drawn at `pose`. Absent, `pose`:
   *  where frames compose, `drawnBoundsScene` answers one with the node's own turn alone. */
  derivedFrameOf?(id: NodeId, pose: unknown): unknown;
  /** The painters its nodes are drawn with. Absent, `defaultNodeShapes`. */
  shapes?: NodeShapes;
  /** Its nodes in paint order, bottom first, as `Scene.renderOrderNodes` answers. */
  renderOrderNodes?(): readonly { readonly id: NodeId }[];
  /** A number that changes whenever a node or layer does, as `Scene.getVersion` answers. */
  getVersion?(): number;
  /** Its presentation overrides, whose generation changes when one does without a version bump. */
  readonly overrides?: { getGeneration(): number };
}

/** How {@link drawnBoundsOf} reads a node. */
export interface DrawnBoundsOptions {
  /** How poses are read. Default `AUTO_POSE_DESCRIPTOR`. */
  descriptor?: PoseDescriptor<unknown>;
  /** A member's world pose, for boxing a container around its members.
   *  Default: its pose as stored, which is world unless containers compose. */
  worldPoseOf?: (id: NodeId) => unknown;
  /** `false` omits stroke extents from the node and its painted members. Default `true`. */
  includeStroke?: boolean;
  /** View scale, which a screen-pixel stroke width is resolved at. Default 1. */
  scale?: number | Scale2;
}

/**
 * The box of `id` drawn at `pose`, stroke included, in the frame the pose is
 * drawn in: a turned node's box comes back turned with it. A node with no
 * stroke, a painter that declares no {@link NodeShapeEntry.drawnBounds}, or
 * `includeStroke: false` answers the framed pose or computed path without ink. A group's box
 * reaches as far as its members' boxes and its own border do; a mark's, as far as its own ink and its
 * children's do wherever their corners can map back into the frame. A singular frame cannot enclose world-space
 * children in its own axes. A node showing a derived path is
 * boxed around that path, and its placeholder pose plays no part.
 */
export function drawnBoundsOf(
  scene: DrawnBoundsScene,
  id: NodeId,
  pose: unknown,
  opts: DrawnBoundsOptions = {},
): Bounds {
  return drawnBoundsWithPath(scene, id, pose, opts, scene.derivedPathOf?.(id, pose));
}

function drawnBoundsWithPath(
  scene: DrawnBoundsScene, id: NodeId, pose: unknown, opts: DrawnBoundsOptions, derived: Path | null | undefined,
): Bounds {
  const box = derived != null
    ? measureDerived(scene, id, pose, derived, opts, outsetBox)
    : poseBoundsWithInk(scene, id, pose, derived, opts);
  const node = (opts as ContentReaderOptions).includeLabels ? scene.get(id) : undefined;
  const label = node && defaultLabelBounds(node, pose, scene.shapes);
  return label ? unionAabb([box, label]) ?? box : box;
}

/** How far the ink reaches past the bare pose or derived path box, in that box's own frame. */
export function inkExtentsOf(
  scene: DrawnBoundsScene,
  id: NodeId,
  pose: unknown,
  opts: DrawnBoundsOptions = {},
): InkExtents {
  const path = scene.derivedPathOf?.(id, pose);
  if (path != null) return measureDerived(scene, id, pose, path, opts, justExtents);
  const own = framedBounds(pose, descriptorFor(scene, id, opts));
  return poseExtents(scene, id, pose, path, own, opts);
}

const justExtents = (_box: Bounds, extents: InkExtents): InkExtents => extents;

function poseBoundsWithInk(
  scene: DrawnBoundsScene, id: NodeId, pose: unknown, path: null | undefined, opts: DrawnBoundsOptions,
): Bounds {
  const own = framedBounds(pose, descriptorFor(scene, id, opts));
  return outsetBox(own, poseExtents(scene, id, pose, path, own, opts));
}

function poseExtents(
  scene: DrawnBoundsScene, id: NodeId, pose: unknown, path: null | undefined, own: Bounds, opts: DrawnBoundsOptions,
): InkExtents {
  const node = scene.get(id);
  if (!node) return NO_INK_EXTENTS;
  const reached = paintedMemberExtents(scene, node, own, opts);
  if (opts.includeStroke === false) return reached;
  const ctx = inkCtx(scaleInPlane(opts, node.layer), own);
  const drawn = node.kind === 'group'
    ? groupBoxDrawnBounds(node, pose, ctx)
    : path === null ? null : findShapeDrawnBounds(node, pose, withInherited(scene, node, ctx));
  return drawn === null ? reached : combineExtents(inkExtentsBetween(own, drawn), reached);
}

function combineExtents(ink: InkExtents, reached: InkExtents): InkExtents {
  if (ink === NO_INK_EXTENTS) return reached;
  if (reached === NO_INK_EXTENTS) return ink;
  return {
    left: Math.max(ink.left, reached.left),
    top: Math.max(ink.top, reached.top),
    right: Math.max(ink.right, reached.right),
    bottom: Math.max(ink.bottom, reached.bottom),
  };
}

/** The nodes the walk paints under `node`, which draws itself: each child that does, and in place of one that only
 *  draws its children, what it paints of them. */
function paintedMembers(scene: DrawnBoundsScene, node: Node<unknown, string, unknown>): readonly NodeId[] {
  if (node.consumesChildren === true) return NO_MEMBERS;
  const children = scene.childrenOf?.(node.id);
  if (children === undefined || children.length === 0) return NO_MEMBERS;
  const hiddenLayers = hiddenLayerIds(scene);
  const out: NodeId[] = [];
  const under = (ids: readonly NodeId[]): void => {
    for (const m of ids) {
      const member = scene.get(m);
      const parts = member === undefined ? 0 : drawnParts(member, hiddenLayers?.has(member.layer) !== true);
      if ((parts & DRAWS_SELF) !== 0) out.push(m);
      else if ((parts & DRAWS_CHILDREN) !== 0) under(scene.childrenOf?.(m) ?? NO_MEMBERS);
    }
  };
  under(children);
  return out;
}

const NO_MEMBERS: readonly NodeId[] = [];

function paintedMemberExtents(
  scene: DrawnBoundsScene, node: Node<unknown, string, unknown>, own: Bounds, opts: DrawnBoundsOptions,
): InkExtents {
  const members = (opts as ReaderOptions).alone ? NO_MEMBERS : paintedMembers(scene, node);
  return members.length > 0 ? membersExtents(scene, node.id, members, own, opts) : NO_INK_EXTENTS;
}

function measureDerived<T>(
  scene: DrawnBoundsScene, id: NodeId, pose: unknown, path: Path, opts: DrawnBoundsOptions,
  read: (box: Bounds, extents: InkExtents) => T,
): T {
  const { x, y, width, height } = boundsOfPath(path);
  const own = { x, y, width, height };
  const node = scene.get(id);
  const frame = framedBounds(scene.derivedFrameOf?.(id, pose) ?? pose, descriptorFor(scene, id, opts));
  const box = turnedBy(own, frame);
  if (!node) return read(box, NO_INK_EXTENTS);
  const reached = paintedMemberExtents(scene, node, box, opts);
  if (opts.includeStroke === false) return read(box, reached);
  const ctx = { ...withInherited(scene, node, inkCtx(scaleInPlane(opts, node.layer), frame)), derivedPath: path };
  const drawn = findShapeDrawnBounds(node, pose, ctx);
  return read(box, drawn === null ? reached : combineExtents(inkExtentsBetween(own, drawn), reached));
}

/** `box`, an unturned box in `frame`'s parent, as `frame`'s turn about its own center
 *  carries it: the same size, its center moved, and the turn carried along. */
function turnedBy(box: Bounds, frame: Bounds): Bounds {
  const xf = targetTransformOf(frame);
  if (xf.identity) return box;
  const c = localToWorld(xf, box.x + box.width / 2, box.y + box.height / 2);
  const turned: Bounds = { x: c.x - box.width / 2, y: c.y - box.height / 2, width: box.width, height: box.height };
  if (frame.rotation) turned.rotation = frame.rotation;
  if (frame.transform) turned.transform = frame.transform;
  return turned;
}

/** The options of a {@link contentBoxes} reader, which keeps what each container's members cover as it is measured. */
export interface ReaderOptions extends DrawnBoundsOptions {
  readonly childrenBoxes?: Map<NodeId, Bounds | null>;
  /** Leave out what a node holds, and measure it alone. */
  readonly alone?: boolean;
  readonly planeOf?: ((layer: string) => PlaneMap | null) | null;
}

interface ContentReaderOptions extends ReaderOptions { includeLabels?: boolean }

export function scaleInPlane(opts: ReaderOptions, layer: string): number | Scale2 | undefined {
  const plane = opts.planeOf?.(layer);
  if (!plane) return opts.scale;
  const scale = opts.scale ?? 1;
  if (typeof scale === 'number') return { x: scale / plane.scale.x, y: scale / plane.scale.y };
  return { x: scale.x / plane.scale.x, y: scale.y / plane.scale.y };
}

/** A parent's member extents: its members' drawn boxes, taken into its own frame,
 *  past its own box. */
function membersExtents(
  scene: DrawnBoundsScene,
  id: NodeId,
  members: readonly NodeId[],
  own: Bounds,
  opts: DrawnBoundsOptions,
): InkExtents {
  const xf = targetTransformOf(own);
  const worldPoseOf = opts.worldPoseOf ?? ((m: NodeId) => scene.get(m)?.pose);
  const { planeOf } = opts as ReaderOptions;
  const parentLayer = planeOf ? scene.get(id)?.layer : undefined;
  const parentPlane = parentLayer === undefined ? null : planeOf?.(parentLayer) ?? null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  member: for (const m of members) {
    const pose = worldPoseOf(m);
    if (pose == null) continue;
    const box = drawnBoundsOf(scene, m, pose, opts);
    const memberLayer = planeOf ? scene.get(m)?.layer : undefined;
    const map = memberLayer === undefined ? null : planeToPlane(planeOf?.(memberLayer) ?? null, parentPlane);
    let left = x0, top = y0, right = x1, bottom = y1;
    for (const c of targetCorners(box, targetTransformOf(box))) {
      const corner = map ? toPlane(map, c) : c;
      const p = worldToLocal(xf, corner.x, corner.y);
      const point = p ?? corner;
      if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) continue member;
      if (!p) continue;
      left = Math.min(left, p.x); top = Math.min(top, p.y);
      right = Math.max(right, p.x); bottom = Math.max(bottom, p.y);
    }
    x0 = left; y0 = top; x1 = right; y1 = bottom;
  }
  const reached = x0 === Infinity ? null : { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
  return reached === null ? NO_INK_EXTENTS : inkExtentsBetween(own, reached);
}

/** {@link drawnBoundsOf} as an axis-aligned box: what a turned node covers. */
export function drawnAabbOf(
  scene: DrawnBoundsScene,
  id: NodeId,
  pose: unknown,
  opts: DrawnBoundsOptions = {},
): Bounds {
  return drawnAabbReader(scene, opts)(id, pose);
}

/** Reuse one upright bounds reader across nodes in the same drawing state. */
export function drawnAabbReader(scene: DrawnBoundsScene, opts: DrawnBoundsOptions): (id: NodeId, pose: unknown) => Bounds {
  const alone: ReaderOptions = { ...opts, alone: true };
  const ownBox = (id: NodeId, pose: unknown) => drawnBoundsOf(scene, id, pose, alone);
  const read = worldBoxReader(scene, opts, paintedMembers, ownBox);
  return (id, pose) => read(id, pose) ?? axisAlignedBounds(ownBox(id, pose));
}

/** Whether `node` at `pose` paints anything itself, as the kit paints it: a mark is taken to, and a group paints its box
 *  (`paintsGroupBox`) or a label. */
export function paintsOwn(node: Node<unknown, string, unknown>, pose: unknown): boolean {
  return node.kind !== 'group' || paintsGroupBox(node.data, pose) || overlaidLabelOf(node) !== undefined;
}

/**
 * {@link drawnBoundsOf} for what a node draws apart from what it holds. `clips` is true for a container that clips its
 * children: one that paints nothing itself (`paints`, by default {@link paintsOwn}) then answers null, as its box bounds
 * nothing that is seen. One that does not clip keeps its box whatever it paints, as `drawnBoundsOf` does.
 */
export function ownDrawnBoundsOf(
  scene: DrawnBoundsScene,
  id: NodeId,
  pose: unknown,
  clips: boolean,
  opts: DrawnBoundsOptions = {},
  paints: PaintsOwn = paintsOwn,
): Bounds | null {
  return boundsAlone(scene, id, pose, clips, { ...opts, alone: true }, paints);
}

function boundsAlone(scene: DrawnBoundsScene, id: NodeId, pose: unknown, clips: boolean, alone: ReaderOptions, paints: PaintsOwn): Bounds | null {
  const node = clips ? scene.get(id) : undefined;
  if (node !== undefined && !paints(node, pose)) return null;
  return contentBoxAt(scene, id, pose, alone);
}

function contentBoxAt(
  scene: DrawnBoundsScene, id: NodeId, pose: unknown, opts: ContentReaderOptions,
): Bounds | null {
  const path = scene.derivedPathOf?.(id, pose);
  if (path !== null) return drawnBoundsWithPath(scene, id, pose, opts, path);
  const node = scene.get(id);
  if (!node) return null;
  const frame = framedBounds(pose, descriptorFor(scene, id, opts));
  const ctx = inkCtx(scaleInPlane(opts, node.layer), frame);
  const paint = node.kind === 'group' ? groupBoxDrawnBounds(node, pose, ctx)
    : findShapeDrawnBounds(node, pose, { ...withInherited(scene, node, ctx), derivedPath: null });
  const label = opts.includeLabels === false ? null : defaultLabelBounds(node, pose, scene.shapes);
  return unionAabb([paint, label]);
}

/** Whether a node drawn at a pose paints anything itself; see {@link paintsOwn}. */
export type PaintsOwn = (node: Node<unknown, string, unknown>, pose: unknown) => boolean;

/** The boxes one reader takes of a scene's nodes, upright and in world, strokes included and copies and clips left out. */
export interface ContentBoxes {
  /** The box of a node with everything under it, or `null` if it has no pose or contributes no paint. */
  boxOf(id: NodeId): Bounds | null;
  /** What a container's children cover, with nothing of its own: the union of the boxes of what it paints of them, or
   *  `null` where it paints none. */
  childrenBoxOf(id: NodeId): Bounds | null;
  /** The box of a node apart from what its children cover. `clips` says it clips them: a group that paints neither a box
   *  nor a label then answers `null`. */
  ownBoxOf(id: NodeId, clips: boolean): Bounds | null;
}

/**
 * {@link drawnAabbOf} for a reader of many nodes, each at the world pose `poseOf` answers. Measuring a container takes
 * what its children cover, which is kept, so asking for both costs one measurement. Make one a read, and a new one after
 * an edit.
 */
export function contentBoxes(
  scene: DrawnBoundsScene,
  poseOf: (id: NodeId) => unknown,
  opts: Pick<DrawnBoundsOptions, 'descriptor' | 'scale'> & {
    /** What `ownBoxOf` asks of a container that clips. Default: whether the kit's painter paints it anything. */
    paints?: PaintsOwn;
  } = {},
): ContentBoxes {
  const childrenBoxes = new Map<NodeId, Bounds | null>();
  const read: ContentReaderOptions = { ...opts, worldPoseOf: poseOf, childrenBoxes, includeLabels: opts.paints === undefined };
  const alone: ContentReaderOptions = { ...read, alone: true };
  const worldBox = worldBoxReader(scene, read, paintedMembers, (id, pose) => contentBoxAt(scene, id, pose, alone));
  const boxOf = (id: NodeId): Bounds | null => {
    const pose = poseOf(id);
    if (pose == null) return null;
    return worldBox(id, pose);
  };
  return {
    boxOf,
    childrenBoxOf(id) {
      if (!childrenBoxes.has(id)) boxOf(id);
      return childrenBoxes.get(id) ?? null;
    },
    ownBoxOf(id, clips) {
      const pose = poseOf(id);
      const own = pose === null || pose === undefined ? null : boundsAlone(scene, id, pose, clips, alone, opts.paints ?? paintsOwn);
      return own === null ? null : axisAlignedBounds(own);
    },
  };
}

/** The painter's {@link NodeShapeEntry.drawnBounds} for `node`, or `null`
 *  when no painter matches or the one that does declares none. */
export function findShapeDrawnBounds<TData, TPose>(
  node: Node<TData, string, TPose>,
  pose: TPose,
  ctx?: NodeInkCtx,
): Bounds | null {
  return findNodeShape(node, ctx?.shapes)?.drawnBounds?.(node, pose, ctx) ?? null;
}

function descriptorFor(scene: DrawnBoundsScene, id: NodeId, opts: DrawnBoundsOptions): PoseDescriptor<unknown> {
  const d = opts.descriptor ?? AUTO_POSE_DESCRIPTOR;
  const node = scene.get(id);
  return node ? poseDescriptorForNode(d, node) : d;
}
