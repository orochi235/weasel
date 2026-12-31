import type { Bounds } from 'core/viewport/fitViewToBounds';
import { axisAlignedBounds } from 'core/geometry/unionBounds';
import { extentScale, lerp, multiply, poseLinearOf, rotate, wrapAngle, type PoseLinear } from '@weasel-js/geom';
import type { TargetAxes } from '@weasel-js/animator';
import type { PoseComposition } from 'core/scene/posing/composeFrame';

const IDENTITY_LINEAR = [1, 0, 0, 1] as const;


/** Writes `linear` as `pose.transform`, or drops the field where it draws as no transform. */
function setLinear(pose: Bounds, linear: PoseLinear): void {
  if (poseLinearOf({ transform: linear })) pose.transform = linear;
  else if ((pose as Bounds & { kind?: unknown }).kind === 'rect') {
    delete pose.transform;
    pose.rotation ??= 0;
  } else delete pose.transform;
}

/** `Bounds` with a required rotation angle (radians). Pivot is the AABB
 *  center of the unrotated `{x, y, width, height}`. */
export interface RotatedPose extends Bounds {
  rotation: number;
}

/** One pose before and after a translate, handed to the translate of another
 *  pose in the same move. Both are in the frame the translated pose is stored
 *  in: world for a root, its frame's coordinates for a pose under a container. */
export interface TranslateLead<TPose> {
  readonly from: TPose;
  readonly to: TPose;
}

/** A world `lead` expressed in the frame whose world pose is `frameWorld`, for a
 *  pose stored there; `null` is the root frame, where it is unchanged.
 *  `undefined` in a singular frame, which no lead can be expressed in. */
export function leadUnder<TPose>(
  pc: Pick<PoseComposition<TPose>, 'decompose'>,
  frameWorld: TPose | null,
  lead: TranslateLead<TPose>,
): TranslateLead<TPose> | undefined {
  if (frameWorld === null) return lead;
  const from = pc.decompose(frameWorld, lead.from);
  const to = pc.decompose(frameWorld, lead.to);
  return from === null || to === null ? undefined : { from, to };
}

/**
 * Bridges arbitrary `TPose` shapes into the kit's bounds-driven math: bounds
 * are read via `getBounds`, and `remapBounds` projects a result back into
 * TPose.
 *
 * `remapBounds(pose, src, dst)` subsumes both "set my own AABB to dst"
 * (single-leaf resize) and "scale me as a leaf inside parent's src→dst rect"
 * (group resize) — they're the same affine map.
 */
