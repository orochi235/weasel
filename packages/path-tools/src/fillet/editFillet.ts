/**
 * Fillet in path edit: drag a corner's widget to set its radius.
 *
 * A drag measures how far the pointer moves along the corner's bisector and
 * turns that into a cut along the edges, clamped to the room the neighboring
 * corners leave. Pressing the widget of a selected anchor gives every
 * selected corner the same radius. The release commits one undo step.
 */
import {
  type ActionDeps, ActionDisabledReason, defineAction, isFilletWidget, type OngoingHandle, resolveParams,
} from '@weasel-js/routing';
import { pref } from '@weasel-js/prefs-schema';
import {
  CORNER_KEYWORDS,
  cornerFrames,
  type CornerFrame,
  type CornerKeyword,
  type CornerShape,
  type PolygonPath,
} from '@weasel-js/geom';
import { editingLayer, inPlane, pathOperationTags, type EditAnchorsDep } from '@weasel-js/core';
import { pressStillHolds } from '../pathEdit/editAnchors/anchorPress';
import { createPathEditPreview, pressedPathHolds } from '../pathEdit/editAnchors/preview';
import { icon } from '../icons.gen';
import { framesByIndex, isFrameSelected, withCornerRadii } from './cornerRadii';
import type {} from '../actionParamSchema';

/** The shape a corner with no spec yet takes. */
export const DEFAULT_FILLET_SHAPE: CornerShape = 'round';

const LABEL = 'Fillet radius';

const KEYWORD_LABELS: Record<CornerKeyword, string> = {
  square: 'Square', squircle: 'Squircle', round: 'Round', bevel: 'Bevel', scoop: 'Scoop', notch: 'Notch',
};

/** The corner-shape keywords as a form's options, for a panel. */
export const FILLET_SHAPE_OPTIONS = CORNER_KEYWORDS.map((value) => ({ value, label: KEYWORD_LABELS[value] }));

/** What `editFillet` reads from its params. */
export type EditFilletParams = {
  /** The shape a corner with no shape yet takes. Default {@link DEFAULT_FILLET_SHAPE}. */
  shape?: CornerKeyword;
};

/** A corner drag's params as a form, for the last-operation panel. */
export const EDIT_FILLET_PARAMS = pref.group(LABEL, {
  shape: pref.enum<CornerKeyword>('Shape for sharp corners', 'round', FILLET_SHAPE_OPTIONS, {
    description: 'The shape a corner that had none takes. A corner that already had a shape keeps it.',
  }),
});

const newShapeOf = (params: Readonly<EditFilletParams> | undefined): CornerShape => {
  const shape = params?.shape;
  return shape !== undefined && CORNER_KEYWORDS.includes(shape) ? shape : DEFAULT_FILLET_SHAPE;
};

/** Flat anchor index of a `fillet:N` affordance kind, or null. */
function cornerIndexOf(kind: string): number | null {
  const m = kind.match(/^fillet:(\d+)$/);
  return m ? parseInt(m[1], 10) : null;
}

/** The open path, when it is a polygon. */
export function editedPath(dep: EditAnchorsDep): PolygonPath | null {
  const p = dep.getEditablePath(dep.editingId) as PolygonPath | undefined;
  return p && p.kind === 'polygon' ? p : null;
}

/** `path` with `radius` on every corner in `frames`, each clamped to the room it has. A corner with no shape yet
 *  takes `shape`, and keeps none when it is left with no radius. */
function withRadius(path: PolygonPath, frames: readonly CornerFrame[], radius: number, shape: CornerShape): PolygonPath {
  return withCornerRadii(path, frames.map((f) => ({ index: f.index, radius })), shape);
}

/** Enabled while a path is open. */
function widgetEnabled(deps: ActionDeps | undefined): true | ActionDisabledReason {
  if (!deps?.editAnchors?.editingId) return ActionDisabledReason.NotApplicable;
  return true;
}

/** Drag a fillet widget to set the corner's radius. A corner with no shape yet takes the `shape` param's
 *  ({@link EditFilletParams}), which the last-operation panel changes by replaying the drag. */
export const editFilletAction = inPlane(defineAction({
  id: 'editFillet',
  icon: icon('cornerRadius'),
  label: LABEL,
  tags: pathOperationTags('drag'),
  // Ties the marquee's `empty` and move's `selected-body` on specificity and
  // registers ahead of the marquee; move turns path-edit presses down itself.
  defaultBinding: [{ spec: { kind: 'drag', target: { kindOf: isFilletWidget } }, opts: { id: 'editFillet.drag' } }],
  eligible: { capability: 'anchors.edit' },
  requires: ['editAnchors'],
  params: EDIT_FILLET_PARAMS,
  invoker: {
    timing: 'ongoing',
    replays: true,
    start(ctx, opts): OngoingHandle<EditFilletParams> {
      const dep = ctx.deps.editAnchors;
      const index = cornerIndexOf(ctx.drag?.affordance?.kind ?? '');
      if (!dep?.editingId || index === null) return {};
      const origin = editedPath(dep);
      if (!origin || !pressStillHolds(ctx.drag?.affordance?.payload, dep.editingId, origin)) return {};
      const frames = framesByIndex(cornerFrames(origin));
      const pressed = frames.get(index);
      if (!pressed) return {};
      const indices = isFrameSelected(pressed, dep.selectedAnchors) ? [...dep.selectedAnchors] : [index];
      const targets = [...new Set(indices.map((i) => frames.get(i)).filter((f): f is CornerFrame => f !== undefined))];
      const press = ctx.drag?.start ?? ctx.world;
      const trimAt = (at: { x: number; y: number }): number => {
        const along = (at.x - press.x) * pressed.bisector.x + (at.y - press.y) * pressed.bisector.y;
        return Math.max(0, pressed.trim + along / Math.cos(pressed.halfAngle));
      };
      const id = dep.editingId;
      // Committed only when some corner draws other than the origin's.
      const commit = (path: PolygonPath): void => {
        if (path !== origin) dep.applyEdit(id, path, LABEL);
      };
      let current: PolygonPath = origin;
      let trim = pressed.trim;
      let active = false;
      const preview = createPathEditPreview(dep, dep.editingId, () => (active ? { path: current } : null));
      if (!preview) return {};
      // A path something else changed mid-drag is no longer the one rounded: nothing previews and nothing commits.
      const holds = pressedPathHolds(dep, id);
      return {
        kind: 'edit-corner',
        onMove(move): void {
          if (!holds()) {
            active = false;
            return;
          }
          trim = trimAt(move.world);
          current = withRadius(origin, targets, trim, newShapeOf(resolveParams(opts?.params)));
          active = true;
        },
        onEnd(end, reason): void {
          active = false;
          if (reason === 'cancel' || !holds()) return;
          trim = trimAt(end.world);
          commit(withRadius(origin, targets, trim, newShapeOf(resolveParams(opts?.params))));
        },
        replay(params): void {
          commit(withRadius(origin, targets, trim, newShapeOf(params)));
        },
        previewIds: preview.previewIds,
        previewPose: preview.previewPose,
        previewData: preview.previewData,
        previewRemoves: preview.previewRemoves,
      };
    },
  },
  enabled: widgetEnabled,
}), editingLayer);
