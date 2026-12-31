/**
 * `insertPathAnchorAction` — Alt+click on a segment of the path being
 * edited inserts a new anchor there, without changing the path's shape.
 *
 * Alt+click because plain click already belongs to `selectAnchorAction`
 * (select an anchor, or clear the anchor selection on a miss), and
 * Alt+Shift+click to `cutPathAtAnchorAction`.
 *
 * One planner answers what a click would insert, for `enabled` and `run`
 * alike: a click off every segment, on an anchor, with no point, or whose
 * split an extension refuses or the node would not store, reports
 * not-applicable (an edit that would change nothing is disabled, ruled
 * 2026-11-10), so the dispatcher falls through to
 * whatever else the click could mean, and the hover pump shows `cursor` only
 * where a click would insert. A path drawn through a representation is
 * planned by it against the drawn curve (`PathRepresentation.insertAt`), not
 * on the edit path's segments; one without it takes no inserted anchors.
 */

import type { Action, ActionDeps } from '@weasel-js/routing';
import { ActionDisabledReason, defineAction } from '@weasel-js/routing';
import type { CursorSpec } from '@weasel-js/cursor';
import { editAnchorSetTracked, insertAnchorOnSegment, type PointOrigin, type PolygonPath } from '@weasel-js/geom';
import {
  editingLayer, inPlane, pathOperationTags, formInUse, segmentUnder, type EditAnchorsDep,
} from '@weasel-js/core';
import { commitAnchorFrame, openPathEditOf } from './anchorEditing';
import { finishedChange } from './editAnchors/preview';
import type {} from '../actionParamSchema';

const INSERT_CURSOR: CursorSpec = { glyph: 'pen', mark: 'add', fallback: 'crosshair' };

/** What a click inserts: the edited path, where its points came from, and the new anchor's flat index. */
interface InsertPlan {
  dep: EditAnchorsDep;
  path: PolygonPath;
  origins: readonly (PointOrigin | null)[];
  anchor: number;
}

/** The insertion a click at `at` would commit, or null when it would insert nothing. */
function planInsert(deps: ActionDeps | undefined, at: { x: number; y: number } | undefined): InsertPlan | null {
  const dep = openPathEditOf(deps);
  if (!dep || !at) return null;
  const represented = (dep.getActiveRepresentation
    ? dep.getActiveRepresentation(dep.editingId)
    : formInUse(dep.getNodeShape(dep.editingId), dep.extensions, dep.shapes)?.representation ?? null);
  let plan: InsertPlan | null = null;
  if (represented) {
    const inserted = represented.insertAt?.(deps!, at);
    if (inserted) plan = { dep, path: inserted.path, origins: inserted.origins ?? [], anchor: inserted.anchor };
  } else {
    const under = segmentUnder(deps, at.x, at.y);
    if (!under) return null;
    let anchor = -1;
    const next = editAnchorSetTracked(under.path, (set) => {
      anchor = insertAnchorOnSegment(set, under.hit);
      return anchor !== -1;
    });
    if (next) plan = { dep, path: next.path, origins: next.origins, anchor };
  }
  return plan && finishedChange(dep, dep.editingId, plan.path, plan.origins) ? plan : null;
}

export const insertPathAnchorAction: Action = inPlane(defineAction({
  id: 'insertPathAnchor',
  label: 'Insert anchor',
  tags: pathOperationTags('click'),
  defaultBinding: [{ spec: { kind: 'click', mods: { alt: true } }, opts: { id: 'insertPathAnchor.click' } }],
  cursor: INSERT_CURSOR,
  eligible: { capability: 'anchors.edit' },
  requires: ['editAnchors', 'view', 'kitSettings'],
  invoker: {
    timing: 'immediate',
    run(deps, params) {
      const plan = planInsert(deps, params?.world);
      if (plan) commitAnchorFrame(plan.dep, 'Insert anchor', plan, [plan.anchor]);
    },
  },
  enabled: (deps, at) => (planInsert(deps, at) ? true : ActionDisabledReason.NotApplicable),
}), editingLayer);
