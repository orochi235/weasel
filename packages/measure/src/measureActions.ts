import type { Action, ActionDeps, InvocationCtx, OngoingHandle } from '@weasel-js/routing';
import { ActionDisabledReason, defineAction, resolveParams } from '@weasel-js/routing';
import {
  type AnyScene, commitOps, createBareSnapSession, type NodeId, SNAP_ANGLE_STEP, SNAP_ROLES, type SnapBegin, type SnapSession, snapMods,
  createSpanSnap, createUnitFrameLookup, fromPlane, inPlane, type PlaneMap,
} from '@weasel-js/core';
import {
  measureBetween, measureEndsOf, samePoint,
  type MeasureEnd, type MeasureFrameAt, type MeasurePoint,
} from './measurement';
import type { Measurements } from './measurements';
import { measureHitAt, type MeasureHit } from './measureHit';
import {
  addMeasureOp, endMovedMeasure, measureAddRefusal, measureEditable, moveEndOps, moveMeasureOps, pressedEditable,
  translatedMeasure,
} from './measureEdits';
import { MEASURE_ACTION_IDS } from './actionIds';
import type {} from './actionParamSchema';

/** Screen-px radius around a measurement that picks it. */
export const MEASURE_HIT_PX = 6;

/** The angle step Shift holds an end to, drawn or edited: the binding's `angleStep` param, else the one
 *  `ms` shares (`useMeasureTool`'s), else 15°. Read on every event, so a change mid-drag applies at once. */
function angleStepOf(params: Record<string, unknown> | (() => Record<string, unknown>) | undefined, ms: Measurements): number {
  const step = resolveParams(params)?.['angleStep'];
  return typeof step === 'number' ? step : ms.angleStep?.get() ?? SNAP_ANGLE_STEP;
}

/** Whether the asking view paints `ms.layer`: what a view does not draw takes no press there. */
const paintedIn = (view: ActionDeps['view'], ms: Measurements): boolean => view?.layerIsPainted?.(ms.layer) !== false;

const pointOf = (at: InvocationCtx): MeasurePoint => at.drag?.current ?? at.world;

/** Where an end lands among `scene`'s unit-scope frames as they are now; the top of the tree without a scene. One
 *  build answers until the scene is edited or scrolled. Frames are boxes in the camera's world, so an end is carried
 *  out of `plane`, the parallax plane it is in, first. */
function framesOf(scene: AnyScene | undefined, plane: () => PlaneMap | null): MeasureFrameAt {
  if (!scene) return () => null;
  let built: { version: number; scrolled: number; at: MeasureFrameAt } | null = null;
  return (p) => {
    const version = scene.getVersion();
    const scrolled = scene.scroll?.getGeneration() ?? 0;
    if (built?.version !== version || built.scrolled !== scrolled) built = { version, scrolled, at: createUnitFrameLookup(scene) };
    const m = plane();
    return built.at(m ? fromPlane(m, p) : p);
  };
}

/**
 * The measure tool's drag: from press to pointer, each end through a `point`
 * session of the `snap` dep. While `snap.constrain` (Shift) is held the end
 * stays on the line through the snapped start at the nearest angle step (the
 * binding param `angleStep` in radians, else `ms.angleStep`, else 15°), and lands where that line
 * meets a target. Each end records the unit-scope frame it lands in
 * (`createUnitFrameLookup`), so the measurement reads in that frame's units. The drawing
 * shows in `ms.draft`; on release it becomes a measurement node, one undo
 * step, and the picked one. Disabled while `ms.layer` is locked, hidden, not
 * in the scene, or not painted by the view drawn in; becoming so mid-drag discards the drawing on release.
 */
export function measureCreateAction(ms: Measurements): Action {
  return inPlane(defineAction({
    id: MEASURE_ACTION_IDS.measure,
    label: 'Measure',
    modifierRoles: SNAP_ROLES,
    requires: ['snap', 'scene', 'applyOps', 'operands', 'view'],
    enabled: (deps) => {
      if (!paintedIn(deps?.view, ms)) return ActionDisabledReason.NotApplicable;
      const scene = deps?.scene as AnyScene | undefined;
      return (scene && measureAddRefusal(scene, ms)) ?? true;
    },
    invoker: {
      timing: 'ongoing',
      // The dispatcher builds deps once, for `start`; later events carry none.
      start(ctx, opts) {
        const deps = ctx.deps;
        // Read on every event, so a step changed mid-drag reaches it.
        const snap = createSpanSnap(deps.snap, () => ({ step: angleStepOf(opts?.params, ms) }));
        const scene = deps.scene as AnyScene | undefined;
        const frameAt = framesOf(scene, () => deps.view?.plane?.() ?? null);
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
              if (samePoint(start, end) || measureAddRefusal(scene, ms) !== null || !paintedIn(deps.view, ms)) return;
              const { id, op } = addMeasureOp(scene, ms.layer, start, end, between(end).frames);
              if (commitOps(deps, [op], 'Measure')) ms.picked.set(id);
            } finally {
              snap.close();
            }
          },
        };
      },
    },
  }), () => ms.layer);
}

/** The measure tool's click: picks the measurement under it, or drops the
 *  pick on empty canvas. */
