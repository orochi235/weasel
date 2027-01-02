/**
 * Where the content of each container of a scene is drawn: the copies and the clip it and the containers above it
 * put on what they hold. What `sceneContentBounds` carries its boxes through.
 *
 * Content held under a clip is boxed in the clipping container's own frame, as authored there. Copies compose only up to
 * the nearest clip above: a container's clip goes inside its own copies and outside those below it, so past a clip there
 * is cut content to carry, never a transform.
 */
import { nodeAsShown } from 'core/scene/nodeState/nodeAsShown';
import { scenePaintPathAt } from '../nodeDraw/derivedPath';
import { sceneClipOf } from '../nodeDraw/sceneOutlineClip';
import { multiply, boundsOfPath, meanScale, poseFrameOf, type Affine, type Path } from '@weasel-js/geom';
import { axisAlignedBounds, unionAabb } from 'core/geometry/unionBounds';
import type { Node, NodeId, Scene } from 'core/scene/types';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import type { ContentBoundsOptions } from './contentBounds';
import { ownCopiesOf } from './copiesAbove';
import { scaleInPlane } from './drawnBounds';
import { clipCarrier, copyCarrier } from '../picking/planeClips';

/** The most places a box is carried to one by one: a symmetry group's own copies, at their most. */
const MAX_PLACES = 4096;

/** What a container puts on its content, with what the containers above it do up to the nearest clip. */
export interface ContentLevel {
  readonly own: readonly Affine[];
  readonly up: ContentLevel | null;
  /** How many places what it holds is drawn at below the clip, the one it is authored at included. */
  readonly places: number;
  /** Every transform to one of those places, the identity first; worked out once asked for. */
  composed: readonly Affine[] | null;
  /** The nearest clip at or above it, or null for none. */
  readonly clip: ClipLevel | null;
}

/** A container's clip on its children. */
export interface ClipLevel {
  readonly id: NodeId;
  /** The box of its clip. */
  readonly box: Bounds;
  /** Where the cut content is drawn: the container's own copies, and what is above it. */
  readonly outside: ContentLevel | null;
  /** What a read has met under it: the containers that draw copies, the boxes of nodes asked for, and what it leaves of
   *  all its children, once each is known. */
  copiers: unknown[] | null;
  held: (Bounds | null)[] | null;
  left: readonly Bounds[] | null;
}

/** Whether a node can clip its children: one that does not is spared working its clip out. */
export const mayClip = (node: { clipFromPose?: unknown; clip?: unknown }): boolean => node.clipFromPose !== undefined || node.clip !== undefined;

/** What each container of a scene puts on its content, kept for one read. */
export class ContentLevels<TData, TLayer extends string, TPose> {
  private readonly known = new Map<NodeId, ContentLevel | null>();
  private readClip: ReturnType<typeof sceneClipOf<TData, TLayer, TPose>> | null = null;

  constructor(
    private readonly scene: Scene<TData, TLayer, TPose>,
    private readonly poseOf: ((node: Node<TData, TLayer, TPose>) => TPose) | undefined,
    private readonly reads: Pick<ContentBoundsOptions, 'scale' | 'planeOf' | 'clips'>,
  ) {}

  /** What a container puts on its content; null for one with no copy or clip at or above it, and for no container. */
  of(id: NodeId | null): ContentLevel | null {
    if (id === null) return null;
    const held = this.known.get(id);
    if (held !== undefined) return held;
    const node = this.scene.get(id);
    if (!node) return null;
    const up = this.of(node.parent);
    const own = node.copiesFromPose ? this.copiesOf(node) : NO_COPIES;
    let level = own.length === 0 ? up
      : { own, up, places: (up?.places ?? 1) * (own.length + 1), composed: null, clip: up?.clip ?? null };
    const box = this.reads.clips !== false && mayClip(node) ? this.clipBoxOf(node) : null;
    if (box !== null) level = { own: NO_COPIES, up: null, places: 1, composed: null, clip: { id, box, outside: level, copiers: null, held: null, left: null } };
    this.known.set(id, level);
    return level;
  }

  /** The clip a container puts on its children, or null for none. */
  clipOf(id: NodeId): ClipLevel | null {
    const clip = this.of(id)?.clip ?? null;
    return clip?.id === id ? clip : null;
  }

  private clipBoxOf(node: Node<TData, TLayer, TPose>): Bounds | null {
    const { planeOf } = this.reads;
    const pose = this.poseOf ? this.poseOf(node) : node.pose;
    const scale = scaleInPlane(this.reads, node.layer);
    const clip = (this.readClip ??= this.outlineReader())(node, pose, typeof scale === 'object' ? meanScale(scale) : scale);
    return clipBox(clip, planeOf, node.layer);
  }

  private outlineReader(): ReturnType<typeof sceneClipOf<TData, TLayer, TPose>> {
    const { scene, poseOf } = this;
    if (!poseOf) return sceneClipOf(scene);
    let pathOf: ReturnType<typeof scenePaintPathAt<TData, TLayer, TPose>> | undefined;
    return sceneClipOf(scene, undefined, (node, pose) => (pathOf ??= scenePaintPathAt(scene, poseOf))(node, pose));
  }

