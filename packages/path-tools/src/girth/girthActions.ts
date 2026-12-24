import type { Action, ActionDeps, ImmediateParams, OngoingInvoker } from '@weasel-js/routing';
import { ActionDisabledReason, defineAction, resolveParams } from '@weasel-js/routing';
import { pref, PX_UNIT } from '@weasel-js/prefs-schema';
import { isFiniteNumber } from '@weasel-js/registry';
import { meanScale, pathToAnchors, type PolygonPath, type Point } from '@weasel-js/geom';
import type { HalfWidths, VertexWidth } from '@weasel-js/paint';
import { commitOps, reshapeTo, type AnyScene } from '@weasel-js/core';
import {
  anchorNormals, drawnWidthsOf, draggedWidth, girthTargetOf, gripAt, movedSide, outlineAt, setWidthPointAt, storedWith, widthEdgeAt, widthsOf,
  type GirthGrip, type GirthTarget,
} from './widthEdit';

/** What the Girth tool's overlay shows, in world space: the anchors of the
 *  stroke last hovered or pressed on, each with its unit normal toward its
 *  right edge and its `vertexWidths` entry (`NaN` for none), and, over an
 *  edge, the grab point on it and the width point a press there moves. */
export interface GirthFocus {
  /** The stroke's node. */
  id?: string;
  anchors: readonly Point[];
  normals: readonly Point[];
  widths: readonly VertexWidth[];
  /** The stroke's own width, which an unset entry takes. */
  fallback: number;
  /** Each set width point's edges' distances from the path as drawn, the nib, alignment, and join applied; null
   *  where none is set or the stroke draws nothing. Absent, the overlay draws `widths` about the path. */
  drawn?: readonly (HalfWidths | null)[];
  grab?: { edge: Point; at: Point };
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
  /** Told the scene each action reads and the mean view scale it resolves a `{ px }` width at, so the focus can
   *  follow the scene's changes ({@link refocused}). */
  noteScene?(scene: AnyScene, scale: number): void;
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
  const scale = meanScale(s);
  env.noteScene?.(scene, scale);
  return { scene, scale, reach: { px: reachPx, scale: s } };
};

/** The focus on `target` drawn along `path` with `widths`. */
const focusOf = (target: GirthTarget, path: PolygonPath, widths: readonly VertexWidth[], grab?: GirthFocus['grab']): GirthFocus => ({
  id: target.id,
  anchors: pathToAnchors(path).anchors.flat().map((a) => ({ x: a.x, y: a.y })),
  normals: anchorNormals(path),
  widths,
  fallback: target.fallback,
  drawn: drawnWidthsOf(target, path, widths),
  ...(grab ? { grab } : {}),
});

const restingFocus = (target: GirthTarget): GirthFocus =>
  focusOf(target, target.path, widthsOf(target, pathToAnchors(target.path).anchors.flat().length));

/** The focuses a drag in flight shows, which hold its preview rather than the scene. */
const live = new WeakSet<GirthFocus>();

const sameAnchors = (a: readonly Point[], b: readonly Point[]) =>
  a.length === b.length && a.every((p, i) => p.x === b[i].x && p.y === b[i].y);

/** `focus` read again from `scene` after it changed: its stroke as it is now, keeping the grab point while the
 *  anchors are where they were, or null once the stroke is gone. A drag's own focus is left as it is. */
export function refocused(scene: AnyScene, focus: GirthFocus, scale: number): GirthFocus | null {
  if (live.has(focus) || focus.id === undefined) return focus;
  const target = girthTargetOf(scene, focus.id, scale);
  if (!target) return null;
  const rest = restingFocus(target);
  return focus.grab && sameAnchors(rest.anchors, focus.anchors) ? { ...rest, grab: focus.grab } : rest;
}

/** The focus as it was, less its grab point. */
function dropGrab(env: GirthEnv): void {
  const last = env.focus();
  if (!last?.grab) return;
  const { grab: _grab, ...rest } = last;
  void _grab;
  env.setFocus(rest);
}

function commit(deps: ActionDeps, grip: GirthGrip, widths: readonly VertexWidth[]): void {
  const next = storedWith(grip, widths);
  if (next) commitOps(deps, reshapeTo(grip.target.node, next, LABEL), LABEL);
}

/** Where the edge `grip` holds crosses its normal with `widths`, the join there included; `moved` out along it where
 *  the stroke draws nothing at the width point. */
