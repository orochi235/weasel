import type { Action, InvocationCtx, OngoingHandle } from '@weasel-js/routing';
import { ActionDisabledReason, defineAction, resolveParams } from '@weasel-js/routing';
import {
  type AnyScene, commitOps, createBareSnapSession, type NodeId, SNAP_ANGLE_STEP, SNAP_ROLES, type SnapBegin, snapMods,
  createSpanSnap, createUnitFrameLookup,
} from '@weasel-js/core';
import {
  measureBetween, measureEndsOf, samePoint,
  type MeasureEnd, type MeasureFrameAt, type MeasurePoint,
} from './measurement';
import type { Measurements } from './measurements';
import { measureHitAt, type MeasureHit } from './measureHit';
import { addMeasureOp, endMovedMeasure, measureEditAllowed, moveEndOps, moveMeasureOps, translatedMeasure } from './measureEdits';
import { MEASURE_ACTION_IDS } from './actionIds';
import type {} from './actionParamSchema';
import { pxReach } from '@weasel-js/geom';

/** Screen-px radius around a measurement that picks it. */
export const MEASURE_HIT_PX = 6;

const pointOf = (at: InvocationCtx): MeasurePoint => at.drag?.current ?? at.world;

/** Where an end lands among `scene`'s unit-scope frames; the top of the tree
 *  without a scene. Built once per gesture: the scene holds still under it. */
const framesOf = (scene: AnyScene | undefined): MeasureFrameAt => (scene ? createUnitFrameLookup(scene) : () => null);

/**
 * The measure tool's drag: from press to pointer, each end through a `point`
 * session of the `snap` dep. While `snap.constrain` (Shift) is held the end
 * stays on the line through the snapped start at the nearest step of the
 * binding param `angleStep` (radians, default 15°), and lands where that line
 * meets a target. Each end records the unit-scope frame it lands in
 * (`createUnitFrameLookup`), so the measurement reads in that frame's units. The drawing
 * shows in `ms.draft`; on release it becomes a measurement node, one undo
 * step, and the picked one. Disabled while `ms.layer` is locked; a lock that
 * lands mid-drag discards the drawing on release.
 */
export function measureCreateAction(ms: Measurements): Action {
  return defineAction({
    id: MEASURE_ACTION_IDS.measure,
    label: 'Measure',
    modifierRoles: SNAP_ROLES,
    requires: ['snap', 'scene', 'applyOps', 'operands'],
    enabled: (deps) => {
      const scene = deps?.scene as AnyScene | undefined;
      return scene && !measureEditAllowed(scene, { layer: ms.layer }) ? ActionDisabledReason.Locked : true;
    },
    invoker: {
      timing: 'ongoing',
      // The dispatcher builds deps once, for `start`; later events carry none.
      start(ctx, opts) {
        const deps = ctx.deps;
        // Read on every event, so a step changed mid-drag reaches it.
        const snap = createSpanSnap(deps.snap, () => {
          return { step: resolveParams(opts?.params)?.angleStep ?? SNAP_ANGLE_STEP };
        });
        const scene = deps.scene as AnyScene | undefined;
        const frameAt = framesOf(scene);
        const start = snap.start(ctx.drag?.start ?? ctx.world, snapMods(ctx)).point;
        const startFrame = frameAt(start);
        const endAt = (at: InvocationCtx): MeasurePoint => snap.end(pointOf(at), snapMods(at)).point;
        const between = (end: MeasurePoint) => measureBetween(start, end, { start: startFrame, end: frameAt(end) });
        ms.draft.set(between(start));
        return {
          kind: 'measure',
          onMove: (moveCtx) => ms.draft.set(between(endAt(moveCtx))),
          onEnd: (endCtx, reason) => {
            try {
              ms.draft.set(null);
              if (reason !== 'commit' || !scene) return;
              const end = endAt(endCtx);
              if (samePoint(start, end) || !measureEditAllowed(scene, { layer: ms.layer })) return;
              const { id, op } = addMeasureOp(scene, ms.layer, start, end, between(end).frames);
              commitOps(deps, [op], 'Measure');
              ms.picked.set(id);
            } finally {
              snap.close();
            }
          },
        };
      },
    },
  });
}

/** The measure tool's click: picks the measurement under it, or drops the
 *  pick on empty canvas. */
export function measurePickAtAction(ms: Measurements): Action {
  return defineAction({
    id: MEASURE_ACTION_IDS.pickAt,
    label: 'Pick Measurement',
    requires: ['scene', 'view'],
    invoker: {
      timing: 'immediate',
      run: (deps, params) => {
        const press = params?.press;
        const scene = deps.scene as AnyScene | undefined;
        if (!scene || !press) return;
        const hit = measureHitAt(scene, ms, press, pxReach(MEASURE_HIT_PX, deps.view?.get().scale ?? { x: 1, y: 1 }));
        ms.picked.set(hit?.id ?? null);
      },
    },
  });
}

