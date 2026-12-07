import {
  AUTO_POSE_DESCRIPTOR, composesFrames, framedBounds, heldInFrame, poseDescriptorForNode, rebaseLocalPose, scenePoseAdapter,
  worldPoseOf, type AnyScene, type NodeId,
} from '@weasel-js/core';
import { deepEqual, getOwn, setOwn } from '@weasel-js/registry';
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

/** What a drag's {@link restorer} hears of each frame it previewed, and puts back on its end. */
export interface Restorer {
  /** Note that a preview just made `change`: the spec keys it names, and the center when it moves it. */
  wrote(change: { spec?: object; center?: unknown }): void;
  /** Put back, with no undo step, only what the previews wrote and only where it still holds what they wrote. */
  restore(): void;
}

type Spec = Record<string, unknown>;
const specIn = (data: unknown): Spec => {
  const s: unknown = (data as { symmetry?: unknown } | null | undefined)?.symmetry;
  return typeof s === 'object' && s !== null ? s as Spec : {};
};

/**
 * A drag's undo of its own previews of group `id`: the spec keys a handle's change names, and for a center drag the
 * group's pose and the poses of everything held in its frame. Each goes back only while it still holds what the last
 * preview wrote, so an edit made mid-drag by anything else, a kind change say, survives a cancel and a commit.
 */
export function restorer(scene: AnyScene, id: NodeId): Restorer {
  const node = scene.get(id);
  if (!node) return { wrote: () => {}, restore: () => {} };
  const { data, pose } = node;
  const spec = specIn(data);
  const held = heldInFrame(scene, id).map((n) => ({ n, pose: scene.get(n)!.pose }));
  const keys = new Set<string>();
  let posed = false;
  let last: { spec: Spec; pose: unknown; held: Map<NodeId, unknown> } | null = null;
  return {
    wrote(change) {
      for (const k of Object.keys(change.spec ?? {})) keys.add(k);
      if (change.center !== undefined) posed = true;
      const now = scene.get(id);
      if (now) last = { spec: specIn(now.data), pose: now.pose, held: new Map(held.map((h) => [h.n, scene.get(h.n)?.pose])) };
    },
    restore: () => scene.untracked(() => {
      const now = scene.get(id);
      if (!now || last === null) return;
      const back = keptSpec(specIn(now.data), last.spec, spec, keys);
      if (back !== null) {
        const next = { ...(now.data as object), symmetry: back };
        // Back to the data the press found, kept as that very object, as a cancel with no other edit leaves it.
        scene.update(id, { data: deepEqual(next, data) ? data : next });
      }
      if (!posed) return;
      if (now.pose === last.pose && now.pose !== pose) scene.setPose(id, pose);
      const wrote = last.held;
      scene.unlocked(() => {
        for (const h of held) {
          const at = scene.get(h.n)?.pose;
          if (at !== undefined && at === wrote.get(h.n) && at !== h.pose) scene.setPose(h.n, h.pose);
        }
      });
    }),
  };
}

/** `now` with each of `keys` that still holds what `wrote` gave it put back as `was` had it, or `null` for no change. */
function keptSpec(now: Spec, wrote: Spec, was: Spec, keys: ReadonlySet<string>): Spec | null {
  const back = [...keys].filter((k) => Object.hasOwn(now, k) === Object.hasOwn(wrote, k)
    && deepEqual(getOwn(now, k), getOwn(wrote, k))
    && !(Object.hasOwn(now, k) === Object.hasOwn(was, k) && deepEqual(getOwn(now, k), getOwn(was, k))));
  if (back.length === 0) return null;
  const out: Spec = Object.fromEntries(Object.entries(now).filter(([k]) => !back.includes(k) || Object.hasOwn(was, k)));
  for (const k of back) if (Object.hasOwn(was, k)) setOwn(out, k, getOwn(was, k));
  return out;
}

const IDENTITY: Affine = [1, 0, 0, 1, 0, 0];

/** The most copies {@link reachFrom} composes and measures one by one: a symmetry group's own, at its largest. */
const MAX_COMPOSED = MAX_WALLPAPER_COPIES + 1;

/**
 * How far from `center`, a shown world point, anything inside `id` draws: the farthest corner of
 * any shown descendant's drawn box, rotation included, and of every copy a group nested inside draws.
 * The copies `id` itself draws turn and reflect about `center`, so they reach no further, unless the frame it draws
 * in stretches one way more than another, when they are measured too.
 * Exact while nested groups' copies compose to at most {@link MAX_COMPOSED}; past that, a bound no nearer.
 */
export function reachFrom(scene: AnyScene, id: NodeId, center: Point): number {
  const node = scene.get(id);
  const shown = worldPoseOf(scene, id, 'shown');
  const frame = poseFrameOf(shown);
  const own = node?.kind === 'group' && node.copiesFromPose && frame !== null && !isConformal(frame)
    ? node.copiesFromPose(shown, node) ?? [] : [];
  if (own.length === 0) return reachUnder(scene, id, center, [IDENTITY]);
  if (own.length + 1 <= MAX_COMPOSED) return reachUnder(scene, id, center, [IDENTITY, ...own]);
  return reachThrough([IDENTITY, ...own], center, reachUnder(scene, id, center, [IDENTITY]));
}

/** Whether `m`'s linear part keeps angles: a turn or a mirror, scaled the same every way. */
function isConformal(m: Affine): boolean {
  const [a, b, c, d] = m;
  const tol = 1e-9 * (a * a + b * b + c * c + d * d);
  return Math.abs(a * a + b * b - (c * c + d * d)) <= tol && Math.abs(a * c + b * d) <= tol;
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
