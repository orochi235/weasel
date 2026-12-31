import { useMemo } from 'react';
import { useLatest } from '@weasel-js/react';
import type { Tool } from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import type { LayerEnumerableAdapter, MoveAdapter, AreaSelectAdapter, PoseDescriptor } from '@weasel-js/core/engine';
import { topmostOf, rangeAmong } from '@weasel-js/core';
import { defineTool } from '@weasel-js/routing';
import type { Action, SelectionApi, WorldPoint } from '@weasel-js/routing';
import { holderOf } from '@weasel-js/select';
import { ANY_MODS } from '@weasel-js/gestures';
import { createSelectPickAction } from './selectPick';
import { createCollapseDeferredAction, createDeferredClicks } from './collapseDeferred';
import { GROUP_LEAVE_PRESS_BINDING } from './groupEntry';
import { createSelectDeepAction } from './selectDeep';
import { isBodyOffChrome, isEmptyOffChrome } from './selectionContributions';
import { icon } from '../../icons.gen';
import type {} from '@weasel-js/core';

/** Options for `useSelectTool`: how a point resolves to nodes, and how a
 *  click chooses among them. */
export interface UseSelectToolOptions<TPose> {
  /** Return ids of all objects whose painted body covers `world`, bottom
   *  first, in the order the view paints them. The tool collapses parent/child
   *  overlap via `topmostOf` and takes the last id left: the order given
   *  decides, and the adapter's `compareZ` or `getZIndex` is not asked, so a
   *  view that reorders layers is picked as it paints. `usePickerSelectTool` needs
   *  it; `useSelectTool`, when omitted, walks the adapter's tree testing each
   *  leaf's pose box, or its painted silhouette under `leafPicking: 'silhouette'`. `viewId` is the view the press
   *  landed in, where the host routes views. */
  pickEvery?: (world: WorldPoint, viewId?: string | null) => string[];
  /** Optional alt-aware selection-update hit returning the single id the
   *  click should act on. It chooses only among the nodes the hit test puts
   *  under the pointer: a press the dispatcher classifies as empty never
   *  reaches it. For bigger targets, widen the hit test (`pickTolerance`). */
  pickBest?: (world: WorldPoint, alt: boolean, selection: readonly string[], viewId?: string | null) => string | null;
  /** How to read poses for the default `pickEvery` and `between`. Default
   *  `AUTO_POSE_DESCRIPTOR`. */
  poseDescriptor?: PoseDescriptor<TPose>;
  /**
   * How the default `pickEvery` decides a **leaf** node covers the pointer.
   * Ignored when `pickEvery` is supplied.
   *
   * - `'aabb'` (default) — the pose rect: a click anywhere in the bounding
   *   box selects the node.
   * - `'silhouette'` — the pose rect as a pre-test, then the ink the painter
   *   lays down: `findShapeSilhouette` filled or not per the painter's `ink`,
   *   plus its outline widened by the stroke half-width and `pickTolerance`.
   *   A click inside the bounding box but outside the drawn shape misses —
   *   the concave notch of a star, the corner outside an ellipse, the blank
   *   half of a text box — while a click on the thin outline of an unfilled
   *   shape hits.
   *
   * Container nodes already consult their silhouette unconditionally (it is
   * how their clip is derived). A painter with no `silhouette` falls back to
   * the AABB.
   */
  leafPicking?: 'aabb' | 'silhouette';
  /**
   * Grab slop around a shape's outline, in **world** units. Default 0.
   *
   * Consulted under `leafPicking: 'silhouette'`, and under `'aabb'` for a node
   * that derives its path (a connector route), as slop around that path's
   * box: a straight horizontal or vertical route has a box with no area, and
   * is hit only within this distance of its line. World units because
   * this hook has no view; `<SceneCanvas>` takes a screen-pixel figure
   * (`geometry.pickTolerancePx`) and divides by scale on its own pick path.
   * Without some slop a hairline outline is an unhittable target.
   */
  pickTolerance?: number;
  /** Painted alpha per node in the view this tool picks for. A node painted
   *  at alpha 0 is not under the pointer, nor in a range. Read by the default
   *  `pickEvery` and `between`. */
  alphaOf?: (id: string) => number;
  /** Whether a node's `layer` reaches the screen in the view this tool picks
   *  for. Read by the default `pickEvery` and `between`. */
  layerIsPainted?: (layer: string) => boolean;
  /** Where the view this tool picks for paints each layer, higher being nearer the top, or null for
   *  the adapter's own order. Read by the default `pickEvery` and `between`. */
  layerRanks?: () => ReadonlyMap<string, number> | null;
  /** The camera of the view this tool picks for. With it, a node on an
   *  adapter layer carrying `parallax` (`getLayers`) is picked where that
   *  camera's plane paints it; without it, every layer is taken to move with
   *  the camera. Read by the default `pickEvery` and `between`. */
  getView?: () => View | null;
  /**
   * When this returns true, a toggle or range click must NOT change the
   * node selection.
   *
   * `<SceneCanvas>` wires it to "a path is in anchor-edit mode", where
   * Shift-click means "add this anchor to the anchor selection". Without
   * the lock the same click also toggles the edited node out of the node
   * selection, and the `editAnchors` dep treats that as the edit target
   * disappearing.
   *
   * Only extend-clicks are locked. A plain click still re-selects, so
   * clicking a different node exits edit mode as usual.
   */
  extendClickLocked?: () => boolean;
  /**
   * The nodes a range from `from` to `to` covers. The tool keeps those a press there could
   * select itself, so a range takes a group whole, and inside an entered group stays in it.
   * `useSelectTool` defaults it to every node whose center lies in the box the two span;
   * without it a range walks the selection's own order.
   */
  between?: (from: string, to: string, viewId?: string | null) => readonly string[];
}

