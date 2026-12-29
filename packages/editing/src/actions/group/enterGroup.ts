import { rectContainsPoint, type Rect } from '@weasel-js/geom';
import type { Action, ActionDeps, WorldPoint } from '@weasel-js/routing';
import { ActionDisabledReason, defineAction } from '@weasel-js/routing';
import { isEnterable, type NodeId } from '@weasel-js/core';
import { pressTarget, type EnteredGroupApi, type PressTargetTree } from '@weasel-js/core/engine';
import type {} from '@weasel-js/core';
import { pressRecords } from '../../tools/select/pressRecords';

/** What `group.enter` reads: the node under a point and the tree above it. */
export interface EnterGroupOptions {
  /** The node under the point, before any group above it is considered, as the
   *  view `viewId` names sees it: `null` or absent for the surface. Asked only where no select press for the
   *  double-click's press was recorded (another tool is active, or a host tool that records nothing): a recorded
   *  press answers with the hit it took, null included. */
  pickHit: (world: WorldPoint, viewId?: string | null) => string | null;
  tree: PressTargetTree;
}

/** What `group.leave` reads: where a group's box is. */
export interface LeaveGroupOptions {
  /** `id`'s box as the view `viewId` names draws it, the press having landed there: `null` or absent for the
   *  surface. A parallax plane or a stroke scaled with the camera boxes differently in each view. */
  boxOf: (id: string, viewId?: string | null) => Rect | null;
}

/** `boxOf` asked in `viewId`'s view, or with the id alone where no view was routed. */
function boxIn(boxOf: LeaveGroupOptions['boxOf'], id: string, viewId: string | null | undefined): Rect | null {
  return viewId == null ? boxOf(id) : boxOf(id, viewId);
}

/**
 * Leaves every entered group whose box does not hold `p`, innermost first, each box as the view `viewId` names
 * draws it. A press that lands inside the entered group's box stays in it, and so does one on a group with no box
 * to read.
 */
export function leaveGroupsOutside(
  entered: EnteredGroupApi,
  boxOf: LeaveGroupOptions['boxOf'],
  p: WorldPoint,
  viewId?: string | null,
): void {
  for (let id = entered.get(); id !== null; id = entered.get()) {
    const box = boxIn(boxOf, id, viewId);
    if (box === null || rectContainsPoint(box, p.x, p.y)) return;
    entered.leave();
    if (entered.get() === id) return;
  }
}

/**
 * `group.enter` — enters the group the double-click's press selected: the hit `select.pick` (or `select.deep`)
 * recorded for that press, climbed with `pressTarget`, or `pickHit` there where no select press was recorded. Bound to a double-click
 * on a body by `createGroupEntryContribution`, which the `select` preset installs. It declines where that is not a group, so the double-click
 * falls through to text editing, path editing and the mode triggers.
 */
export function createEnterGroupAction(opts: EnterGroupOptions): Action {
  const targetAt = (deps: ActionDeps | undefined, p: WorldPoint | undefined, viewId: string | null | undefined, pressId?: number): string | null => {
    const entered = deps?.enteredGroup;
    if (!entered || !p) return null;
    // The press already picked, over the selection as it was; picking again now reads the selection it changed.
    const recorded = pressRecords.at(deps?.selection, pressId);
    const hit = recorded !== undefined ? recorded : viewId == null ? opts.pickHit(p) : opts.pickHit(p, viewId);
    if (hit === null) return null;
    const target = pressTarget(opts.tree, hit, entered.get());
    return isEnterable(opts.tree.getNode(target) as Parameters<typeof isEnterable>[0]) ? target : null;
  };
  return defineAction({
    id: 'group.enter',
    label: 'Enter group',
    eligible: { capability: 'node.select' },
    requires: ['enteredGroup', 'selection'],
    // A double-click's gate is asked at its press, as the dispatcher hands it, and its run looks there too.
    enabled: (deps, at, _carried, _params, viewId, pressId) =>
      (targetAt(deps, at, viewId, pressId) !== null ? true : ActionDisabledReason.NotApplicable),
    invoker: {
      timing: 'immediate',
      run: (deps, p) => {
        const at = p?.press ?? p?.world;
        const target = at ? targetAt(deps, at, p?.viewId, p?.pressId) : null;
        if (target !== null) deps.enteredGroup?.enter(target as NodeId);
      },
    },
  });
}

/**
 * `group.leave` — Escape leaves the entered group for the one above it; a press outside the
 * entered group's box leaves every group that box does not hold. With nothing entered it
 * declines, so Escape clears the selection as before, and it declines while path anchors are
 * being edited, so that Escape exits the edit first.
 */
export function createLeaveGroupAction(opts: LeaveGroupOptions): Action {
  return defineAction({
    id: 'group.leave',
    label: 'Leave group',
    eligible: { capability: 'node.select' },
    requires: ['enteredGroup', 'editAnchors'],
    enabled: (deps, at, _carried, _params, viewId) => {
      const here = deps?.enteredGroup?.get() ?? null;
      if (here === null || deps?.editAnchors?.editingId) return ActionDisabledReason.NotApplicable;
      if (!at) return true;
      const box = boxIn(opts.boxOf, here, viewId);
      return box !== null && !rectContainsPoint(box, at.x, at.y) ? true : ActionDisabledReason.NotApplicable;
    },
    invoker: {
      timing: 'immediate',
      run: (deps, params) => {
        const entered = deps.enteredGroup;
        if (!entered) return;
        const world = params?.world;
        if (world) leaveGroupsOutside(entered, opts.boxOf, world, params?.viewId);
        else entered.leave();
      },
    },
  });
}
