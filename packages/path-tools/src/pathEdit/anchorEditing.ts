/**
 * Anchor-editing Actions beyond the drag itself — the keyboard and
 * marquee half of path editing.
 *
 * ## Why these don't collide with their node-level counterparts
 *
 * Each has a node-level twin bound to the same gesture: `deleteAction`
 * (Delete/Backspace), `nudge.*` (arrows), `areaSelectAction` (drag on
 * empty). Two mechanisms keep them apart, and both are needed:
 *
 *   - **Capability eligibility**, when a mode registry is wired. The
 *     node-level twins gate on `scene.edit` / `selection.transform` /
 *     `node.select`, none of which `path-edit` mode allows, so the
 *     dispatcher filters them out before matching.
 *   - **`enabled` fall-through**, for the many consumers with no mode
 *     registry at all. There the eligibility filter is skipped entirely,
 *     so these actions report themselves disabled unless a path is
 *     actually being edited with anchors selected, and the dispatcher
 *     moves on to the node-level twin. That needs the keyboard actions
 *     registered ahead of their twins, which `useStandardActions` does.
 *     The twins (`deleteAction`, `nudge.*`) in turn stand aside while
 *     anchors or a mark are selected in an open path, so a delete or nudge
 *     the path refuses does nothing rather than act on the whole node. With
 *     a path open and nothing selected in it, the key is the node's.
 *
 * Relying on eligibility alone would break every non-modal consumer;
 * relying on `enabled` alone would let a node-level action fire inside
 * path-edit mode. See `anchorEditing.test.ts`.
 */

import type { Action } from '@weasel-js/routing';
import { ActionDisabledReason, defineAction, roleMods, roleReader, type ModifierRoles } from '@weasel-js/routing';
import type { ActionDeps } from '@weasel-js/routing';
import type { ImmediateInvoker, InvocationCtx, OngoingHandle } from '@weasel-js/routing';
import type { EditAnchorsDep, ViewApi } from '@weasel-js/core';
import {
  anchorsInRect,
  deleteAnchorsAt,
  editAnchorSetTracked,
  openSubpathAt,
  type AnchorSet, type Rect,
} from '@weasel-js/geom';
import { pathToAnchors, type PointOrigin, type PolygonPath } from '@weasel-js/geom';
import { rectBetween } from '@weasel-js/geom';
import { selectionAfterAnchorPress } from './editAnchors/editAnchors';
import { finishedChange } from './editAnchors/preview';
import { canDeleteSelectedMark, deleteSelectedMark, markUnder } from './pathEditMarks';
import { editingLayer, finiteThroughout, inPlane, pathOperationTags } from '@weasel-js/core';
import { BETWEEN_GESTURES } from '@weasel-js/routing';
import type {} from '../actionParamSchema';

/** The `editAnchors` dep while a path is open, or null. */
export function openPathEditOf(deps: ActionDeps | undefined): EditAnchorsDep | null {
  const dep = deps?.editAnchors;
  if (!dep || !dep.editingId) return null;
  return dep;
}

/** The edited node's world-space polygon, or null when unavailable. */
function worldPathOf(dep: EditAnchorsDep): PolygonPath | null {
  const p = dep.getEditablePath(dep.editingId) as PolygonPath | undefined;
  if (!p || p.kind !== 'polygon') return null;
  return p;
}

/**
 * Commit `next`, an edit of the path in edit mode, as one history entry,
 * leaving `anchors` selected where given: an edit that adds or removes anchors
 * passes the selection that numbers what it leaves, and the entry carries the
 * change, so undo puts back the selection from before it.
 * Returns false when it commits nothing: no edit, one an extension cannot
 * finish, one that would leave what the node stores as it is
 * ({@link finishedChange}), or one the dep declines.
 */
export function commitAnchorFrame(
  dep: EditAnchorsDep,
  label: string,
  next: { path: PolygonPath; origins: readonly (PointOrigin | null)[] } | null,
  anchors?: Iterable<number>,
): boolean {
  if (!next || !finishedChange(dep, dep.editingId, next.path, next.origins)) return false;
  return dep.applyEdit(dep.editingId, next.path, label, next.origins, undefined, anchors) !== false;
}

