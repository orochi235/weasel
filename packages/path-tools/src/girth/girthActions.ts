import type { Action, ActionDeps, ImmediateParams, OngoingInvoker } from '@weasel-js/routing';
import { ActionDisabledReason, defineAction, resolveParams } from '@weasel-js/routing';
import { pref, PX_UNIT } from '@weasel-js/prefs-schema';
import { isFiniteNumber } from '@weasel-js/registry';
import { anchorEntriesOf, meanScale, type PolygonPath, type Point } from '@weasel-js/geom';
import type { VertexWidth } from '@weasel-js/paint';
import type { StrokeSide } from '@weasel-js/stroke';
import { commitOps, reshapeTo, type AnyScene } from '@weasel-js/core';
import {
  draggedWidths, gripAt, gripFollower, movedSide, setWidthPointAt, storedWith, widthEdgeAt, widthsOf, type GirthGrip, type GirthTarget,
} from './widthEdit';

/** What the Girth tool last touched, which its overlay reads the marks from as the scene and the view stand when it
 *  draws (`girthMarksOf`). */
export interface GirthFocus {
  scene: AnyScene;
  /** The stroke's node. */
  id: string;
  /** The world point hovered over the stroke's edge, and the screen px the hover reached: the overlay marks the grab
   *  point for as long as an edge is that near it. */
  hover?: { at: Point; reachPx: number };
  /** Reads the edit a drag in flight shows in place of the stroke as stored; null while there is nothing it can edit. */
  drag?: () => GirthDragShown | null;
}

/** A drag's edit as the overlay marks it: the stroke's world path and widths with it, and the edge it holds. */
export interface GirthDragShown {
  path: PolygonPath;
  /** One entry per anchor of `path` as `countPathAnchors` counts them; `NaN` takes the stroke's own width. */
  widths: readonly VertexWidth[];
  /** The width point dragged, by flat `pathToAnchors` index, and the unit normal its grabbed edge moves along. */
  index: number;
  side: StrokeSide;
  normal: Point;
}

/** The Girth tool's own state, shared by its actions and its overlay. */
export interface GirthEnv {
  focus(): GirthFocus | null;
  setFocus(next: GirthFocus | null): void;
  /** Screen px around a stroke's edge within which a press takes hold of it,
   *  and along the path within which it takes the anchor there. */
  reachPx(): number;
  /** A reach the tool fixes, which wins over the one in a drag's params, a replay's included; undefined for none. */
  reachOverride?(): number | undefined;
  /** Told the reach each drag resolved from its params, which the panel may have set, so `reachPx` can answer
   *  with it and a hover or a clear reaches as far as the next press would. */
  noteReach?(px: number): void;
}

/** What `girth.drag` reads from its params. */
export type GirthDragParams = {
  /** Screen px around a stroke's edge within which a press takes hold of it, and along the path within which it
   *  takes the anchor there rather than inserting one. Default: the tool's `reachPx`, which wins when the tool fixes one. */
  reachPx?: number;
  /** Move only the grabbed edge, writing a `{ left, right }` pair; Alt flips it. Default `false`. */
  oneSided?: boolean;
};

/** Default {@link GirthDragParams.reachPx}. */
export const DEFAULT_GIRTH_REACH_PX = 6;

/** A Girth drag's params as a form, for the last-operation panel. */
export const GIRTH_DRAG_PARAMS = pref.group('Stroke width', {
  reachPx: pref.number('Grab reach', DEFAULT_GIRTH_REACH_PX, {
    description: 'How near the edge, and how near an anchor along the path, a press has to land to take the anchor there rather than add a width point.',
    min: 1, max: 30, step: 1, control: 'slider', unit: PX_UNIT,
  }),
  oneSided: pref.boolean('One edge only', false, { description: 'Move only the edge you dragged, leaving the other where it was. Alt during the drag flips it.' }),
});

/** Id of the action that drags a stroke's edge. */
export const GIRTH_DRAG_ID = 'girth.drag';
/** Id of the action that clears the width point under a click. */
export const GIRTH_CLEAR_ID = 'girth.clear';
/** Id of the action that marks the edge under a hover. */
export const GIRTH_HOVER_ID = 'girth.hover';
/** Id of the action that drops the hover mark when the pointer leaves. */
export const GIRTH_UNHOVER_ID = 'girth.unhover';
const LABEL = 'Stroke width';
const REQUIRES = ['scene', 'view', 'operands', 'applyOps'] as const;

const viewScaleOf = (deps: ActionDeps): Point => deps.view?.get().scale ?? { x: 1, y: 1 };

const found = (deps: ActionDeps, env: GirthEnv, reachPx = env.reachPx(), s = viewScaleOf(deps)) => {
  const scene = deps.scene as AnyScene | undefined;
  if (!scene) return null;
  return { scene, scale: meanScale(s), reach: { px: reachPx, scale: s } };
};