/** Intersection of the move + area-select adapter interfaces.
 *  Resize and rotate run through `resizeAction` / `rotateAction`. */
export type SelectAdapter<TNode extends { id: string }, TPose> =
  MoveAdapter<TNode, TPose>
  & AreaSelectAdapter
  & LayerEnumerableAdapter;

/** The routed view as a trailing argument, or none: a pick no view was routed for is asked as before. */
function routed(viewId: string | null | undefined): [] | [string | null] {
  return viewId === undefined ? [] : [viewId];
}

// Declarative bindings for the gesture dispatcher. The select tool
// only chooses: press → classify + select, release → collapse a
// deferred multi-click, empty drag → marquee, click on empty → clear.
// Moving, cloning, resizing and rotating the selection are ambient
// bindings owned by the selection (`selectionContributions.ts`), so
// they run under any tool that leaves the gesture unclaimed.
const SELECT_TOOL_BINDINGS = [
  // Cmd+Alt-press selects the node itself, past every group. It outranks
  // `select.pick` because a required modifier counts in specificity.
  {
    spec: {
      kind: 'pointerDown' as const,
      target: { kindOf: isBodyOffChrome },
      mods: { mod: true, alt: true, shift: 'optional' as const },
    },
    actionId: 'select.deep',
    opts: { id: 'select.deep' },
  },
  // Every press that landed on the scene rather than on chrome. It
  // classifies the press and applies the selection change, and it does
  // not consume the gesture — the same press goes on to open a drag or
  // synthesize a click.
  //
  // The no-affordance target is load-bearing twice over. A press on a
  // resize handle, a rotate ring, a path anchor, or a registered
  // layer's own chrome is not a body pick, and re-picking underneath
  // it would change the selection the user was about to act on. And
  // because it is expressed in the SPEC rather than as an early
  // return in the action, the press falls through to whatever owns
  // that chrome instead of being consumed here — which is how an
  // ambient binding (`@weasel-js/hud`) gets to see it at all.
  //
  // Modifiers are all `'optional'` because they are *data* here
  // (forwarded to `SelectionApi.applyClick`) rather than a route.
  {
    spec: {
      kind: 'pointerDown' as const,
      target: { kindOf: isBodyOffChrome },
      mods: ANY_MODS,
    },
    actionId: 'select.pick',
    opts: { id: 'select.pick' },
  },
  // Release half of the deferred multi-click, modifiers as above. On a node
  // only: a drag leaves a deferral unspent, and a click on empty must clear.
  {
    spec: {
      kind: 'click' as const,
      target: { kindOf: isBodyOffChrome },
      mods: ANY_MODS,
    },
    actionId: 'select.collapseDeferred',
    opts: { id: 'select.collapseDeferred' },
  },
  GROUP_LEAVE_PRESS_BINDING,
  // Empty drag → marquee, adding to the selection with Shift held. `isEmptyOffChrome` rather than a bare `'empty'`
  // target: the ambient bindings that own the handles rank below this
  // active one, so `'empty'` took drags that start on them.
  {
    spec: { kind: 'drag' as const, target: { kindOf: isEmptyOffChrome }, mods: { shift: 'optional' as const } },
    actionId: 'areaSelect',
    opts: { id: 'select.marquee' },
  },
  // resize/rotate bind only drag (no click), so a click on either handle
  // (body genuinely empty) would hit target:'empty' and wrongly clear selection.
  {
    spec: { kind: 'click' as const, target: { kindOf: isEmptyOffChrome }, mods: {} },
    actionId: 'clearSelection',
    opts: { id: 'select.clearOnClick' },
  },
];