/** Decode → mutate → encode → commit, in one history entry
 *  ({@link commitAnchorFrame}), leaving selected what `anchors` answers once
 *  `edit` has run. Returns false when it commits nothing. */
export function commitAnchorEdit(
  dep: EditAnchorsDep,
  label: string,
  edit: (set: AnchorSet) => boolean | void,
  anchors?: () => Iterable<number>,
): boolean {
  const worldPath = worldPathOf(dep);
  const next = worldPath && editAnchorSetTracked(worldPath, edit);
  return next !== null && commitAnchorFrame(dep, label, next, anchors?.());
}

/** Whether `edit` would change the edited path, tried on a scratch decode, and committing it would change what the
 *  node stores ({@link anchorFrameWouldChange}). */
export function anchorEditWouldChange(deps: ActionDeps | undefined, edit: (set: AnchorSet) => boolean | void): boolean {
  const dep = openPathEditOf(deps);
  const path = dep ? worldPathOf(dep) : null;
  return anchorFrameWouldChange(dep, path ? editAnchorSetTracked(path, edit) : null);
}

/** Whether committing `next`, an edit of the open path, would change what the node stores: the same question
 *  {@link commitAnchorFrame} asks before it commits, so an action's `enabled` and its run agree. */
export function anchorFrameWouldChange(
  dep: EditAnchorsDep | null,
  next: { path: PolygonPath; origins: readonly (PointOrigin | null)[] } | null,
): boolean {
  return dep !== null && next !== null && finishedChange(dep, dep.editingId, next.path, next.origins) !== null;
}

/** Enabled while a path is open. */
function plainAnchorEditing(deps?: ActionDeps): true | ActionDisabledReason {
  return openPathEditOf(deps) ? true : ActionDisabledReason.SelectionRequired;
}

/** Enabled only while a path is in edit mode with anchors selected. */
export function requiresAnchorSelection(deps?: ActionDeps): true | ActionDisabledReason {
  const dep = openPathEditOf(deps);
  if (!dep || dep.selectedAnchors.size === 0) return ActionDisabledReason.SelectionRequired;
  return true;
}

/**
 * Click an anchor to select it; Shift-click to toggle it in or out of the
 * selection. Clicking away from every anchor clears the anchor selection.
 *
 * A click action and not part of `editAnchorsAction.start`: the dispatcher
 * only dispatches a drag binding once the pointer crosses the drag
 * threshold, so a press that never moves never reaches `start` at all.
 * Clicks, in turn, carry no affordance (the dispatcher attaches those to
 * `pointerdown` only), so this resolves the anchor from the click's world
 * coords.
 *
 * **Without a mode registry:** `useSelectTool`'s active-scope `clearSelection`
 * outranks this ambient binding on a click over empty canvas, but its
 * `enabled` declines while a path is open, so the click falls through to here.
 */
export const selectAnchorAction: Action = inPlane(defineAction({
  id: 'selectAnchor',
  label: 'Select anchor',
  tags: pathOperationTags('click'),
  defaultBinding: [
    { spec: { kind: 'click', mods: {} },              opts: { id: 'selectAnchor.click', params: { additive: false } } },
    { spec: { kind: 'click', mods: { shift: true } }, opts: { id: 'selectAnchor.add', params: { additive: true } } },
  ],
  eligible: { capability: 'anchors.edit' },
  requires: ['editAnchors', 'view'],
  invoker: {
    timing: 'immediate',
    run: (deps, params) => {
      const dep = openPathEditOf(deps);
      if (!dep) return;
      const world = params?.world;
      if (!world) return;
      const { x: wx, y: wy } = world;
      if (!worldPathOf(dep)) return;

      const hit = dep.anchorUnder(world, (deps?.view as ViewApi | undefined)?.get().scale);
      const additive = params?.additive === true;
      if (hit === -1) {
        // Missed every anchor: an extension's mark is next. Otherwise a bare
        // click clears, and a shift-click leaves the selection alone.
        const mark = markUnder(dep, deps, wx, wy);
        if (mark) dep.setSelectedMark?.(mark);
        else if (!additive) {
          dep.setSelectedAnchors([]);
          dep.setSelectedMark?.(null);
        }
        return;
      }
      dep.setSelectedAnchors(selectionAfterAnchorPress(dep.selectedAnchors, hit, additive));
    },
  },
  enabled: plainAnchorEditing,
}), editingLayer);