/** What a press on the measurements layer resolved, as its hit-test claims it. */
export const hitOf = (affordance: unknown): MeasureHit | null =>
  (affordance as { payload?: MeasureHit } | null | undefined)?.payload ?? null;

/** A click on a measurement under any tool: picks it, leaving the content
 *  selection as it was. */
export function measurePickAction(ms: Measurements): Action {
  return defineAction({
    id: MEASURE_ACTION_IDS.pick,
    label: 'Pick Measurement',
    invoker: {
      timing: 'immediate',
      run: (_deps, params) => {
        const hit = hitOf(params?.affordance);
        if (hit) ms.picked.set(hit.id);
      },
    },
  });
}

/** The `angleStep` a binding's params give, else 15°. */
function angleStepOf(params: Record<string, unknown> | (() => Record<string, unknown>) | undefined): number {
  const step = resolveParams(params)?.['angleStep'];
  return typeof step === 'number' ? step : SNAP_ANGLE_STEP;
}

/** The node `id` on `scene`, as a measurement edit reads it. */
function nodeOf(scene: AnyScene | undefined, id: NodeId) {
  return scene?.get(id);
}

/**
 * A drag on a measurement under any tool. On an end of the picked
 * measurement it moves that end, keeping its offset from the press, through
 * a `point` session of the `snap` dep in which the measurement's own ends
 * offer nothing; while `snap.constrain` (Shift) is held the end stays on the
 * line through the other end at the nearest step of the binding param
 * `angleStep` (radians, default 15°), as when drawing one. Anywhere else on a
 * measurement it carries the whole measurement with the pointer. Either way
 * each moved end records the unit-scope frame it lands in. Previewed while it
 * runs; one undo step on release, unless the measurement was deleted or
 * locked while the drag ran.
 */
export function measureDragAction(ms: Measurements): Action {
  return {
    id: MEASURE_ACTION_IDS.drag,
    label: 'Drag Measurement',
    modifierRoles: SNAP_ROLES,
    requires: ['scene', 'snap', 'applyOps', 'operands'],
    invoker: {
      timing: 'ongoing',
      start(ctx: InvocationCtx, opts): OngoingHandle {
        const hit = hitOf(ctx.drag?.affordance);
        const deps = ctx.deps;
        const scene = deps.scene as AnyScene | undefined;
        const node = hit ? nodeOf(scene, hit.id) : undefined;
        if (!hit || !node || !measureEditAllowed(scene!, { id: hit.id })) return {};
        const end: MeasureEnd | null = hit.part !== 'line' && ms.picked.get() === hit.id ? hit.part : null;
        const from = ctx.drag?.start ?? ctx.world;
        const ends = measureEndsOf(node);
        const grabbed = (end && ends?.[end]) || from;
        const req: SnapBegin | null = end && ends ? {
          gesture: 'point', press: grabbed, ids: [hit.id],
          origin: ends[end === 'start' ? 'end' : 'start'], constrain: { step: angleStepOf(opts?.params) },
        } : null;
        const snap = req && (deps.snap?.begin(req) ?? createBareSnapSession(req));
        const frameAt = framesOf(scene);
        let at = from;
        let landed = grabbed;
        // An end move the release would refuse previews the measurement as release leaves it.
        const next = () => (end
          ? endMovedMeasure(node, end, landed, frameAt(landed)) ?? { data: node.data, pose: node.pose }
          : translatedMeasure(node, at.x - from.x, at.y - from.y, frameAt));
        const follow = (c: InvocationCtx) => {
          at = pointOf(c);
          const held = { x: grabbed.x + at.x - from.x, y: grabbed.y + at.y - from.y };
          landed = snap ? snap.at(held, snapMods(c)).point : held;
        };
        ms.picked.set(hit.id);
        return {
          kind: MEASURE_ACTION_IDS.drag,
          onMove: follow,
          onEnd: (endCtx, reason) => {
            try {
              if (reason !== 'commit' || !scene || !measureEditAllowed(scene, { id: hit.id })) return;
              follow(endCtx);
              const ops = end
                ? moveEndOps(node, end, landed, frameAt(landed))
                : moveMeasureOps(node, at.x - from.x, at.y - from.y, frameAt);
              commitOps(deps, ops, ops[0]?.label ?? 'Move Measurement');
            } finally {
              snap?.end();
            }
          },
          previewIds: () => [hit.id],
          previewOpaqueIds: () => [hit.id],
          previewPose: () => next()?.pose ?? null,
          previewData: () => next()?.data ?? null,
        };
      },
    },
  };
}