export interface PoseDescriptor<TPose, TNode = unknown> {
  getBounds(pose: TPose): Bounds;
  remapBounds(pose: TPose, src: Bounds, dst: Bounds): TPose;
  /** A pose occupying `bounds`, of the same kind as `template`. Unlike
   *  `remapBounds`, the result carries none of the template's shape. */
  fromBounds(bounds: Bounds, template: TPose): TPose;
  /** Translate the pose by (dx, dy). Optional — when omitted, callers fall
   *  back to a translation derived from `remapBounds` (origin shifted, no
   *  scale). Path-shaped poses should provide this for performance.
   *
   *  `lead`, when given, is how another pose in the same move went under this
   *  same (dx, dy). A descriptor for which (dx, dy) is one translation for
   *  every pose ignores it. One that resolves it from where the pose sits, as
   *  under a perspective camera, moves `pose` by the lead's own change, so a
   *  move of several lands each of them by the amount it landed the lead.
   *
   *  `landing`, when given, is the host's own exact answer for where this
   *  (dx, dy) puts the pose, as its snap session reported it
   *  (`SnapOutcome.landing`); core passes it through without reading it. A
   *  descriptor that recognizes it lands there rather than resolving (dx, dy),
   *  so a snapped coordinate is stored as the target it snapped to. */
  translate?(pose: TPose, dx: number, dy: number, lead?: TranslateLead<TPose>, landing?: unknown): TPose;
  /** Interpolate between two poses. Optional — animation helpers fall back to
   *  rect-shape lerp when omitted (which fails for non-rect poses). */
  lerp?(a: TPose, b: TPose, t: number): TPose;
  /** How a pose of `like`'s kind maps to the flat numbers an animation moves, and which of them
   *  are angles. `from` keeps the fields of `like` that are not axes. Null for a pose this
   *  descriptor cannot map; absent, a pose animates by its flat numeric fields. */
  axes?(like: TPose): TargetAxes<TPose> | null;
  /** Read the pose's rotation in radians. Pivot is the AABB center
   *  (`getBounds(pose)` center). Default 0 when omitted. */
  getRotation?(pose: TPose): number;
  /** True iff this pose shape can carry a rotation; the rotation affordance
   *  hides when it is `false`. When omitted, the kit assumes `true`, so a
   *  descriptor whose poses cannot rotate (e.g. polygon Paths) should
   *  return `false`. */
  supportsRotation?(pose: TPose): boolean;
  /** Write a rotation (radians) into the pose, bounds unchanged. Absent means
   *  the pose cannot carry one, and the rotate action leaves it alone. */
  withRotation?(pose: TPose, rotation: number): TPose;
  /** Write the linear part the pose is drawn with inside its rotation, about its box center
   *  (`Bounds.transform`), bounds and rotation unchanged; the identity clears it. Absent, or answering the
   *  pose it was given, means the pose cannot carry one. */
  withTransform?(pose: TPose, transform: PoseLinear): TPose;
  /**
   * A descriptor specialized to one node. Every other method here sees only
   * the pose, so shapes sharing a pose type are indistinguishable to them.
   * Implement this to read `node.data` once and hand back a descriptor that
   * knows which shape it is describing. Callers reach it through
   * {@link poseDescriptorForNode}; sites with only an id keep using the
   * unspecialized descriptor.
   */
  forNode?(node: TNode): PoseDescriptor<TPose, TNode>;
  /**
   * A descriptor for one gesture to read and write every pose through, from
   * its press to its release. Implement this when a method depends on state
   * that can fail mid-gesture, such as a camera, and one gesture has to keep
   * the last that worked without a later one inheriting it. Its `forNode`
   * descriptors belong to the same gesture. One-shot edits use the descriptor
   * itself. Callers reach it through {@link poseDescriptorForGesture}.
   */
  forGesture?(): PoseDescriptor<TPose, TNode>;
}

/** The descriptor `node` should be read through: its own specialization when
 *  it declares one, and otherwise the descriptor unchanged. */
export function poseDescriptorForNode<TPose, TNode>(
  descriptor: PoseDescriptor<TPose, TNode>,
  node: TNode,
): PoseDescriptor<TPose, TNode> {
  return descriptor.forNode?.(node) ?? descriptor;
}

/** The descriptor one gesture reads and writes through: a scope of its own when `descriptor` declares one, and
 *  otherwise the descriptor unchanged. Call it once, as the gesture starts. */
export function poseDescriptorForGesture<TPose, TNode>(
  descriptor: PoseDescriptor<TPose, TNode>,
): PoseDescriptor<TPose, TNode> {
  return descriptor.forGesture?.() ?? descriptor;
}

/** Identity geometry for `TPose extends Bounds`. Treats the pose as its
 *  own bounds and remaps via affine scale against `src`/`dst`. */
