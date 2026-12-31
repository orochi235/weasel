import {
  SNAP_ANGLE_STEP, SNAP_ROLES, snapMods, stepAngles, type SnapBegin, type SnapMods, type SnapSource,
} from '@weasel-js/core';
import type { Action, InvocationCtx, NodeId, OngoingHandle } from '@weasel-js/routing';
import type { SymmetryChange, SymmetryController } from './controller';
import { inverseLinearFrame } from './group';
import { changeStillCurrent, createPreview, readDragBaseline } from './preview';
import type { SymmetryHandlePress } from './guide';
import type { SymmetrySpec } from './kinds';
import type { Point, PoseLinear } from '@weasel-js/geom';

/** The id of the action that drags a guide handle. */
export const SYMMETRY_HANDLE_ACTION_ID = 'symmetry.dragHandle';

/** Where a handle drag's point and angle land. */
export interface SymmetryHandleSnap {
  /** Where the center lands at `p`. */
  point(p: Point): Point;
  /** Where the axis lands at `theta`, radians about the center. */
  angle(theta: number): number;
}

/** The change one frame of a handle drag makes, from where the press began. */
export function symmetryHandleChange(
  press: SymmetryHandlePress,
  origin: { center: Point; spec: SymmetrySpec; frame?: PoseLinear },
  from: Point,
  to: Point,
  snap: SymmetryHandleSnap,
): SymmetryChange {
  if (to.x === from.x && to.y === from.y) return unmoved(press.handle, origin);
  if (press.handle === 'center') {
    return { center: snap.point({ x: origin.center.x + to.x - from.x, y: origin.center.y + to.y - from.y }) };
  }
  const dx = to.x - origin.center.x;
  const dy = to.y - origin.center.y;
  // The pointer and the snap work in the world; the spec stores the axis and the spacing in the group's frame.
  const local = frameLocal(origin.frame);
  const theta = snap.angle(Math.atan2(dy, dx));
  const [ux, uy] = local(Math.cos(theta), Math.sin(theta));
  const angle = origin.frame ? Math.atan2(uy, ux) : theta;
  const [lx, ly] = local(dx, dy);
  const length = Math.max(1, Math.hypot(lx, ly));
  if (press.handle === 'angle') return { spec: { angle } };
  if (press.handle === 'row') return { spec: { rowAngle: angle - origin.spec.angle, rowSpacing: length } };
  return { spec: { angle, spacing: length } };
}

/** A world vector as it reads in a frame of linear part `frame`: unchanged with none, or a singular one. */
function frameLocal(frame: PoseLinear | undefined): (x: number, y: number) => [number, number] {
  const back = inverseLinearFrame(frame);
  if (!back) return (x, y) => [x, y];
  const [a, b, c, d] = back;
  return (x, y) => [a * x + c * y, b * x + d * y];
}

/** The world angle of a direction at `angle` in a frame of linear part `frame`. */
function worldAngle(angle: number, frame: PoseLinear | undefined): number {
  if (!frame || !inverseLinearFrame(frame)) return angle;
  const [a, b, c, d] = frame;
  return Math.atan2(b * Math.cos(angle) + d * Math.sin(angle), a * Math.cos(angle) + c * Math.sin(angle));
}

/** What a handle the pointer is back on holds: the group's own values, not those of the point pressed, which may sit
 *  off the handle anywhere in its hit radius. */
function unmoved(handle: SymmetryHandlePress['handle'], origin: { center: Point; spec: SymmetrySpec }): SymmetryChange {
  const { angle, spacing, rowAngle, rowSpacing } = origin.spec;
  switch (handle) {
    case 'center': return { center: origin.center };
    case 'angle': return { spec: { angle } };
    case 'row': return { spec: { rowAngle, rowSpacing } };
    case 'step': return { spec: { angle, spacing } };
  }
}