  private copiesOf(node: Node<TData, TLayer, TPose>): readonly Affine[] {
    const own = ownCopiesOf<TPose>(nodeAsShown(this.scene.overrides, node) as never, this.poseOf ? this.poseOf(node) : node.pose);
    const { planeOf } = this.reads;
    if (!planeOf) return own;
    const carry = copyCarrier(planeOf);
    return own.map((m) => carry(m, node.layer, undefined));
  }
}

/** The box of `clip`, made on `layer`; null for no clip, and for one with no finite box, which cuts nothing that can be
 *  told from here. */
function clipBox(clip: Path | null, planeOf: ContentBoundsOptions['planeOf'], layer: string): Bounds | null {
  if (clip === null) return null;
  const { x, y, width, height } = boundsOfPath(planeOf ? clipCarrier(planeOf)(clip, layer, undefined) : clip);
  return Number.isFinite(x + width) && Number.isFinite(y + height) ? { x, y, width, height } : null;
}

const NO_COPIES: readonly Affine[] = [];
const IDENTITY: Affine = [1, 0, 0, 1, 0, 0];

function composedOf(level: ContentLevel | null): readonly Affine[] {
  if (level === null) return [IDENTITY];
  // A copy at an outer level carries everything inside it, inner copies included.
  level.composed ??= composedOf(level.up).flatMap((m) => [m, ...level.own.map((c) => multiply(m, c))]);
  return level.composed;
}

/** Add to `out` the box `b`, held at `level`, covers everywhere it is drawn below the nearest clip but as authored. */
export function carryThrough(b: Bounds, level: ContentLevel | null, out: (Bounds | null)[]): void {
  if (level === null || level.places === 1) return;
  if (level.places - 1 <= MAX_PLACES) {
    const composed = composedOf(level);
    const frame = poseFrameOf(b);
    for (let i = 1; i < composed.length; i++) {
      const copy = composed[i]!;
      out.push(carriedUpright(b, frame === null ? copy : multiply(copy, frame)));
    }
    return;
  }
  let box: Bounds | null = b;
  for (let at: ContentLevel | null = level; at !== null && box !== null; at = at.up) {
    const held: Bounds = box;
    box = unionAabb([held, ...at.own.map((m) => carriedBounds(held, m))]);
  }
  out.push(box);
}

/** Whether a bounded set of copies can tighten its bounds by carrying each member separately. */
export function copiesMixAxes(level: ContentLevel | null): boolean {
  if (level === null || level.places > MAX_PLACES) return false;
  return composedOf(level).some(([a, b, c, d]) => (a !== 0 || d !== 0) && (b !== 0 || c !== 0));
}

/** {@link carryThrough} for boxes a clip is to cut, each carried by itself so that each is cut by itself; as one box
 *  where that would make more than {@link MAX_PLACES}. */
export function carryEach(boxes: readonly (Bounds | null)[], level: ContentLevel | null, out: (Bounds | null)[]): void {
  if (level === null || level.places === 1) return;
  const each = boxes.length * level.places > MAX_PLACES ? [unionAabb(boxes)] : boxes;
  for (const b of each) if (b !== null) carryThrough(b, level, out);
}

/** What `clip` leaves of each of `boxes`, those it leaves nothing of dropped. */
export function cutEach(boxes: readonly (Bounds | null)[], clip: Bounds): Bounds[] {
  const out: Bounds[] = [];
  if (!(clip.width > 0 && clip.height > 0)) return out;
  for (const b of boxes) {
    if (b === null) continue;
    const a = b.rotation === undefined && b.transform === undefined && b.width >= 0 && b.height >= 0 ? b : axisAlignedBounds(b);
    const x = Math.max(a.x, clip.x), right = Math.min(a.x + a.width, clip.x + clip.width);
    const y = Math.max(a.y, clip.y), bottom = Math.min(a.y + a.height, clip.y + clip.height);
    // A flat line has no area and is drawn; a box whose edge is all that touches the clip is not.
    if ((right > x || (right === x && a.width === 0)) && (bottom > y || (bottom === y && a.height === 0))) {
      out.push({ x, y, width: right - x, height: bottom - y });
    }
  }
  return out;
}

/** The axis-aligned box `b` covers once carried through `m`: where a copy drawn under `m` lands. */
export function carriedBounds(b: Bounds, m: Affine): Bounds | null {
  const frame = poseFrameOf(b);
  return carriedUpright(b, frame === null ? m : multiply(m, frame));
}

/** {@link carriedBounds} for a box already upright. A selection asks this for every copy of every node in it, so the
 *  corners are never put in an array; one that is not a number is passed over, as `boundsOfCoords` does. */
function carriedUpright({ x, y, width, height }: Bounds, m: Affine): Bounds | null {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let corner = 0; corner < 4; corner++) {
    const cx = (corner & 1) === 0 ? x : x + width;
    const cy = (corner & 2) === 0 ? y : y + height;
    const px = m[0] * cx + m[2] * cy + m[4];
    const py = m[1] * cx + m[3] * cy + m[5];
    if (px < minX) minX = px;
    if (px > maxX) maxX = px;
    if (py < minY) minY = py;
    if (py > maxY) maxY = py;
  }
  return minX <= maxX && minY <= maxY ? { x: minX, y: minY, width: maxX - minX, height: maxY - minY } : null;
}