export const RECT_POSE_DESCRIPTOR: PoseDescriptor<Bounds> = {
  getBounds: (p) => p,
  remapBounds: (p, src, dst) => {
    const sx = extentScale(src.width, dst.width);
    const sy = extentScale(src.height, dst.height);
    return {
      ...p,
      x: dst.x + (p.x - src.x) * sx,
      y: dst.y + (p.y - src.y) * sy,
      width: p.width * sx,
      height: p.height * sy,
    };
  },
  fromBounds: (b) => ({ x: b.x, y: b.y, width: b.width, height: b.height }),
  translate: (p, dx, dy) => ({ ...p, x: p.x + dx, y: p.y + dy }),
  lerp: (a, b, t) => {
    const pose = {
      ...a,
      x: lerp(a.x, b.x, t),
      y: lerp(a.y, b.y, t),
      width: lerp(a.width, b.width, t),
      height: lerp(a.height, b.height, t),
    };
    // The short way round, as `axes` marks the rotation for an animation.
    if (a.rotation !== undefined || b.rotation !== undefined) {
      const from = a.rotation ?? 0;
      const to = b.rotation ?? 0;
      const turn = wrapAngle(to - from);
      pose.rotation = lerp(from, turn === to - from ? to : from + turn, t);
    }
    const ta = poseLinearOf(a), tb = poseLinearOf(b);
    if (ta || tb || a.transform !== undefined || b.transform !== undefined) {
      const [a0, a1, a2, a3] = ta ?? IDENTITY_LINEAR;
      const [b0, b1, b2, b3] = tb ?? IDENTITY_LINEAR;
      setLinear(pose, [lerp(a0, b0, t), lerp(a1, b1, t), lerp(a2, b2, t), lerp(a3, b3, t)]);
    }
    return pose;
  },
  axes: (like) => {
    const flat = [like.x, like.y, like.width, like.height];
    if (!flat.every((n) => typeof n === 'number')) return null;
    const keepsLinear = like.transform !== undefined;
    return {
      count: 9,
      names: ['x', 'y', 'width', 'height', 'rotation', 'transform', 'transform', 'transform', 'transform'],
      angles: [4],
      to: (p) => [p.x, p.y, p.width, p.height, p.rotation ?? 0, ...(poseLinearOf(p) ?? IDENTITY_LINEAR)],
      from: (a) => {
        const pose = { ...like, x: a[0]!, y: a[1]!, width: a[2]!, height: a[3]! };
        if (like.rotation !== undefined || a[4] !== 0) pose.rotation = a[4]!;
        if (keepsLinear || a[5] !== 1 || a[6] !== 0 || a[7] !== 0 || a[8] !== 1) setLinear(pose, [a[5]!, a[6]!, a[7]!, a[8]!]);
        return pose;
      },
      add: (p, d) => {
        const pose = { ...p, x: p.x + d[0]!, y: p.y + d[1]!, width: p.width + d[2]!, height: p.height + d[3]! };
        const rotation = (p.rotation ?? 0) + d[4]!;
        if (p.rotation !== undefined || rotation !== 0) pose.rotation = rotation;
        if (d[5] || d[6] || d[7] || d[8]) {
          const [t0, t1, t2, t3] = poseLinearOf(p) ?? IDENTITY_LINEAR;
          setLinear(pose, [t0 + d[5]!, t1 + d[6]!, t2 + d[7]!, t3 + d[8]!]);
        }
        return pose;
      },
      write: (p, out, at) => {
        out[at] = p.x;
        out[at + 1] = p.y;
        out[at + 2] = p.width;
        out[at + 3] = p.height;
        out[at + 4] = p.rotation ?? 0;
        const [t0, t1, t2, t3] = poseLinearOf(p) ?? IDENTITY_LINEAR;
        out[at + 5] = t0;
        out[at + 6] = t1;
        out[at + 7] = t2;
        out[at + 8] = t3;
      },
    };
  },
  // `withRotation` writes into `Bounds`' optional `rotation`, so this reads
  // the same channel, or a pose reports itself unrotated while painting rotated.
  getRotation: (p) => p.rotation ?? 0,
  withRotation: (p, rotation) => ({ ...p, rotation }),
  withTransform: (p, transform) => {
    const pose = { ...p };
    setLinear(pose, transform);
    return pose;
  },
};

/**
 * A box extent, and how far the pose's `transform` stretches it, that draw the segment a leaf collapses onto along the
 * axis that survives. `extent` is the box's own there and `along` the stretch its axis already has; `across` is what the
 * collapsed axis reaches along the same line, through a shear.
 */
function collapsedOnto(extent: number, along: number, across: number): [extent: number, stretch: number] {
  const length = Math.abs(extent * along) + Math.abs(across);
  if (length === 0) return [0, 1];
  if (extent === 0) return [length, 1];
  return [extent, (along < 0 ? -length : length) / Math.abs(extent)];
}

/** Under this share of the group's larger scale, a leaf axis is collapsed: what a quarter turn's cosine leaves of one. */
const COLLAPSED = 1e-12;

/**
 * Remap a leaf drawn in a frame of its own, turned or skewed, inside a group
 * resize.
 *
 * The naive `remapBounds` scales a leaf's axis-aligned `width`/`height` by the
 * group's per-axis factors and carries `rotation` through untouched. That is
 * right when `src`/`dst` are expressed in the leaf's own frame. In a group
 * resize they are world-frame: at 90° a horizontal stretch should grow the
 * leaf's `height`, and the naive map grows its `width`.
 *
 * What this computes is the group affine applied to the leaf's frame. The
 * center moves exactly; each box axis takes the length of its own image under
 * the turn; the rotation follows the image of the box's x-axis; and the
 * parallelogram a non-uniform scale makes of a turned box, which those cannot
 * hold, is written to the leaf's `transform`. A leaf the group flattens along
 * one of its own axes keeps its rotation and is drawn as the segment the map
 * puts it on.
 */