/** The select tool over a picker the host supplies (`pickEvery`), with no
 *  2D default: what a host that is not a 2D canvas builds on. `useSelectTool`
 *  is this with the kit's adapter walk as the default picker.
 *
 *  Active-slot Tool:
 *  - `select.pick` classifies the press (pointerDown) — it runs the tool's own
 *    pickBest/pickEvery so click semantics (selection replace, extend,
 *    deferred collapse) live in one place.
 *  - an empty drag marquees (`areaSelect`) and a click on empty clears the
 *    selection (`clearSelection`); the marquee renders via the dispatcher
 *    overlay layer, driven by areaSelectAction's `overlay()`.
 *  - moving and transforming the selection are not the tool's: they are the
 *    ambient bindings in `selectionContributions.ts`.
 *
 *  The empty-canvas click and marquee, like the ambient move bindings, read the
 *  body class the dispatcher's `classifyTarget` reports. A host on its own
 *  dispatcher wires one that answers `'empty'` where `pickEvery` finds nothing,
 *  or a press there neither clears the selection nor starts a marquee.
 *
 *  `actions` joins the tool's own: a host that can box a group passes `group.leave` (`createLeaveGroupAction`), which
 *  the tool's press outside an entered group binds, so the tool brings it rather than relying on a group entry.
 */
export function createPickerSelectTool<TNode extends { id: string }, TPose>(
  adapter: () => SelectAdapter<TNode, TPose>,
  options: () => UseSelectToolOptions<TPose> & Required<Pick<UseSelectToolOptions<TPose>, 'pickEvery'>>,
  more: { actions?: readonly Action[] } = {},
): Tool {
  // The click a press inside a multi-selection, or a selected group, held back: the user may be starting a drag of the
  // whole set. Written by `select.pick`, spent by `select.collapseDeferred` on release, per canvas.
  const deferrals = createDeferredClicks();

  // The node under a point, before any group above it is considered.
  const pickHit = (world: WorldPoint, alt: boolean, sel: readonly string[], viewId?: string | null): string | null => {
    const opts = options();
    const route = routed(viewId);
    const chosen = opts.pickBest?.(world, alt, sel, ...route);
    if (chosen === null) return null;
    const ids = opts.pickEvery(world, ...route);
    if (ids.length === 0) return null;
    // `pickEvery`'s order is the view's paint order, layer ranks included: it decides, once a child has beaten its
    // own ancestor, and the adapter's own depth is not asked again.
    const tree = adapter();
    const getParent = (id: string) => tree.getParent(id);
    if (chosen !== undefined) {
      if (ids.includes(chosen)) return chosen;
      const candidate = new Set([chosen]);
      if (ids.some((id) => holderOf(candidate, id, getParent) !== null)) return chosen;
    }
    return topmostOf(ids, { getParent }) ?? ids[ids.length - 1]!;
  };

  const extendLocked = () => options().extendClickLocked?.() === true;
  const settled = (selection: SelectionApi) => { deferrals.hold(selection, null); };
  // A range among what a press inside `level` selects.
  const rangeIn = (level: string | null, viewId?: string | null) => {
    const between = options().between;
    if (!between) return undefined;
    return rangeAmong((from, to) => between(from, to, viewId), adapter(), level);
  };
  const deepAction = createSelectDeepAction({
    pickHit, extendLocked, settled, rangeAt: (hit, viewId) => rangeIn(adapter().getParent(hit), viewId),
  });
  const pickAction = createSelectPickAction({
    pickHit, extendLocked, rangeIn,
    tree: () => adapter(),
    pressed: (selection, deferred) => { deferrals.hold(selection, deferred); },
  });
  const collapseDeferredAction = createCollapseDeferredAction(deferrals);

  return defineTool({
    id: 'select',
    keybinding: { key: 'V' },
    capabilities: ['node.select'],
    hookName: 'useSelectTool',
    // The mid-gesture cursors live on the actions that own those gestures
    // (`moveAction.activeCursor`, `areaSelectAction.activeCursor`).
    cursor: 'default',
    presentation: {
      label: 'Select',
      icon: icon('select'),
      group: 'select',
    },
    actions: [pickAction, deepAction, collapseDeferredAction, ...(more.actions ?? [])],
    bindings: SELECT_TOOL_BINDINGS,
  });
}

/** {@link createPickerSelectTool} for the life of the calling component, reading `adapter` and `options` live. */
export function usePickerSelectTool<TNode extends { id: string }, TPose>(
  adapter: SelectAdapter<TNode, TPose>,
  options: UseSelectToolOptions<TPose> & Required<Pick<UseSelectToolOptions<TPose>, 'pickEvery'>>,
): Tool {
  const liveAdapter = useLatest(adapter);
  const liveOptions = useLatest(options);
  return useMemo(
    () => createPickerSelectTool(() => liveAdapter.current, () => liveOptions.current),
    [liveAdapter, liveOptions],
  );
}