/**
 * Delete the selected anchors, refitting the surrounding curve through
 * each gap so the path keeps its shape.
 *
 * Deleting renumbers every anchor after the lowest deleted index, so the
 * selection is cleared rather than left pointing at whatever slid into
 * those slots. A selected extension mark, which excludes an anchor
 * selection, is deleted instead.
 */
export const deleteAnchorsAction: Action & { requires: string[] } = {
  id: 'deleteAnchors',
  label: 'Delete Anchors',
  tags: pathOperationTags('command'),
  defaultBinding: [{
    spec: {
      kind: 'key',
      key: ['Delete', 'Backspace'],
      phase: BETWEEN_GESTURES,
    },
    opts: { id: 'deleteAnchors.key' },
  }],
  eligible: { capability: 'anchors.edit' },
  requires: ['editAnchors'],
  invoker: {
    timing: 'immediate',
    run: (deps) => {
      const dep = openPathEditOf(deps);
      if (!dep || deleteSelectedMark(dep) || dep.selectedAnchors.size === 0) return;
      const doomed = [...dep.selectedAnchors];
      commitAnchorEdit(dep, 'Delete anchor', (set) => deleteAnchorsAt(set, doomed), () => []);
    },
  } as ImmediateInvoker,
  // An edit that would change nothing is disabled (ruled 2026-11-10): a delete the path refuses, such as one
  // that would leave a lone anchor.
  enabled: (deps) => {
    const dep = openPathEditOf(deps);
    if (dep?.selectedMark) return canDeleteSelectedMark(dep) ? true : ActionDisabledReason.NotApplicable;
    const selection = requiresAnchorSelection(deps);
    if (selection !== true) return selection;
    const doomed = [...dep!.selectedAnchors];
    return anchorEditWouldChange(deps, (set) => deleteAnchorsAt(set, doomed)) ? true : ActionDisabledReason.NotApplicable;
  },
};

/**
 * Open a closed subpath at the alt+shift-clicked anchor.
 *
 * Bound to Alt+Shift+click rather than plain Alt+click so it doesn't
 * collide with `insertPathAnchorAction`, which is already Alt+click on
 * the same path.
 *
 * No-ops on an open subpath: there's nothing to cut.
 */
export const cutPathAtAnchorAction: Action = inPlane(defineAction({
  id: 'cutPathAtAnchor',
  label: 'Cut path at anchor',
  tags: pathOperationTags('click'),
  defaultBinding: [{ spec: { kind: 'click', mods: { alt: true, shift: true } }, opts: { id: 'cutPathAtAnchor.click' } }],
  eligible: { capability: 'anchors.edit' },
  requires: ['editAnchors'],
  invoker: {
    timing: 'immediate',
    run: (deps, params) => {
      const dep = openPathEditOf(deps);
      if (!dep) return;
      const world = params?.world;
      if (!world) return;
      // Clicks carry no affordance (only pointerdown does), so this resolves
      // the hit itself.
      const nearest = dep.anchorUnder(world, (deps?.view as ViewApi | undefined)?.get().scale);
      if (nearest === -1) return;

      // Cutting rotates the subpath's anchor order, so held indices are stale.
      commitAnchorEdit(dep, 'Cut path', (set) => openSubpathAt(set, nearest), () => []);
    },
  },
  // An edit that would change nothing is disabled (ruled 2026-11-10): a click off every anchor, or on an open subpath,
  // or with no point at all, since the run needs one.
  enabled: (deps, at) => {
    const dep = openPathEditOf(deps);
    if (!dep) return ActionDisabledReason.SelectionRequired;
    if (!at) return ActionDisabledReason.NotApplicable;
    const nearest = dep.anchorUnder(at, (deps?.view as ViewApi | undefined)?.get().scale);
    return nearest !== -1 && anchorEditWouldChange(deps, (set) => openSubpathAt(set, nearest))
      ? true : ActionDisabledReason.NotApplicable;
  },
}), editingLayer);

