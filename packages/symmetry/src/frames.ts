import {
  AUTO_POSE_DESCRIPTOR, composesFrames, nodeAsShown, DRAWS_CHILDREN, DRAWS_SELF, framedBounds, heldInFrame, nodeGates,
  ownCopiesOf, poseDescriptorForNode, rebaseLocalPose, scenePoseAdapter, worldPoseOf, type AnyScene, type NodeGates,
} from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { multiply, poseFrameOf, transformPoint, type Affine, type Point } from '@weasel-js/geom';
import { MAX_WALLPAPER_COPIES } from './wallpaper';

/** `world` as a pose stored under `parent`, so the node draws there, or `null`
 *  when `parent`'s frame is singular and no stored pose does. */
export function localPoseUnder(scene: AnyScene, world: unknown, parent: NodeId | null): unknown {
  const { compose, decompose } = scene.composition;
  return rebaseLocalPose(scenePoseAdapter(scene), world, parent, compose, decompose);
}

/**
 * Run `change`, which moves container `id`'s pose or moves its children to
 * another parent, and leave everything that was inside it where it drew
 * before. Nothing to do in a scene of absolute poses. Answers the nodes that
 * now sit in a singular frame, where no stored pose keeps them, left with the
 * local pose they had.
 */
export function keepContentsPut(scene: AnyScene, id: NodeId, change: () => void): NodeId[] {
  const unplaced: NodeId[] = [];
  if (!composesFrames(scene.composition)) {
    change();
    return unplaced;
  }
  const held = heldInFrame(scene, id).map((n) => ({ n, world: worldPoseOf(scene, n, 'document') }));
  change();
  // Keeping a locked node where it drew is not an edit of it, so the lock does not refuse it.
  scene.unlocked(() => {
    for (const { n, world } of held) {
      const local = localPoseUnder(scene, world, scene.get(n)!.parent);
      if (local !== null) scene.setPose(n, local);
      else unplaced.push(n);
    }
  });
  return unplaced;
}

const IDENTITY: Affine = [1, 0, 0, 1, 0, 0];

/** The most copies {@link reachFrom} composes and measures one by one: a symmetry group's own, at its largest. */
const MAX_COMPOSED = MAX_WALLPAPER_COPIES + 1;

/**
 * How far from `center`, a shown world point, anything inside `id` draws: the farthest corner of
 * the drawn box of anything under `id` that draws, rotation included, and of every copy a group nested inside draws.
 * The copies `id` itself draws turn and reflect about `center`, so they reach no further, unless the frame it draws
 * in stretches one way more than another, when they are measured too.
 * Exact while nested groups' copies compose to at most {@link MAX_COMPOSED}; past that, a bound no nearer.
 */
export function reachFrom(scene: AnyScene, id: NodeId, center: Point): number {
  const node = scene.get(id);
  const gates = nodeGates(scene);
  if (!node || (gates.parts(node) & DRAWS_CHILDREN) === 0) return 0;
  const shown = worldPoseOf(scene, id, 'shown');
  const frame = poseFrameOf(shown);
  const own = frame !== null && !isConformal(frame) ? ownCopiesOf<unknown>(nodeAsShown(scene.overrides, node), shown) : [];
  if (own.length === 0) return reachUnder(scene, gates, id, center, [IDENTITY]);
  if (own.length + 1 <= MAX_COMPOSED) return reachUnder(scene, gates, id, center, [IDENTITY, ...own]);
  return reachThrough([IDENTITY, ...own], center, reachUnder(scene, gates, id, center, [IDENTITY]));
}

/** Whether `m`'s linear part keeps angles: a turn or a mirror, scaled the same every way. */
function isConformal(m: Affine): boolean {
  const [a, b, c, d] = m;
  const tol = 1e-9 * (a * a + b * b + c * c + d * d);
  return Math.abs(a * a + b * b - (c * c + d * d)) <= tol && Math.abs(a * c + b * d) <= tol;
}

/** {@link reachFrom} for what `at` holds, each point drawn through every one of `copies`. */
function reachUnder(scene: AnyScene, gates: NodeGates, at: NodeId, center: Point, copies: readonly Affine[]): number {
  let reach = 0;
  for (const c of scene.childrenOf(at)) {
    const node = scene.get(c);
    const parts = node === undefined ? 0 : gates.parts(node);
    if (!node || parts === 0) continue;
    const shown = worldPoseOf(scene, c, 'shown');
    if ((parts & DRAWS_SELF) !== 0) reach = finiteMax(reach, reachOfBox(framedBounds(shown, poseDescriptorForNode(AUTO_POSE_DESCRIPTOR, node)), center, copies));
    if ((parts & DRAWS_CHILDREN) === 0) continue;
    const own = ownCopiesOf<unknown>(nodeAsShown(scene.overrides, node), shown);
    if (own.length === 0) reach = finiteMax(reach, reachUnder(scene, gates, c, center, copies));
    else if (copies.length * (own.length + 1) <= MAX_COMPOSED) {
      reach = finiteMax(reach, reachUnder(scene, gates, c, center, copies.flatMap((m) => [m, ...own.map((k) => multiply(m, k))])));
    } else reach = finiteMax(reach, reachThrough(copies, center, reachUnder(scene, gates, c, center, [IDENTITY, ...own])));
  }
  return reach;
}

/** The farthest from `center` a corner of `b` is drawn, through any of `copies`. */
function reachOfBox(b: ReturnType<typeof framedBounds>, center: Point, copies: readonly Affine[]): number {
  let reach = 0;
  const frame = poseFrameOf(b);
  // The box's own corners, through the frame it draws in, rather than the corners of an upright box around it.
  const corners = [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]]
    .map(([x, y]) => (frame ? transformPoint(frame, x!, y!) : [x!, y!]));
  for (const m of copies) {
    for (const [x, y] of corners) {
      const [px, py] = transformPoint(m, x!, y!);
      reach = finiteMax(reach, Math.hypot(px - center.x, py - center.y));
    }
  }
  return reach;
}

/** The farthest from `center` any of `copies` takes a point at most `inner` from it: no nearer than the exact answer,
 *  since each copy moves `center` and stretches a distance by at most its largest scale. */
function reachThrough(copies: readonly Affine[], center: Point, inner: number): number {
  let reach = 0;
  for (const m of copies) {
    const [x, y] = transformPoint(m, center.x, center.y);
    reach = finiteMax(reach, Math.hypot(x - center.x, y - center.y) + largestScale(m) * inner);
  }
  return reach;
}

/** The most `m` stretches any distance: the larger singular value of its linear part. */
function largestScale(m: Affine): number {
  const sum = m[0] * m[0] + m[1] * m[1] + m[2] * m[2] + m[3] * m[3];
  const det = m[0] * m[3] - m[1] * m[2];
  return Math.sqrt((sum + Math.sqrt(Math.max(0, sum * sum - 4 * det * det))) / 2);
}

const finiteMax = (a: number, b: number): number => (Number.isFinite(b) && b > a ? b : a);