/**
 * Drag a handle of the active group's guide: the center moves the group's
 * center, through a `point` session of the `snap` dep; the knob turns the
 * axis, a step handle sets a repeat's or a wallpaper's direction and
 * spacing, and a row handle a wallpaper's row angle and row spacing, all
 * through a `rotate` session about the center, so the axis meets the
 * canvas's angle targets and `snap.constrain` (Shift) holds it to 15° steps:
 * a row's measured from the step axis, as the spec stores it.
 * Angles and spacings are stored in the group's frame, so a turned, mirrored
 * or scaled group keeps the knob under the pointer.
 * Without a `snap` dep nothing snaps. The drag lands as one undo step, and
 * cancel puts the group back.
 */
export function createSymmetryHandleAction(ctrl: SymmetryController): Action & { requires: string[] } {
  return {
    id: SYMMETRY_HANDLE_ACTION_ID,
    label: 'Move symmetry guide',
    modifierRoles: SNAP_ROLES,
    requires: ['snap'],
    invoker: {
      timing: 'ongoing',
      start(ctx: InvocationCtx): OngoingHandle {
        const press = ctx.drag?.affordance?.payload as SymmetryHandlePress | undefined;
        if (!press) return {};
        const id = press.group as NodeId;
        const origin = ctrl.read(id);
        // A lock set since the press was offered refuses the drag, as it refuses every edit of the group.
        if (!origin || ctrl.scene.isLocked(id)) return {};
        const preview = createPreview(ctrl.scene, id);
        const from = { x: ctx.world.x, y: ctx.world.y };
        const c = origin.center;
        // A row's steps are measured from the step axis, as it lies in the world.
        const base = press.handle === 'row' ? worldAngle(origin.spec.angle, origin.frame) : 0;
        const session = ctx.deps.snap?.begin(press.handle === 'center'
          ? { gesture: 'point', press: c }
          : {
            gesture: 'rotate', press: from, pivot: c, ids: [id], theta0: Math.atan2(from.y - c.y, from.x - c.x),
            ...angleSteps(press.handle, base),
          }) ?? null;
        const angleAt = (theta: number, mods: SnapMods): number => {
          // Sources are not asked while snapping is suspended, so a row's own step is taken here then.
          const stepped = press.handle === 'row' && mods.constrain && mods.suspend ? nearestStep(theta, base) : theta;
          return session ? session.angle(stepped, mods).theta : stepped;
        };
        let last: SymmetryChange | null = null;
        let baseline: ReturnType<typeof readDragBaseline> | undefined;
        return {
          kind: 'symmetry-guide',
          onMove(move: InvocationCtx): void {
            if (!preview.current() || ctrl.scene.isLocked(id)) return;
            const mods = snapMods(move);
            last = symmetryHandleChange(press, origin, from, move.world, {
              point: (p) => (session ? session.at(p, mods).point : p),
              angle: (theta) => angleAt(theta, mods),
            });
            baseline = readDragBaseline(ctrl.scene, id);
            preview.show(last);
          },
          onEnd(_end: InvocationCtx, reason: 'commit' | 'cancel'): void {
            try {
              preview.drop();
              if (reason === 'commit' && preview.current() && !ctrl.scene.isLocked(id) && last && baseline) {
                ctrl.update(id, changeStillCurrent(ctrl.scene, id, last, baseline), 'Move symmetry guide');
              }
            } finally {
              session?.end();
            }
          },
        };
      },
    },
  };
}

const ROW_STEP_SOURCE = 'symmetry.rowStep';

/** What Shift holds a handle's angle to: 15° steps from 0, or for a row handle from the step axis at `base`, which
 *  a rotate session's own `constrain` step cannot offset. */
function angleSteps(handle: SymmetryHandlePress['handle'], base: number): Pick<SnapBegin, 'constrain' | 'sources'> {
  if (handle !== 'row') return { constrain: { step: SNAP_ANGLE_STEP } };
  const source: SnapSource = {
    id: ROW_STEP_SOURCE, roles: [], gestures: ['rotate'], collect: () => [],
    angles: (q) => (q.mods.constrain ? stepAngles(q.theta - base, SNAP_ANGLE_STEP).map((a) => ({ angle: a + base, required: true })) : []),
  };
  return { sources: [source] };
}

const nearestStep = (theta: number, base: number): number =>
  base + SNAP_ANGLE_STEP * Math.round((theta - base) / SNAP_ANGLE_STEP);
