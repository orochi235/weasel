/**
 * `enterPathEditAction` — immediate Action that enters path-anchor edit
 * mode on a double-click. Sets `editAnchors.editingId` to the editable path
 * under the pointer, selected or not, else (when what is under it is selected,
 * or nothing is) to the first selected node with an editable path; the
 * gesture-side hit-test (via `buildAffordanceAt`) and the
 * `pathEditingOverlayLayer` chrome both gate on that id. An unselected path
 * under the pointer is selected first, as a plain click would, since the
 * canvas edits a path only while it is selected; when the selection refuses
 * it, nothing opens.
 *
 * A selected path effect hiding its sources edits its path source.
 *
 * No-op when there is no such path. The companion
 * `leavePathEditAction` (Escape) clears edit mode.
 */

import type { NodeId } from '@weasel-js/core';
import { ActionDisabledReason, defineAction, isBody, type ActionDeps } from '@weasel-js/routing';
import { effectSourceFor } from '@weasel-js/core';
import type {} from '../actionParamSchema';

/** The path entering edit at `world` would open: the one under the pointer, else, when what is under it is
 *  selected or nothing is, the first selected node with an editable path. Null when there is none, so the
 *  double-click is left to the next binding. */
function pathEditTarget(deps: ActionDeps | undefined, world: { x: number; y: number } | undefined): string | null {
  const editAnchors = deps?.editAnchors;
  const selection = deps?.operands;
  if (!editAnchors || !selection) return null;
  // The path under the pointer wins: with several selected, the first may not be the one double-clicked.
  const under = world ? deps.nodeAtPoint?.(world) : null;
  if (under && editAnchors.getEditablePath(under)) return under;
  const selected = selection.get();
  // An unselected body under the pointer is what the double-click is aimed at, not some selected path elsewhere.
  if (under && !selected.includes(under as NodeId)) return null;
  const scene = deps.scene;
  // Use the dep's editability check rather than poking at node.pose directly — the dep knows whether a node has
  // an editable polygon (pose-as-polygon OR data.path) so this picks up both shapes.
  for (const id of selected) {
    // An effect hiding its path edits that path when entered from the selection. A double-click never does: on the
    // effect's glyphs it is the text's, and between them it is aimed at nothing.
    const target = (!world && scene ? effectSourceFor(scene, id, 'path') : null) ?? id;
    if (editAnchors.getEditablePath(target)) return target;
  }
  return null;
}

const NO_MODS = { alt: false, ctrl: false, meta: false, shift: false };

/** Selects `target` as a plain click would when it is not already selected. False when the selection refuses it. */
function selectTarget(deps: ActionDeps, target: string): boolean {
  const selection = deps.selection;
  if (!selection) return false;
  if (selection.get().includes(target as NodeId)) return true;
  selection.applyClick(target as NodeId, NO_MODS);
  return selection.get().includes(target as NodeId);
}

export const enterPathEditAction = defineAction({
  id: 'enterPathEdit',
  label: 'Edit path anchors',
  // Double-click on a polygon body (selected OR unselected) enters edit
  // mode regardless of prior selection state. The `kindOf` predicate fires
  // on either body class but not on empty space, so a double-click on
  // empty canvas doesn't accidentally enter edit mode.
  defaultBinding: [{
    spec: {
      kind: 'doubleClick',
      target: { kindOf: isBody },
    },
    opts: { id: 'enterPathEdit.doubleClick', yields: true },
  }],
  eligible: { mode: 'normal' },
  requires: ['editAnchors', 'operands', 'selection', 'nodeAtPoint', 'hitAt', 'scene'],
  invoker: {
    timing: 'immediate',
    run(deps, params) {
      // A double-click's gate is asked at its press, and its run looks there too: a release that drifted onto
      // another shape still opens the one pressed.
      const at = params?.press ?? params?.world;
      const target = pathEditTarget(deps, at);
      if (target === null) return;
      // Only a target under the pointer can be unselected: the fallbacks come from the selection.
      if (at && !selectTarget(deps, target)) return;
      deps.editAnchors!.setEditingId(target);
    },
  },
  // A double-click naming a group above the path under it is the group's, not this action's.
  enabled: (deps, at) => {
    if (at && deps?.hitAt?.(at)?.doubleClick) return ActionDisabledReason.NotApplicable;
    return pathEditTarget(deps, at) !== null ? true : ActionDisabledReason.NotApplicable;
  },
});
