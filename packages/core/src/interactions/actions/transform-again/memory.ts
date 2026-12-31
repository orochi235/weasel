import type { ResizeAnchor } from '@weasel-js/routing';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import type { ActionDeps } from '@weasel-js/routing';
import { translatePoseViaDescriptor, type TranslateLead } from 'core/geometry/poseDescriptor';
import { poseDescriptorOf } from '../depTypes/poseDescriptorDep';
import { scenePoseFrame } from '../transforms/poseFrame';
import { sameValue } from 'core/scene/posing/sameValue';
import type { AnyScene } from 'core/scene/anyScene';
import type { NodeId } from 'core/scene/types';

/**
 * A transform the selection underwent, kept relative so it can be applied to
 * whatever is selected next.
 *
 * - `translate`: a world offset, and the world pose change the move made its
 *   lead node, which a repeat moves its own lead by: a host whose descriptor
 *   resolves `(dx, dy)` from where a pose sits, as a 3D one does, cannot
 *   repeat the move from the offset alone.
 * - `rotate`: radians about the selection's center, or about each node's own
 *   center (`pivot: 'each'`).
 * - `scale`: the box the selection was resized to, in units of the box it
 *   started as (`{ x: 0, y: 0, width: 1, height: 1 }` is no change), the
 *   anchor the resize held fixed, and `aspect: true` when it held the aspect
 *   (Shift), so a minimum the repeat meets grows both axes together.
 * - `duplicate`: copy the selection, offset by the world offset `(dx, dy)`, and
 *   select the copies. `lead` is the world pose change from the first node to
 *   its copy, which a repeat offsets its own copies by, as a translate's does.
 *
 * Offsets are world, so a repeat inside a turned group steps the way the drag
 * or nudge it repeats did on screen.
 */
export type RepeatableTransform =
  | { readonly kind: 'translate'; readonly dx: number; readonly dy: number; readonly lead?: TranslateLead<unknown> }
  | { readonly kind: 'rotate'; readonly angle: number; readonly pivot: 'union' | 'each' }
  | { readonly kind: 'scale'; readonly to: Bounds; readonly anchor: ResizeAnchor; readonly aspect?: boolean }
  | { readonly kind: 'duplicate'; readonly dx: number; readonly dy: number; readonly lead?: TranslateLead<unknown> };

type Duplicate = Extract<RepeatableTransform, { kind: 'duplicate' }>;
type Translate = Extract<RepeatableTransform, { kind: 'translate' }>;

/** One placement of a duplicate's copies: the duplicate that lands them there, and each copy's world pose there. Null
 *  poses when the scene could not be read. */
interface Placement {
  readonly transform: Duplicate;
  readonly poses: ReadonlyMap<string, unknown> | null;
}

interface Entry {
  readonly transform: RepeatableTransform;
  /** The ids selected once it landed. */
  readonly subject: readonly string[];
  /** For a duplicate, where it left the copies and where each move of them since did, oldest first. An undone move
   *  leaves the copies at an earlier placement, so what repeats is the placement they are at now. */
  readonly placements?: readonly Placement[];
}

const LAST = new WeakMap<object, Entry>();

/** Whether `a` and `b` name the same ids, as sets: a repeated id counts once. */
function sameMembers(a: readonly string[], b: readonly string[]): boolean {
  const as = new Set(a);
  const bs = new Set(b);
  return as.size === bs.size && [...bs].every((id) => as.has(id));
}

/** Each of `ids`' world pose in `scene` now; null when `scene` is not a scene or does not hold one of them. */
function posesOf(scene: object, ids: readonly string[]): Map<string, unknown> | null {
  const s = scene as Partial<AnyScene>;
  if (typeof s.get !== 'function' || !Array.isArray(s.layers)) return null;
  const frame = scenePoseFrame(s as AnyScene);
  const out = new Map<string, unknown>();
  for (const id of ids) {
    if (s.get(id as NodeId) === undefined) return null;
    out.set(id, frame.world(id as NodeId));
  }
  return out;
}

/** The latest of `placements` whose poses are `now`, by value. */
function placementAt(placements: readonly Placement[], now: ReadonlyMap<string, unknown>): Placement | undefined {
  for (let i = placements.length - 1; i >= 0; i--) {
    const { poses } = placements[i]!;
    if (poses !== null && [...now].every(([id, pose]) => poses.has(id) && sameValue(poses.get(id), pose))) return placements[i];
  }
  return undefined;
}

/**
 * The last transform recorded against `scene`, which `transformAgain` repeats. A duplicate whose copies were moved
 * answers for where the copies are now: after a move of them is undone, the duplicate as it stood before that move.
 */
export function lastTransform(scene: object): RepeatableTransform | undefined {
  const entry = LAST.get(scene);
  if (entry?.placements === undefined) return entry?.transform;
  const now = posesOf(scene, entry.subject);
  return (now && placementAt(entry.placements, now)?.transform) ?? entry.transform;
}

