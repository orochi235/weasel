import {
  ActionDisabledReason, defineAction, type Action, type ImmediateParams, type WorldPoint,
} from '@weasel-js/routing';
import { ANY_MODS } from '@weasel-js/gestures';
import { OCTANT_SPLINE_MAX_ANCHORS, OCTANT_SPLINE_MIN_ANCHORS } from '@weasel-js/ui/components/Badge/geometry';
import type { SplineAnchor, SplineMode } from './splineAnchors';
import {
  dotRadius, DOT_STROKE, dragEnd, dragInterior, insertionAt, normalAxisAt, polarPoint, projectOntoAxis, sToTheta, wheelWeight,
  type Point,
} from './splineGeometry';

declare module '@weasel-js/routing' {
  interface ActionParamSchema {
    'badge-spline.insert': Pick<ImmediateParams, 'world'>;
    'badge-spline.remove': Pick<ImmediateParams, 'world'>;
    'badge-spline.weigh': Pick<ImmediateParams, 'world' | 'deltaY' | 'deltaMode'>;
  }
}

/** How near a dot's center, in editor units, a press has to land to take it, however small the dot is drawn. */
const HIT_RADIUS = 3;
/** A pause in the wheel this long ends its scroll, so what fell short of a notch is dropped. */
const WHEEL_PAUSE_MS = 500;

/** What the editor's actions read and write, current on every event. */
export interface SplineEditorInput {
  mode: SplineMode;
  /** Set, every action stands down: the curve is shown, not edited. */
  disabled?: boolean;
  /** Whether the curve bends by its end anchors' weights; unset, it does. Where it does not, an end has no weight to edit. */
  weighsEnds?: boolean;
  anchors: readonly SplineAnchor[];
  /** The curve as drawn, which a Shift-drag's normal is taken from. */
  samples: readonly Point[];
  /** Anchor `idx` moved to `anchor`, as a drag passes through. */
  draft(idx: number, anchor: SplineAnchor): void;
  /** Anchor `idx` settled at `anchor`: a drag's end, or a single edit. */
  commit(idx: number, anchor: SplineAnchor): void;
  remove(idx: number): void;
  insert(s: number, r: number): void;
  /** The anchor a drag holds, or `null` once it lets go. */
  setActive(idx: number | null): void;
}

/** How close two dots' distances from a press are to count as a tie, as for dots drawn at one point. */
const TIE = 1e-9;

/**
 * The dot under `at`, nearest first, or -1. Dots as near as each other, as several at the center are, go to the one
 * whose curve angle is nearest the press's angle about the center, so a press on its side reaches each; the later
 * index where those tie too.
 */
export function anchorAt(input: Pick<SplineEditorInput, 'mode' | 'anchors'>, at: WorldPoint | undefined): number {
  if (!at) return -1;
  const pressAngle = Math.atan2(-at.y, at.x);
  let best = -1;
  let bestD = Infinity;
  let bestTurn = Infinity;
  input.anchors.forEach((anchor, idx) => {
    const p = polarPoint(input.mode, anchor.s, anchor.r);
    const d = Math.hypot(p.x - at.x, p.y - at.y);
    // A heavy dot is drawn wider than the hit radius, and its whole drawn ring takes the press.
    const reach = Math.max(HIT_RADIUS, dotRadius(anchor.w) + DOT_STROKE / 2);
    if (d > reach || d > bestD + TIE) return;
    const turn = Math.abs(sToTheta(input.mode, anchor.s) - pressAngle);
    if (d < bestD - TIE || turn <= bestTurn) {
      best = idx;
      bestD = d;
      bestTurn = turn;
    }
  });
  return best;
}

const pinned = (input: Pick<SplineEditorInput, 'anchors'>, idx: number): boolean => idx === 0 || idx === input.anchors.length - 1;

/** Whether anchor `idx`'s weight bends the curve, so an edit may change it. */
export const weighable = (input: Pick<SplineEditorInput, 'anchors' | 'weighsEnds'>, idx: number): boolean =>
  input.weighsEnds !== false || !pinned(input, idx);

const on = (ok: boolean) => (ok ? true : ActionDisabledReason.NotApplicable);

/** The dot under `at` that an edit may take: -1 over no dot, and always while the editor is disabled. */
export const editableAt = (input: Pick<SplineEditorInput, 'mode' | 'anchors' | 'disabled'>, at: WorldPoint | undefined): number =>
  (input.disabled ? -1 : anchorAt(input, at));

/**
 * The curve editor's input as actions on its own dispatcher, whose world is the editor's view box: drag a dot to
 * move it (Shift locks it to the curve's normal), Alt-click to insert one, right-click an interior dot to remove
 * it, and scroll over a dot to change its weight. A drag drafts every move and commits once, as one step.
 */