/** Shift on the press adds the marqueed anchors to the selection. */
export const AREA_SELECT_ANCHORS_ROLES = {
  'selection.add': { label: 'Add to the anchor selection', keys: ['shift'] },
} as const satisfies ModifierRoles;

const addHeld = roleReader(AREA_SELECT_ANCHORS_ROLES);

/**
 * Rubber-band select anchors by dragging on empty canvas while a path is
 * in edit mode.
 *
 * Shift adds to the existing anchor selection instead of replacing it.
 * The in-flight rect goes on the `editAnchors` dep so the path-editing
 * overlay can draw it.
 */
export const areaSelectAnchorsAction: Action & { requires: string[] } = inPlane({
  id: 'areaSelectAnchors',
  label: 'Marquee-select anchors',
  tags: pathOperationTags('drag'),
  defaultBinding: [{ spec: { kind: 'drag', target: 'empty', mods: roleMods(AREA_SELECT_ANCHORS_ROLES) }, opts: { id: 'areaSelectAnchors.drag' } }],
  eligible: { capability: 'anchors.edit' },
  modifierRoles: AREA_SELECT_ANCHORS_ROLES,
  requires: ['editAnchors'],
  invoker: {
    timing: 'ongoing',
    start(ctx: InvocationCtx): OngoingHandle {
      const dep = openPathEditOf(ctx.deps);
      // Not editing → decline so the dispatcher falls through to the
      // node-level areaSelect.
      if (!dep) return {};
      const worldPath = worldPathOf(dep);
      if (!worldPath) return {};

      const additive = addHeld(ctx, 'selection.add');
      const base = new Set(dep.selectedAnchors);
      const baseMark = dep.selectedMark ?? null;
      const start = { x: ctx.world.x, y: ctx.world.y };

      const rectFrom = (cx: number, cy: number) => rectBetween(start.x, start.y, cx, cy);

      // Each frame is derived from the press-time state, so a band that swept an anchor and pulled back off it
      // leaves the selection as it began.
      const frame = (world: { x: number; y: number }) => {
        const rect = rectFrom(world.x, world.y);
        dep.setMarquee(rect);
        // Live selection preview: the user sees anchors light up as the
        // band sweeps them, rather than only on release.
        const hits = anchorsOfPathInRect(worldPath, rect);
        const next = additive ? new Set([...base, ...hits]) : new Set(hits);
        dep.setSelectedAnchors(next);
        // Replacing the selection with what the band holds replaces a mark too, as a bare click away does. An
        // additive band that holds nothing keeps the mark it started with (setting anchors cleared it).
        if (!additive) dep.setSelectedMark?.(null);
        else if (next.size === 0 && baseMark) dep.setSelectedMark?.(baseMark);
      };

      return {
        kind: 'marquee-anchors',
        onMove(moveCtx: InvocationCtx): void {
          if (!finiteThroughout(moveCtx.world)) return;
          frame(moveCtx.world);
        },
        onEnd(endCtx: InvocationCtx, reason: 'commit' | 'cancel'): void {
          // A release past the last move takes the band to where it let go; an end with no drag carries no pointer.
          if (reason === 'commit' && endCtx.drag && finiteThroughout(endCtx.world)) frame(endCtx.world);
          dep.setMarquee(null);
          if (reason !== 'cancel') return;
          dep.setSelectedAnchors(base);
          if (baseMark) dep.setSelectedMark?.(baseMark);
        },
      };
    },
  },
}, editingLayer);

/** Flat indices of `path`'s anchors inside `rect`. */
function anchorsOfPathInRect(
  path: PolygonPath,
  rect: Rect,
): number[] {
  return anchorsInRect(pathToAnchors(path) as AnchorSet, rect);
}
