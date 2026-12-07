import {
  AUTO_POSE_DESCRIPTOR, composesFrames, framedBounds, heldInFrame, poseDescriptorForNode, rebaseLocalPose, scenePoseAdapter,
  worldPoseOf, type AnyScene, type NodeId,
} from '@weasel-js/core';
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
 * before. Nothing to do in a scene of absolute poses.
 */
export function keepContentsPut(scene: AnyScene, id: NodeId, change: () => void): void {
  if (!composesFrames(scene.composition)) {
    change();
    return;
  }
  const held = heldInFrame(scene, id).map((n) => ({ n, world: worldPoseOf(scene, n, 'document') }));
  change();
  // Keeping a locked node where it drew is not an edit of it, so the lock does not refuse it.
  scene.unlocked(() => {
    for (const { n, world } of held) {
      const local = localPoseUnder(scene, world, scene.get(n)!.parent);
      // A node in a singular frame drew flat before the change and does after it; nothing stored keeps it.
      if (local !== null) scene.setPose(n, local);
    }
  });
}

/** Put back exactly what `id` and everything held in its frame store now, data and poses, with no undo step. */
export function restorer(scene: AnyScene, id: NodeId): () => void {
  const node = scene.get(id);
  if (!node) return () => {};
  const { data, pose } = node;
  const held = heldInFrame(scene, id).map((n) => ({ n, pose: scene.get(n)!.pose }));
  return () => scene.untracked(() => {
    if (!scene.get(id)) return;
    if (scene.get(id)!.data !== data) scene.update(id, { data });
    if (scene.get(id)!.pose !== pose) scene.setPose(id, pose);
    scene.unlocked(() => {
      for (const h of held) if (scene.get(h.n) && scene.get(h.n)!.pose !== h.pose) scene.setPose(h.n, h.pose);
    });
  });
}

const IDENTITY: Affine = [1, 0, 0, 1, 0, 0];

/** The most copies {@link reachFrom} composes and measures one by one: a symmetry group's own, at its largest. */
const MAX_COMPOSED = MAX_WALLPAPER_COPIES + 1;

/**
 * How far from `center`, a shown world point, anything inside `id` draws: the farthest corner of
 * any shown descendant's drawn box, rotation included, and of every copy a group nested inside draws.
 * The copies `id` itself draws turn and reflect about `center`, so they reach no further.
 * Exact while nested groups' copies compose to at most {@link MAX_COMPOSED}; past that, a bound no nearer.
 */
export function reachFrom(scene: AnyScene, id: NodeId, center: Point): number {
  return reachUnder(scene, id, center, [IDENTITY]);
}

/** {@link reachFrom} for what `at` holds, each point drawn through every one of `copies`. */
function reachUnder(scene: AnyScene, at: NodeId, center: Point, copies: readonly Affine[]): number {
  let reach = 0;
  for (const c of scene.childrenOf(at)) {
    const node = scene.get(c);
    // A hidden node draws nothing, nor anything under it, so it needs no room.
    if (!node || scene.isHidden(c)) continue;
    const shown = worldPoseOf(scene, c, 'shown');
    const b = framedBounds(shown, poseDescriptorForNode(AUTO_POSE_DESCRIPTOR, node));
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
    const own = node.kind === 'group' && node.copiesFromPose ? node.copiesFromPose(shown, node) ?? [] : [];
    if (own.length === 0) reach = finiteMax(reach, reachUnder(scene, c, center, copies));
    else if (copies.length * (own.length + 1) <= MAX_COMPOSED) {
      reach = finiteMax(reach, reachUnder(scene, c, center, copies.flatMap((m) => [m, ...own.map((k) => multiply(m, k))])));
    } else reach = finiteMax(reach, reachThrough(copies, center, reachUnder(scene, c, center, [IDENTITY, ...own])));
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