export function splineEditorActions(input: { readonly current: SplineEditorInput }): Action[] {
  const move: Action = {
    id: 'badge-spline.move',
    label: 'Move anchor',
    defaultBinding: { kind: 'drag', mods: ANY_MODS },
    enabled: (_deps, at) => on(editableAt(input.current, at) >= 0),
    invoker: {
      timing: 'ongoing',
      start(ctx) {
        const now = input.current;
        const press = ctx.drag?.start ?? ctx.world;
        const idx = editableAt(now, press);
        if (idx < 0) return {};
        const original = now.anchors[idx]!;
        const end = pinned(now, idx) ? (idx === 0 ? 'first' : 'last') : null;
        const center = polarPoint(now.mode, original.s, original.r);
        const axis = ctx.modifiers.shift && !end ? normalAxisAt(now.samples, center, sToTheta(now.mode, original.s)) : null;
        /** Where the anchor lands with the pointer at `world`: moved by the drag's travel from the press. */
        const placed = (world: WorldPoint) => {
          const live = input.current;
          const to = { x: center.x + world.x - press.x, y: center.y + world.y - press.y };
          return end
            ? dragEnd(live.mode, end, to, original.w)
            : dragInterior(live.mode, live.anchors, idx, axis ? projectOntoAxis(axis, to) : to);
        };
        // A count change mid-drag (the slider, under another pointer) replaces the anchor this drag holds by index.
        const count = now.anchors.length;
        const gone = () => input.current.anchors.length !== count;
        now.setActive(idx);
        return {
          kind: 'anchor-move',
          onMove(step) {
            // Passing the drag on, with nothing else to take it, ends it as a cancel.
            if (gone()) return 'pass';
            input.current.draft(idx, placed(step.world));
            return undefined;
          },
          onEnd(release, how) {
            const live = input.current;
            live.setActive(null);
            if (!gone()) live.commit(idx, how === 'commit' ? placed(release.world) : original);
          },
        };
      },
    },
  };

  const insert: Action = defineAction({
    id: 'badge-spline.insert',
    label: 'Insert anchor',
    defaultBinding: { kind: 'click', mods: { alt: true } },
    enabled: () => on(!input.current.disabled && input.current.anchors.length < OCTANT_SPLINE_MAX_ANCHORS),
    invoker: {
      timing: 'immediate',
      run(_deps, params) {
        const world = params?.world;
        if (!world || input.current.disabled) return 'pass';
        const at = insertionAt(input.current.mode, world);
        input.current.insert(at.s, at.r);
        return undefined;
      },
    },
  });

  const remove: Action = defineAction({
    id: 'badge-spline.remove',
    label: 'Remove anchor',
    defaultBinding: { kind: 'contextMenu' },
    enabled: (_deps, at) => {
      const now = input.current;
      const idx = editableAt(now, at);
      return on(idx >= 0 && !pinned(now, idx) && now.anchors.length > OCTANT_SPLINE_MIN_ANCHORS);
    },
    invoker: {
      timing: 'immediate',
      run(_deps, params) {
        const idx = editableAt(input.current, params?.world);
        if (idx < 0) return 'pass';
        input.current.remove(idx);
        return undefined;
      },
    },
  });

  // The turn short of a notch, kept for the next event of the same scroll over the same dot.
  let wheel = { idx: -1, s: Number.NaN, mode: 0, at: 0, carry: 0 };
  const weigh: Action = defineAction({
    id: 'badge-spline.weigh',
    label: 'Change anchor weight',
    defaultBinding: { kind: 'wheel' },
    enabled: (_deps, at) => {
      const idx = editableAt(input.current, at);
      return on(idx >= 0 && weighable(input.current, idx));
    },
    invoker: {
      timing: 'immediate',
      run(_deps, params) {
        const { world, deltaY = 0, deltaMode = 0 } = params ?? {};
        const now = input.current;
        const idx = editableAt(now, world);
        // A sideways scroll has no weight change to make, so it passes on rather than writing an empty step.
        if (idx < 0 || deltaY === 0 || !weighable(now, idx)) return 'pass';
        const anchor = now.anchors[idx]!;
        const at = Date.now();
        const same = wheel.idx === idx && wheel.s === anchor.s && wheel.mode === deltaMode && at - wheel.at <= WHEEL_PAUSE_MS;
        const next = wheelWeight(anchor.w, deltaY, same ? wheel.carry : 0, deltaMode);
        wheel = { idx, s: anchor.s, mode: deltaMode, at, carry: next.carry };
        if (next.w !== anchor.w) now.commit(idx, { ...anchor, w: next.w });
        return undefined;
      },
    },
  });

  return [move, insert, remove, weigh];
}