export function measurePickAtAction(ms: Measurements): Action {
  return inPlane(defineAction({
    id: MEASURE_ACTION_IDS.pickAt,
    label: 'Pick Measurement',
    requires: ['scene', 'view'],
    invoker: {
      timing: 'immediate',
      run: (deps, params) => {
        const press = params?.press;
        const scene = deps.scene as AnyScene | undefined;
        if (!scene || !press) return;
        const hit = paintedIn(deps.view, ms)
          ? measureHitAt(scene, ms, press, MEASURE_HIT_PX, deps.view?.get().scale ?? { x: 1, y: 1 })
          : null;
        ms.picked.set(hit?.id ?? null);
      },
    },
  }), () => ms.layer);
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


/** The node `id` on `scene`, as a measurement edit reads it. */
function nodeOf(scene: AnyScene | undefined, id: NodeId) {
  return scene?.get(id);
}

/**
 * A drag on a measurement under any tool. On an end of the picked
 * measurement it moves that end, keeping its offset from the press, through
 * a `point` session of the `snap` dep in which the measurement's own ends
 * offer nothing; while `snap.constrain` (Shift) is held the end stays on the
 * line through the other end at the nearest angle step, as when drawing one:
 * the binding param `angleStep` (radians), else `ms.angleStep`, else 15°. Anywhere else on a
 * measurement it carries the whole measurement with the pointer. Either way
 * each moved end records the unit-scope frame it lands in. Previewed while it
 * runs; one undo step on release, unless the measurement was deleted,
 * replaced, hidden, locked, or moved off `ms.layer` while the drag ran.
 */
export function measureDragAction(ms: Measurements): Action {
  return inPlane({
    id: MEASURE_ACTION_IDS.drag,
    label: 'Drag Measurement',
    modifierRoles: SNAP_ROLES,
    requires: ['scene', 'snap', 'applyOps', 'operands', 'view'],
    invoker: {
      timing: 'ongoing',
      start(ctx: InvocationCtx, opts): OngoingHandle {
        const hit = hitOf(ctx.drag?.affordance);
        const deps = ctx.deps;
        const scene = deps.scene as AnyScene | undefined;
        const pressed = hit ? nodeOf(scene, hit.id) : undefined;
        if (!hit || !scene || !pressed || !measureEditable(scene, ms, hit.id)) return {};
        const target = { id: hit.id, incarnation: scene.incarnation(hit.id) };
        const editable = () => pressedEditable(scene, ms, target) && paintedIn(deps.view, ms);
        // Read on every event: anything but the grabbed end can be edited while the drag runs.
        const node = () => nodeOf(scene, hit.id) ?? pressed;
        const end: MeasureEnd | null = hit.part !== 'line' && ms.picked.get() === hit.id ? hit.part : null;
        const from = ctx.drag?.start ?? ctx.world;
        const grabbed = (end && measureEndsOf(pressed)?.[end]) || from;
        const other = (): MeasurePoint | undefined => measureEndsOf(node())?.[end === 'start' ? 'end' : 'start'];
        // The end's session, reopened when the step changes or the other end moves mid-drag.
        let session: SnapSession | null = null;
        let step = NaN;
        let origin = other();
        const snapAt = (): SnapSession | null => {
          if (!end || !origin) return null;
          const now = angleStepOf(opts?.params, ms);
          const about = other() ?? origin;
          if (session && now === step && samePoint(about, origin)) return session;
          session?.end();
          step = now;
          origin = { ...about };
          const begin: SnapBegin = { gesture: 'point', press: grabbed, ids: [hit.id], origin, constrain: { step } };
          session = deps.snap?.begin(begin) ?? createBareSnapSession(begin);
          return session;
        };
        snapAt();
        const frameAt = framesOf(scene, () => deps.view?.plane?.() ?? null);
        let at = from;
        let landed = grabbed;
        // An end move the release would refuse previews the measurement as release leaves it.
        const next = (current = node()) => (end
          ? endMovedMeasure(current, end, landed, frameAt(landed)) ?? current
          : translatedMeasure(current, at.x - from.x, at.y - from.y, frameAt));
        const follow = (c: InvocationCtx) => {
          at = pointOf(c);
          const held = { x: grabbed.x + at.x - from.x, y: grabbed.y + at.y - from.y };
          const snap = snapAt();
          landed = snap ? snap.at(held, snapMods(c)).point : held;
        };
        const shown = () => (editable() ? [hit.id] : []);
        ms.picked.set(hit.id);
        return {
          kind: MEASURE_ACTION_IDS.drag,
          onMove: follow,
          onEnd: (endCtx, reason) => {
            try {
              if (reason !== 'commit' || !editable()) return;
              follow(endCtx);
              const ops = end
                ? moveEndOps(node(), end, landed, frameAt(landed))
                : moveMeasureOps(node(), at.x - from.x, at.y - from.y, frameAt);
              commitOps(deps, ops, ops[0]?.label ?? 'Move Measurement');
            } finally {
              session?.end();
            }
          },
          previewIds: shown,
          previewOpaqueIds: shown,
          previewPose: () => next()?.pose ?? null,
          previewData: () => {
            const current = node();
            const shape = next(current);
            return shape ? { base: current.data, value: shape.data } : undefined;
          },
        };
      },
    },
  }, () => ms.layer);
}