/** The focus as it was, less its grab point. */
function dropGrab(env: GirthEnv): void {
  const last = env.focus();
  if (!last?.hover) return;
  const { hover: _hover, ...rest } = last;
  void _hover;
  env.setFocus(rest);
}

function commit(deps: ActionDeps, grip: GirthGrip, widths: readonly VertexWidth[]): void {
  const next = storedWith(grip, widths);
  if (next) commitOps(deps, reshapeTo(grip.target.node, next, LABEL), LABEL);
}

function reachOf(params: Readonly<GirthDragParams> | undefined, env: GirthEnv): number {
  const fixed = env.reachOverride?.();
  if (fixed !== undefined) return fixed;
  if (!isFiniteNumber(params?.reachPx) || params.reachPx <= 0) return env.reachPx();
  env.noteReach?.(params.reachPx);
  return params.reachPx;
}

/** The grip a press at `press` takes with `params`, read against the scene as it is now at the view scale `scale`. */
function gripFor(
  deps: ActionDeps, env: GirthEnv, press: Point, scale: Point, params: Readonly<GirthDragParams> | undefined,
): GirthGrip | null {
  const at = found(deps, env, reachOf(params, env), scale);
  const hit = at && widthEdgeAt(at.scene, press.x, press.y, at.scale, at.reach);
  return hit ? gripAt(hit) : null;
}

/** The widths `grip` leaves with the pointer at `p`, one-sided when `params` says so, Alt flipping that. */
function widthsAt(grip: GirthGrip, press: Point, p: Point, alt: boolean, params: Readonly<GirthDragParams> | undefined) {
  const moved = movedSide(grip, (p.x - press.x) * grip.normal.x + (p.y - press.y) * grip.normal.y);
  return draggedWidths(grip, moved, (params?.oneSided === true) !== alt);
}

/** The set width point a click at the press in `params` clears: its stroke, the stroke's widths, and its index. */
function planClear(
  deps: ActionDeps, env: GirthEnv, params: Readonly<Pick<ImmediateParams, 'press'>> | undefined,
): { scene: AnyScene; target: GirthTarget; widths: VertexWidth[]; index: number } | null {
  const press = params?.press;
  const at = found(deps, env);
  if (!at || !press) return null;
  const hit = setWidthPointAt(at.scene, press.x, press.y, at.scale, at.reach);
  if (!hit) return null;
  const { target, index } = hit;
  return { scene: at.scene, target, widths: widthsOf(target), index };
}

/** The pointer and what a drag read with it, at a move or the release. */
interface DragSample {
  p: Point;
  alt: boolean;
  params: Readonly<GirthDragParams> | undefined;
}

function dragAction(env: GirthEnv): OngoingInvoker<GirthDragParams> {
  return {
    timing: 'ongoing',
    replays: true,
    start: ({ deps, drag: pressed, world }, opts) => {
      const press = pressed?.start ?? world;
      const read = () => resolveParams(opts?.params);
      // A replay reads the scale the press saw, so a zoom since changes no grip.
      const scale = viewScaleOf(deps);
      const scene = deps.scene as AnyScene | undefined;
      const grip = scene && gripFor(deps, env, press, scale, read());
      if (!grip) return {};
      const resting = { scene, id: grip.target.id };
      const current = gripFollower(scene, grip, meanScale(scale));
      let last: DragSample | null = null;
      let over = false;
      let planned: { from: DragSample; grip: GirthGrip; widths: VertexWidth[]; next: ReturnType<typeof storedWith> } | null = null;
      // The edit as of the last sample, on the stroke as it is now; the same object while neither changes.
      const plan = () => {
        const now = last && !over ? current() : null;
        if (!last || !now) return null;
        if (planned?.from !== last || planned.grip !== now) {
          const widths = widthsAt(now, press, last.p, last.alt, last.params);
          planned = { from: last, grip: now, widths, next: storedWith(now, widths) };
        }
        return planned;
      };
      const drag = (): GirthDragShown | null => {
        const now = current();
        return now && { path: now.path, widths: plan()?.widths ?? now.widths, index: now.index, side: now.side, normal: now.normal };
      };
      // The focus this drag last showed: one replaced or cleared meanwhile, as deactivation clears it, stays so.
      let shown: GirthFocus | null = null;
      const show = () => {
        shown = { ...resting, drag };
        env.setFocus(shown);
      };
      const settle = (next: GirthFocus | null) => {
        if (shown && env.focus() === shown) env.setFocus(next);
        shown = null;
      };
      show();
      const follow = (p: Point, alt: boolean) => {
        last = { p, alt, params: read() };
        if (current()) show();
        else settle(null);
      };
      const preview = (id: string) => (id === grip.target.id ? plan()?.next ?? null : null);
      return {
        kind: GIRTH_DRAG_ID,
        onMove: (move) => follow(move.drag?.current ?? move.world, move.modifiers.alt),
        // The dispatcher hands `onEnd` a context with empty deps.
        onEnd: (end, reason) => {
          // A release is a sample of its own, its modifiers included, but one that never moved drags nothing.
          const p = end.drag?.current;
          if (reason === 'commit' && p && (last || p.x !== press.x || p.y !== press.y)) follow(p, end.modifiers.alt);
          const done = reason === 'commit' ? plan() : null;
          over = true;
          if (!done) {
            settle(current() ? resting : null);
            return;
          }
          commit(deps, done.grip, done.widths);
          env.setFocus(resting);
        },
        replay: (params) => {
          const again = last && gripFor(deps, env, press, scale, params);
          if (!last || !again) return;
          commit(deps, again, widthsAt(again, press, last.p, last.alt, params));
          env.setFocus({ scene, id: again.target.id });
        },
        previewIds: () => (plan()?.next ? [grip.target.id] : null),
        previewPose: (id: string) => preview(id)?.pose ?? null,
        previewData: (id: string) => {
          const sample = id === grip.target.id ? plan() : null;
          return sample?.next ? { base: sample.grip.inserted ? sample.grip.target.shown.data : sample.grip.target.node.data, value: sample.next.data } : undefined;
        },
      };
    },
  };
}