function edgeOf(grip: GirthGrip, widths: readonly VertexWidth[], moved: number): Point {
  const sides = outlineAt(grip.target, grip.path, widths, (i) => i === grip.index)[grip.index];
  const out = sides ? sides[grip.side] : moved * grip.factor;
  return { x: grip.at.x + grip.normal.x * out, y: grip.at.y + grip.normal.y * out };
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
  const widths = [...grip.widths];
  widths[grip.index] = draggedWidth(grip, moved, (params?.oneSided === true) !== alt);
  return { widths, moved };
}

/** The set width point a click at the press in `params` clears: its stroke, the stroke's widths, and its index. */
function planClear(
  deps: ActionDeps, env: GirthEnv, params: Readonly<Pick<ImmediateParams, 'press'>> | undefined,
): { target: GirthTarget; widths: VertexWidth[]; index: number } | null {
  const press = params?.press;
  const at = found(deps, env);
  if (!at || !press) return null;
  const hit = setWidthPointAt(at.scene, press.x, press.y, at.scale, at.reach);
  if (!hit) return null;
  const { target, index } = hit;
  return { target, widths: widthsOf(target, pathToAnchors(target.path).anchors.flat().length), index };
}

function dragAction(env: GirthEnv): OngoingInvoker<GirthDragParams> {
  return {
    timing: 'ongoing',
    start: ({ deps, drag, world }, opts) => {
      const press = drag?.start ?? world;
      const read = () => resolveParams(opts?.params);
      // A replay reads the scale the press saw, so a zoom since changes no grip.
      const scale = viewScaleOf(deps);
      const grip = gripFor(deps, env, press, scale, read());
      if (!grip) return {};
      let widths: VertexWidth[] | null = null;
      let preview: { pose: unknown; data: unknown } | null = null;
      let last: { p: Point; alt: boolean } | null = null;
      // The focus this drag last showed: one replaced or cleared meanwhile, as deactivation clears it, stays so.
      let shown: GirthFocus | null = null;
      const show = (next: GirthFocus) => {
        shown = next;
        live.add(next);
        env.setFocus(next);
      };
      show(focusOf(grip.target, grip.path, grip.widths, { edge: edgeOf(grip, grip.widths, grip.start[grip.side]), at: grip.at }));
      const follow = (p: Point, alt: boolean) => {
        last = { p, alt };
        const next = widthsAt(grip, press, p, alt, read());
        widths = next.widths;
        preview = storedWith(grip, widths);
        show(focusOf(grip.target, grip.path, widths, { edge: edgeOf(grip, widths, next.moved), at: grip.at }));
      };
      return {
        kind: GIRTH_DRAG_ID,
        onMove: (move) => follow(move.drag?.current ?? move.world, move.modifiers.alt),
        // The dispatcher hands `onEnd` a context with empty deps.
        onEnd: (end, reason) => {
          // A release is a sample of its own, its modifiers included, but one that never moved drags nothing.
          const p = end.drag?.current;
          if (reason === 'commit' && p && (last || p.x !== press.x || p.y !== press.y)) follow(p, end.modifiers.alt);
          const done = widths;
          widths = null;
          preview = null;
          if (reason === 'cancel' || done === null) {
            if (env.focus() === shown) env.setFocus(restingFocus(grip.target));
            return;
          }
          commit(deps, grip, done);
          env.setFocus(focusOf(grip.target, grip.path, done));
        },
        replay: (params) => {
          const again = last && gripFor(deps, env, press, scale, params);
          if (!last || !again) return;
          const { widths: done } = widthsAt(again, press, last.p, last.alt, params);
          commit(deps, again, done);
          env.setFocus(focusOf(again.target, again.path, done));
        },
        previewIds: () => (preview ? [grip.target.id] : null),
        previewPose: (id: string) => (preview && id === grip.target.id ? preview.pose : null),
        previewData: (id: string) => (preview && id === grip.target.id ? preview.data : null),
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
          const { target, widths, index } = plan;
          widths[index] = NaN;
          const grip: GirthGrip = {
            target, path: target.path, widths, index, at: { x: 0, y: 0 }, inserted: false,
            side: 'right', normal: { x: 0, y: 1 }, start: { left: 0, right: 0 }, factor: 1,
          };
          commit(deps, grip, widths);
          env.setFocus(focusOf(target, target.path, widths));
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
          env.setFocus({ ...restingFocus(hit.target), grab: { edge: hit.edge.outline, at: hit.at } });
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