export function remapRotatedLeaf<TPose extends RotatedPose>(
  pose: TPose,
  src: Bounds,
  dst: Bounds,
): TPose {
  const sx = extentScale(src.width, dst.width);
  const sy = extentScale(src.height, dst.height);
  const theta = pose.rotation ?? 0;
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);

  // Images of the leaf's local unit axes under the group's diagonal scale.
  const ux = sx * cos, uy = sy * sin;
  const vx = -sx * sin, vy = sy * cos;
  const kx = Math.hypot(ux, uy);
  const ky = Math.hypot(vx, vy);

  const [ta, tb, tc, td] = poseLinearOf(pose) ?? IDENTITY_LINEAR;
  const flat = COLLAPSED * Math.max(Math.abs(sx), Math.abs(sy));
  const flatX = kx <= flat, flatY = ky <= flat;

  let width = pose.width * kx;
  let height = pose.height * ky;
  let rotation = Math.atan2(uy, ux);
  let linear: PoseLinear;
  if (flatX || flatY) {
    // The surviving axis lies along itself, or against itself where the group mirrors it.
    const alongX = ux * cos + uy * sin < 0 ? -ta : ta, alongY = vy * cos - vx * sin < 0 ? -td : td;
    const [w, a] = flatX ? [0, 1] : collapsedOnto(width, alongX, kx * tc * pose.height);
    const [h, d] = flatY ? [0, 1] : collapsedOnto(height, alongY, ky * tb * pose.width);
    [width, height, rotation, linear] = [w, h, theta, [a, 0, 0, d]];
  } else {
    // The linear part the leaf must draw with, less what the new box and rotation already hold.
    const [a, b, c, d] = multiply(
      multiply(rotate(-rotation), [ux, uy, vx, vy, 0, 0]),
      [ta / kx, tb / kx, tc / ky, td / ky, 0, 0],
    );
    linear = [a, b, c, d];
  }

  // The center is a point, so it takes the group affine directly.
  const cxNew = dst.x + (pose.x + pose.width / 2 - src.x) * sx;
  const cyNew = dst.y + (pose.y + pose.height / 2 - src.y) * sy;

  const next: RotatedPose = { ...pose, x: cxNew - width / 2, y: cyNew - height / 2, width, height, rotation };
  const [a, b, c, d] = linear;
  if (Math.abs(a - 1) < 1e-12 && Math.abs(b) < 1e-12 && Math.abs(c) < 1e-12 && Math.abs(d - 1) < 1e-12) {
    delete next.transform;
  } else {
    next.transform = linear;
  }
  return next as TPose;
}

/** The pose's visual bounds: its box expanded to cover the box as drawn
 *  under its rotation and `transform`, so a turned or skewed shape reports
 *  how far that box reaches. A stroke past the box is not counted. */
export function visualBoundsViaDescriptor<TPose>(
  pose: TPose,
  geometry: PoseDescriptor<TPose>,
): Bounds {
  return axisAlignedBounds(framedBounds(pose, geometry));
}

/** The pose's box with the rotation and `transform` it is drawn in: what
 *  `poseFrameOf` reads, for a pose only its descriptor can read. */
export function framedBounds<TPose>(pose: TPose, geometry: PoseDescriptor<TPose>): Bounds {
  const b = geometry.getBounds(pose);
  const rotation = geometry.getRotation?.(pose) ?? b.rotation ?? 0;
  const transform = poseLinearOf(pose) ?? poseLinearOf(b);
  if (!rotation && !transform && !b.rotation) return b;
  const framed: Bounds = { ...b, rotation };
  if (!rotation) delete framed.rotation;
  if (transform) framed.transform = transform;
  return framed;
}

/** Translate through `geometry.translate`, or via `remapBounds` onto a shifted
 *  copy of the pose's own bounds when the descriptor has none. */
export function translatePoseViaDescriptor<TPose>(
  pose: TPose,
  dx: number,
  dy: number,
  geometry: PoseDescriptor<TPose>,
  lead?: TranslateLead<TPose>,
  landing?: unknown,
): TPose {
  if (geometry.translate) {
    if (landing !== undefined) return geometry.translate(pose, dx, dy, lead, landing);
    return lead ? geometry.translate(pose, dx, dy, lead) : geometry.translate(pose, dx, dy);
  }
  const src = geometry.getBounds(pose);
  const dst = { x: src.x + dx, y: src.y + dy, width: src.width, height: src.height };
  return geometry.remapBounds(pose, src, dst);
}
