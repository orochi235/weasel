import { useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useLatest } from '@weasel-js/react';
import type { Action, ActionDeps, ModifierState } from '@weasel-js/routing';
import { ActionDisabledReason, defineAction } from '@weasel-js/routing';
import { cursorFor } from '@weasel-js/cursor';
import { boundsOfPath, isSpiroKind, withinPxRadius, type SpiroKind, type SpiroPoint } from '@weasel-js/geom';
import { defineTool, pointSnap, commitSelectionFrom, snapMods, type Tool } from '@weasel-js/core';
import { useCloseReachPx } from '../pen/closeReach';
import { PEN_CLOSE_HIT_PX } from '../pen/penPreviewLayer';
import { icon } from '../icons.gen';
import { keysMatch } from '../shared/keysMatch';
import { createSpiroPreviewLayer, type SpiroPreviewState } from './spiroPreviewLayer';
import { spiroNodeData } from './spiroShape';
import type {} from '../actionParamSchema';
import { createPointerFollower } from '@weasel-js/editing';

/** Options for {@link useSpiroTool}. */
export interface UseSpiroToolOptions {
  /** Select the new curve once it commits. Default `true`. */
  autoSelect?: boolean;
  /** Screen-px radius of "click the first point to close". Default: the pen's, `targets.penCloseHitPx`. */
  closeHitRadius?: number;
}

/** The spiro tool's state between gestures: the points placed so far. */
interface SpiroScratch extends SpiroPreviewState {
  points: SpiroPoint[];
}

const fresh = (): SpiroScratch => ({ points: [], cursor: null, closeHint: false });

/** What {@link spiroActions} reads and writes of the tool's hook. */
interface SpiroActionsHost {
  /** The points placed so far. */
  scratch(): SpiroScratch;
  /** Drop every point placed. */
  reset(): void;
  options(): { autoSelect: boolean };
  repaint(): void;
}

const NO_KEYS: ModifierState = { alt: false, ctrl: false, meta: false, shift: false };

/** What the click that finishes the curve open is held with. */
const FINISH_CLICK_MODS = { mod: true, shift: 'optional' } as const;

/** What the click that places a corner is held with. */
const CORNER_CLICK_MODS = { alt: true, shift: 'optional' } as const;

/** The kind of point a click made with `keys` held places: what the cursor previews. */
const kindClickedWith = (keys: ModifierState): SpiroKind => (keysMatch(keys, CORNER_CLICK_MODS) ? 'corner' : 'smooth');

/** The spiro tool's actions; `discard`, which drops every point placed and
 *  ends the cursor's pointer follow and snap session; and `reach`, which sets how near the first point, in screen px, a
 *  click closes the curve, aiming the hint of one in progress again. Each point placed, and the
 *  cursor, snaps through the `snap` dep's `point` sessions about the point placed before. */
function spiroActions(host: SpiroActionsHost): { actions: Action[]; discard(): void; reach(px: number): void } {
  const s = host.scratch;
  let closePx = PEN_CLOSE_HIT_PX;
  // The deps last followed through, whose camera and snap the cursor reads.
  let followed: ActionDeps | undefined;
  const snaps = pointSnap();
  const nearFirst = (x: number, y: number, view: ActionDeps['view']): boolean => {
    const { points } = s();
    if (points.length < 3) return false;
    const scale = view?.get().scale ?? { x: 1, y: 1 };
    return withinPxRadius(points[0].x - x, points[0].y - y, closePx, scale);
  };
  // The cursor the preview solves through, following the pointer while points are placed.
  const follower = createPointerFollower(() => track());
  const track = (): void => {
    const scratch = s();
    if (scratch.points.length === 0) follower.unfollow();
    const at = scratch.points.length > 0 ? follower.pointer()?.get() ?? null : null;
    if (!at) snaps.stop();
    const view = (at && followed?.rootView?.viewFor?.(at.viewId)) ?? followed?.view;
    const keys = follower.held()?.get() ?? NO_KEYS;
    const p = at ? snaps.trail(followed?.snap, at.world, at.viewId, scratch.points.at(-1), snapMods({ modifiers: keys })) : null;
    scratch.cursor = p ? { ...p, kind: kindClickedWith(keys) } : null;
    scratch.closeHint = p !== null && nearFirst(p.x, p.y, view) && !keysMatch(keys, FINISH_CLICK_MODS);
    host.repaint();
  };
  // An insert refused, by an absent `insert` dep or one answering null, keeps the points to finish again.
  const commit = (deps: ActionDeps, closed: boolean): void => {
    const { points } = s();
    if (points.length >= 2) {
      const { path, representation } = spiroNodeData([{ points, closed }]);
      const select = host.options().autoSelect ? commitSelectionFrom(deps.operands) : undefined;
      const id = deps.insert?.commit(boundsOfPath(path), { kind: 'path', path, closed, data: { representation } }, undefined, select);
      if (id === null || id === undefined) { track(); return; }
    }
    host.reset();
    track();
  };
  const placing = () => (s().points.length > 0 ? true : ActionDisabledReason.NotApplicable);
  const discard = (): void => { host.reset(); track(); };
  const reach = (px: number): void => {
    closePx = px;
    if (s().points.length > 0) track();
  };

  const actions: Action[] = [
    defineAction<'spiro.placePoint'>({
      id: 'spiro.placePoint',
      label: 'Spiro — place point',
      eligible: { capability: 'path.create' },
      requires: ['view', 'rootView', 'pointer', 'heldModifiers', 'insert', 'operands', 'snap'],
      invoker: {
        timing: 'immediate',
        run: (deps, p) => {
          const press = p?.press;
          if (!press) return;
          followed = deps;
          follower.follow(deps.pointer, deps.heldModifiers);
          const mods = snapMods({ modifiers: p.mods ?? NO_KEYS });
          const at = snaps.place(deps.snap, press, mods, s().points.at(-1)).point;
          if (nearFirst(at.x, at.y, deps.view)) return commit(deps, true);
          const kind: SpiroKind = isSpiroKind(p.kind) ? p.kind : 'smooth';
          s().points.push({ x: at.x, y: at.y, kind });
          track();
        },
      },
    }),
    defineAction<'spiro.finish'>({
      id: 'spiro.finish',
      label: 'Spiro — finish open curve',
      eligible: { capability: 'path.create' },
      requires: ['insert', 'operands'],
      enabled: placing,
      invoker: {
        timing: 'immediate',
        run: (deps, params) => {
          // A double click arrives after both its clicks, the second of which placed a point.
          if (params?.viaDoubleClick) s().points.pop();
          commit(deps, false);
        },
      },
    }),
    {
      id: 'spiro.removeLast',
      label: 'Spiro — take back the last point',
      eligible: { capability: 'path.create' },
      enabled: placing,
      invoker: { timing: 'immediate', run: () => { s().points.pop(); track(); } },
    },
    {
      id: 'spiro.cancel',
      label: 'Spiro — discard curve',
      eligible: { capability: 'path.create' },
      // Declining with nothing placed passes Escape on to `escape`.
      enabled: placing,
      invoker: { timing: 'immediate', run: discard },
    },
  ];
  return { actions, discard, reach };
}