/**
 * The Girth tool's actions, which write a stroke's `vertexWidths`.
 * `girth.drag` takes hold of the stroke edge under the press, at the anchor
 * there or at one it inserts, shape kept, between two. The edge follows the
 * pointer along the path's normal, the other edge mirroring it so the width
 * stays centered; with Alt held only the grabbed edge moves, which writes a
 * `{ left, right }` pair (the `oneSided` param flips which, {@link GirthDragParams}).
 * Either is live, and one undo entry, which the last-operation panel replays
 * with other params. `girth.clear`
 * clears the width point under a click, so it takes the stroke's own width
 * again. `girth.hover` and `girth.unhover` show and hide the grab point under
 * the pointer.
 */
export function createGirthActions(env: GirthEnv): Action[] {
  const eligible = { capability: 'stroke.edit' } as const;
  const hasScene = (deps?: ActionDeps) => (deps?.scene ? true : ActionDisabledReason.NotApplicable);
  const base = { eligible, requires: REQUIRES, enabled: hasScene };
  return [
    defineAction<typeof GIRTH_DRAG_ID>({ id: GIRTH_DRAG_ID, label: LABEL, ...base, params: GIRTH_DRAG_PARAMS, invoker: dragAction(env) }),
    defineAction<typeof GIRTH_CLEAR_ID>({
      id: GIRTH_CLEAR_ID,
      label: 'Girth — clear the width point under the pointer',
      ...base,
      // A click's point enables it, and the run decides; without one, the press in its params does.
      enabled: (deps, at, _carried, params) =>
        (deps?.scene && (at || planClear(deps, env, params)) ? true : ActionDisabledReason.NotApplicable),
      invoker: {
        timing: 'immediate',
        run: (deps, params) => {
          const plan = planClear(deps, env, params);
          if (!plan) return;
          const { scene, target, widths, index } = plan;
          const entries = anchorEntriesOf(target.path)[index];
          for (const e of entries) widths[e] = NaN;
          const grip: GirthGrip = {
            target, path: target.path, widths, index, entries, at: { x: 0, y: 0 }, inserted: false,
            side: 'right', normal: { x: 0, y: 1 }, start: { left: 0, right: 0 }, factor: 1,
          };
          commit(deps, grip, widths);
          env.setFocus({ scene, id: target.id });
        },
      },
    }),
    defineAction<typeof GIRTH_HOVER_ID>({
      id: GIRTH_HOVER_ID,
      label: 'Girth — show the stroke edge under the pointer',
      ...base,
      invoker: {
        timing: 'immediate',
        run: (deps, params) => {
          const world = params?.world;
          const at = found(deps, env);
          if (!at || !world) return;
          const hit = widthEdgeAt(at.scene, world.x, world.y, at.scale, at.reach);
          if (!hit) {
            dropGrab(env);
            return;
          }
          env.setFocus({ scene: at.scene, id: hit.target.id, hover: { at: { x: world.x, y: world.y }, reachPx: at.reach.px } });
        },
      },
    }),
    {
      id: GIRTH_UNHOVER_ID,
      label: 'Girth — hide the grab point',
      ...base,
      invoker: {
        timing: 'immediate',
        run: () => dropGrab(env),
      },
    },
  ];
}