/** `made` with its copies then moved by `moved`: one duplicate that lands them there at once. */
function followedBy(made: Duplicate, moved: Translate, deps: Pick<ActionDeps, 'poseDescriptor'> | undefined): Duplicate {
  const dx = made.dx + moved.dx;
  const dy = made.dy + moved.dy;
  if (made.lead === undefined || deps === undefined) return { kind: 'duplicate', dx, dy };
  // The move may have been led by another of the copies, so the first one's pose is moved by that lead's change.
  const to = translatePoseViaDescriptor(made.lead.to, moved.dx, moved.dy, poseDescriptorOf(deps.poseDescriptor), moved.lead);
  return { kind: 'duplicate', dx, dy, lead: { from: made.lead.from, to } };
}

/** Which of `placements` a move of the copies started from: the latest holding a copy at the move's lead's `from`, by
 *  value. With no lead, or no poses to compare, the latest. -1 when the copies were somewhere none of them left them. */
function startedFrom(placements: readonly Placement[], moved: Translate): number {
  const from = moved.lead?.from;
  if (from === undefined || placements.every((p) => p.poses === null)) return placements.length - 1;
  for (let i = placements.length - 1; i >= 0; i--) {
    const { poses } = placements[i]!;
    if (poses !== null && [...poses.values()].some((pose) => sameValue(pose, from))) return i;
  }
  return -1;
}

/**
 * Remember `transform` as the last one `scene` underwent, `subject` being the
 * ids selected once it landed. A translate of exactly the copies a
 * `duplicate` just made folds into it, so the copies' offset from their
 * sources is what repeats: duplicate, drag the copy, and each repeat steps
 * one more copy along. The fold is onto the placement the move started from,
 * so a move that was undone does not count; a move from a placement none
 * left the copies at records a plain translate. `deps` is where the fold
 * finds the `poseDescriptor` that adds their leads; without it the folded
 * duplicate keeps only its offset. Called once the transform has landed.
 */
export function recordTransform(
  scene: object,
  transform: RepeatableTransform,
  subject: readonly string[],
  deps?: Pick<ActionDeps, 'poseDescriptor'>,
): void {
  const prev = LAST.get(scene);
  if (transform.kind === 'duplicate') {
    LAST.set(scene, { transform, subject: [...subject], placements: [{ transform, poses: posesOf(scene, subject) }] });
    return;
  }
  if (transform.kind === 'translate' && prev?.placements !== undefined && sameMembers(prev.subject, subject)) {
    const at = startedFrom(prev.placements, transform);
    if (at >= 0) {
      const folded = followedBy(prev.placements[at]!.transform, transform, deps);
      const placements = [...prev.placements.slice(0, at + 1), { transform: folded, poses: posesOf(scene, subject) }];
      LAST.set(scene, { transform: folded, subject: [...subject], placements });
      return;
    }
  }
  LAST.set(scene, { transform, subject: [...subject] });
}

/** Drop what `scene` remembers, so `transformAgain` has nothing to repeat. */
export function forgetTransform(scene: object): void {
  LAST.delete(scene);
}

/**
 * Everything a scene remembers for Transform Again, in a form that survives `JSON.stringify`: the transform, the ids
 * selected once it landed, which decide whether the next move folds into a duplicate, and for a duplicate each
 * placement of its copies, with each copy's world pose there as `[id, pose]` pairs (`null` where the scene could not
 * be read). A host that saves and puts back the rest of its session, as a recording's baseline does, keeps this too.
 */
export interface TransformMemory {
  readonly transform: RepeatableTransform;
  readonly subject: readonly string[];
  readonly placements?: readonly {
    readonly transform: Extract<RepeatableTransform, { kind: 'duplicate' }>;
    readonly poses: readonly (readonly [string, unknown])[] | null;
  }[];
}

/** What `scene` remembers for Transform Again, whole; undefined when it remembers nothing. */
export function readTransformMemory(scene: object): TransformMemory | undefined {
  const entry = LAST.get(scene);
  if (!entry) return undefined;
  return {
    transform: entry.transform,
    subject: [...entry.subject],
    ...(entry.placements === undefined ? {} : {
      placements: entry.placements.map(({ transform, poses }) => ({ transform, poses: poses && [...poses] })),
    }),
  };
}

/** Make `memory`, as {@link readTransformMemory} gave it, what `scene` remembers for Transform Again, in place of
 *  what it remembered. */
export function writeTransformMemory(scene: object, memory: TransformMemory): void {
  const entry: Entry = { transform: memory.transform, subject: [...memory.subject] };
  if (memory.placements === undefined) {
    LAST.set(scene, entry);
    return;
  }
  const placements = memory.placements.map(({ transform, poses }): Placement => ({ transform, poses: poses && new Map(poses) }));
  LAST.set(scene, { ...entry, placements });
}