/**
 * Active-slot Tool that draws a spiro curve (`solveSpiro`) by placing its
 * on-curve points: each click places one, of the kind `params.kind` of the
 * `spiro.placePoint` action (default `'smooth'`; Alt-click places a corner),
 * and the preview solves the curve through the points and the cursor as it
 * moves. Clicking the first point of three or more closes the curve; Enter,
 * a double-click or Mod-click finishes it open; Backspace takes back the last
 * point and Escape discards them all, as does switching tools.
 *
 * The curve is inserted through the `insert` dep as a `'path'`, its spiro
 * form beside it on `data.representation`, so a consumer shapes the node by
 * overriding that dep. With `pathTools.spiro` on, path edit then edits its points
 * (`spiroRepresentation`).
 */
export function useSpiroTool(options: UseSpiroToolOptions = {}): Tool {
  const { autoSelect = true } = options;
  const closePx = useCloseReachPx(options.closeHitRadius);
  const opts = useLatest({ autoSelect });
  const scratchRef = useRef<SpiroScratch | null>(null);
  if (scratchRef.current === null) scratchRef.current = fresh();
  const [, forceRender] = useReducer((n: number) => n + 1, 0);
  const [overlay] = useState(() => createSpiroPreviewLayer({ state: () => scratchRef.current! }));

  const { actions, discard, reach } = useMemo(() => spiroActions({
    scratch: () => scratchRef.current!,
    reset: () => { scratchRef.current = fresh(); },
    options: () => opts.current,
    repaint: forceRender,
  }), [opts]);
  useLayoutEffect(() => { reach(closePx); }, [reach, closePx]);

  return useMemo(() => defineTool({
    id: 'spiro',
    keybinding: { key: 'P', shift: true },
    capabilities: ['path.create'],
    hookName: 'useSpiroTool',
    cursor: () => (scratchRef.current?.closeHint ? 'pointer' : cursorFor('pen', { fallback: 'crosshair' })),
    presentation: { label: 'Spiro', icon: icon('spiro'), group: 'draw' },
    actions,
    overlay,
    overlayPosition: 'before-selection',
    onDeactivate: discard,
    bindings: [
      { spec: { kind: 'click', mods: { shift: 'optional' } }, actionId: 'spiro.placePoint', opts: { id: 'spiro.placePoint' } },
      { spec: { kind: 'click', mods: CORNER_CLICK_MODS }, actionId: 'spiro.placePoint', opts: { id: 'spiro.placeCorner', params: { kind: 'corner' } } },
      { spec: { kind: 'click', mods: FINISH_CLICK_MODS }, actionId: 'spiro.finish', opts: { id: 'spiro.finish.click' } },
      { spec: { kind: 'doubleClick', mods: { shift: 'optional', alt: 'optional' } }, actionId: 'spiro.finish', opts: { id: 'spiro.finish.doubleClick', params: { viaDoubleClick: true } } },
      { spec: { kind: 'key', key: 'Enter' }, actionId: 'spiro.finish', opts: { id: 'spiro.finish.key' } },
      { spec: { kind: 'key', key: 'Backspace' }, actionId: 'spiro.removeLast', opts: { id: 'spiro.removeLast' } },
      { spec: { kind: 'key', key: 'Escape' }, actionId: 'spiro.cancel', opts: { id: 'spiro.cancel' } },
    ],
  }), [actions, discard, overlay]);
}
