/**
 * `bendSegmentAction` — drag a segment of the path being edited to reshape
 * it: the point pressed follows the pointer, and the segment's two handles
 * move to carry it (`bendSegment`). A straight segment becomes a curve.
 *
 * Bound to the `segment` affordance path edit lays along the outline, which
 * ties the marquee's `empty` and move's `selected-body` on specificity and
 * registers ahead of the marquee; move turns segment presses down itself.
 * An anchor's own affordance sits above the segment's, so a press on an
 * anchor is the anchor drag's. On a path drawn from a form whose
 * representation takes segment presses (`PathRepresentation.segmentPress`),
 * the press is the representation's instead.
 */

import type { Action, ActionDeps, InvocationCtx, OngoingHandle } from '@weasel-js/routing';
import { ActionDisabledReason, isSegment } from '@weasel-js/routing';
import type { CursorSpec } from '@weasel-js/cursor';
import {
  bendSegmentSymmetric, editAnchorSetTracked, pathToAnchors, type AnchorSet, type PointOrigin, type PolygonPath,
} from '@weasel-js/geom';
import {
  editingLayer, finiteThroughout, inPlane, pathOperationTags, type PathRepresentation, formInUse, segmentUnder,
} from '@weasel-js/core';
import { pressStillHolds } from './editAnchors/anchorPress';
import { createPathEditPreview, finishPathEditFrame, pressedPathHolds } from './editAnchors/preview';
import { editedPathSymmetries } from './editAnchors/symmetry';
import { icon } from '../icons.gen';

const BEND_CURSOR: CursorSpec = 'grab';

/** The segment press of the representation the path in edit is drawn
 *  through, when it takes them. */
function representedPress(deps: ActionDeps | undefined): NonNullable<PathRepresentation['segmentPress']> | null {
  const dep = deps?.editAnchors;
  if (!dep?.editingId) return null;
  const representation = (dep.getActiveRepresentation
    ? dep.getActiveRepresentation(dep.editingId)
    : formInUse(dep.getNodeShape(dep.editingId), dep.extensions, dep.shapes)?.representation ?? null);
  return representation?.segmentPress ? (on, at) => representation.segmentPress!(on, at) : null;
}

export const bendSegmentAction: Action & { requires: string[] } = inPlane({
  id: 'bendSegment',
  label: 'Bend segment',
  icon: icon('core:bendSegment'),
  tags: pathOperationTags('drag'),
  defaultBinding: [{ spec: { kind: 'drag', target: { kindOf: isSegment } }, opts: { id: 'bendSegment.drag' } }],
  cursor: BEND_CURSOR,
  eligible: { capability: 'anchors.edit' },
  requires: ['editAnchors', 'view', 'kitSettings', 'pathSymmetry'],
  invoker: {
    timing: 'ongoing',
    start(ctx: InvocationCtx): OngoingHandle {
      const depAtPress = ctx.deps.editAnchors;
      if (depAtPress?.editingId) {
        const path = depAtPress.getEditablePath(depAtPress.editingId) as PolygonPath | undefined;
        if (path?.kind === 'polygon' && !pressStillHolds(ctx.drag?.affordance?.payload, depAtPress.editingId, path)) return {};
      }
      const represented = representedPress(ctx.deps);
      if (represented) return represented(ctx.deps, ctx.world)?.() ?? {};
      const under = segmentUnder(ctx.deps, ctx.world.x, ctx.world.y);
      if (!under) return {};
      const { dep, path: originPath, hit } = under;
      const id = dep.editingId;
      const press = { x: ctx.world.x, y: ctx.world.y };
      const symmetries = editedPathSymmetries(ctx.deps.pathSymmetry, id, pathToAnchors(originPath) as AnchorSet);
      let current: { path: PolygonPath; origins?: readonly (PointOrigin | null)[] } | null = null;
      const preview = createPathEditPreview(dep, id, () => current);
      if (!preview) return {};
      const holds = pressedPathHolds(dep, id);

      const frame = (world: { x: number; y: number }) => {
        // A path something else changed is no longer the one bent: nothing previews and nothing commits.
        if (!holds()) {
          current = null;
          return;
        }
        const dx = world.x - press.x;
        const dy = world.y - press.y;
        // Back on the press point is no bend: a straight segment stays straight and nothing commits.
        if (dx === 0 && dy === 0) {
          current = null;
          return;
        }
        const next = editAnchorSetTracked(originPath, (set) => bendSegmentSymmetric(set, hit, dx, dy, symmetries));
        // A frame no extension can finish is dropped, as the anchor drag drops one.
        if (next && finishPathEditFrame(dep, id, next.path, next.origins)) current = next;
      };

      return {
        kind: 'bend-segment',
        autoPan: true,
        onMove(moveCtx: InvocationCtx): void {
          if (!finiteThroughout(moveCtx.world)) return;
          frame(moveCtx.world);
        },
        onEnd(endCtx: InvocationCtx, reason: 'commit' | 'cancel'): void {
          // A release past the last move bends to where it let go; an end with no drag carries no pointer.
          if (reason === 'commit' && endCtx.drag && finiteThroughout(endCtx.world)) frame(endCtx.world);
          const done = current;
          current = null;
          if (reason === 'cancel' || !done || !holds()) return;
          dep.applyEdit(id, done.path, 'Bend segment', done.origins);
        },
        previewIds: preview.previewIds,
        previewPose: preview.previewPose,
        previewData: preview.previewData,
        previewRemoves: preview.previewRemoves,
      };
    },
  },
  enabled: (deps, at) => {
    if (!deps?.editAnchors?.editingId) return ActionDisabledReason.NotApplicable;
    const represented = representedPress(deps);
    const hit = (p: { x: number; y: number }) =>
      (represented ? represented(deps, p) : segmentUnder(deps, p.x, p.y)) !== null;
    if (at && !hit(at)) return ActionDisabledReason.NotApplicable;
    return true;
  },
}, editingLayer);
