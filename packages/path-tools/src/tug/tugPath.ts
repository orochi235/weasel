import {
  ActionDisabledReason, type ActionDeps, defineAction, type InvocationCtx, type OngoingHandle, resolveParams,
} from '@weasel-js/routing';
import type { CursorSpec } from '@weasel-js/cursor';
import { pref } from '@weasel-js/prefs-schema';
import {
  editAnchorSetTracked, tugPathEnd, lengthToward, nearestPathAnchor, openEndAt, pathEndAnchorIndex,
  pathEndFrame, pathToAnchors, type AnchorSet, type TugMode, type PointOrigin, type PolygonPath,
} from '@weasel-js/geom';
import { type EditAnchorsDep, editingLayer, inPlane, pathOperationTags } from '@weasel-js/core';
import { openPathEditOf } from '../pathEdit/anchorEditing';
import { pressStillHolds } from '../pathEdit/editAnchors/anchorPress';
import { createPathEditPreview, pressedPathHolds } from '../pathEdit/editAnchors/preview';
import type {} from '../actionParamSchema';

/** Params `tugPath` reads on every move. */
export type TugPathParams = {
  /** How an unmodified drag grows the end. Shift picks `'curvature'` over
   *  `'tangent'` and `'tangent'` over either curve. Default `'tangent'`. */
  mode?: TugMode;
};

const LABEL = 'Tug';

/** Tug's params as a form, for the last-operation panel. */
export const TUG_PATH_PARAMS = pref.group(LABEL, {
  mode: pref.enum<TugMode>('Shape', 'tangent', [
    { value: 'tangent', label: 'Straight' },
    { value: 'curvature', label: 'Arc' },
    { value: 'eased', label: 'Eased' },
  ], {
    description: 'How the end grows: straight on along its tangent, around an arc with the bend it has, or easing out of that bend into a straight run. Shift during the drag gives Arc under Straight, and Straight under Arc or Eased.',
    control: 'radio',
  }),
});

const TUG_CURSOR: CursorSpec = { glyph: 'pen', mark: 'add', fallback: 'crosshair' };

/** Screen-px reach of an end anchor, matching the anchor affordance's hit radius. */
const END_HIT_PX = 8;

function editedPath(deps: ActionDeps | undefined): { dep: EditAnchorsDep; path: PolygonPath } | null {
  const dep = openPathEditOf(deps);
  if (!dep) return null;
  const path = dep.getEditablePath(dep.editingId) as PolygonPath | null | undefined;
  return path?.kind === 'polygon' ? { dep, path } : null;
}

/** Whether an open end of the edited path lies under world point `(x, y)`. */
function endUnder(deps: ActionDeps | undefined, x: number, y: number): boolean {
  const edited = editedPath(deps);
  if (!edited) return false;
  const scale = deps?.view?.get().scale ?? { x: 1, y: 1 };
  const hit = nearestPathAnchor([{ id: edited.dep.editingId, path: edited.path }], { x, y }, END_HIT_PX, scale);
  return !!hit && hit.end !== null && pathToAnchors(edited.path).anchors[hit.sub].length > 1;
}

/** The `mode` in `params`, or the other mode while `flip` is held. */
function modeOf(params: Readonly<TugPathParams> | undefined, flip: boolean): TugMode {
  const mode = params?.mode;
  const base: TugMode = mode === 'curvature' || mode === 'eased' ? mode : 'tangent';
  if (!flip) return base;
  return base === 'tangent' ? 'curvature' : 'tangent';
}

function pressedAnchor(ctx: InvocationCtx): number {
  const m = ctx.drag?.affordance?.kind.match(/^anchor:(\d+)$/);
  return m ? parseInt(m[1], 10) : -1;
}

/**
 * Tug: the drag `useTugTool`, a path-edit tool, binds. Dragging an
 * open path's end anchor lengthens the path from that end
 * (`tugPathEnd`): straight along its end tangent, along an arc with
 * the curvature the end has, or easing out of that curvature into a straight
 * run. Dragging back into the path shortens it along itself. The `mode` param
 * (`'tangent'`, the default, `'curvature'`, or `'eased'`) picks which, and
 * Shift flips it (see {@link TugPathParams}); both are read on every move.
 * One undo step per drag, which the last-operation panel replays with another
 * `mode`. One it turns down, on an anchor that is no open end,
 * falls through to `editAnchors`, which moves the anchor.
 */
export const tugPathAction = inPlane(defineAction({
  id: 'tugPath',
  label: LABEL,
  tags: pathOperationTags('drag'),
  cursor: TUG_CURSOR,
  eligible: { capability: 'anchors.edit' },
  requires: ['editAnchors', 'view'],
  params: TUG_PATH_PARAMS,
  invoker: {
    timing: 'ongoing',
    replays: true,
    start(ctx, opts): OngoingHandle<TugPathParams> {
      const edited = editedPath(ctx.deps);
      if (!edited) return {};
      const { dep, path: originPath } = edited;
      if (!pressStillHolds(ctx.drag?.affordance?.payload, dep.editingId, originPath)) return {};
      const origin = pathToAnchors(originPath) as AnchorSet;
      const end = openEndAt(origin, pressedAnchor(ctx));
      const frame = end && pathEndFrame(origin, end);
      if (!end || !frame) return {};
      const id = dep.editingId;
      const press = ctx.drag?.start ?? ctx.world;
      // Every move, since a bend's length depends on the turns the drag went through.
      const moves: { toward: { x: number; y: number }; flip: boolean }[] = [];
      let distance = 0;
      let current: { path: PolygonPath; origins?: readonly (PointOrigin | null)[] } | null = null;
      const preview = createPathEditPreview(dep, id, () => current);
      if (!preview) return {};
      // A path something else changed mid-drag is no longer the one tugged: nothing previews and nothing commits.
      const holds = pressedPathHolds(dep, id);
      const step = (params: Readonly<TugPathParams> | undefined, toward: { x: number; y: number }, flip: boolean) => {
        const mode = modeOf(params, flip);
        distance = lengthToward(origin, end, mode, toward, distance);
        return editAnchorSetTracked(originPath, (set) => tugPathEnd(set, end, distance, mode));
      };
      const commit = (done: NonNullable<typeof current>) => {
        const index = pathEndAnchorIndex(pathToAnchors(done.path) as AnchorSet, end);
        dep.applyEdit(id, done.path, distance < 0 ? 'Shorten path' : LABEL, done.origins, undefined, index !== -1 ? [index] : undefined);
      };

      // One sample of the drag, a move's or the release's: recorded for `replay`, then previewed.
      const sample = (ctx: InvocationCtx): void => {
        const toward = {
          x: frame.point.x + ctx.world.x - press.x,
          y: frame.point.y + ctx.world.y - press.y,
        };
        const flip = ctx.modifiers.shift;
        const last = moves.at(-1);
        if (!last || last.flip !== flip || last.toward.x !== toward.x || last.toward.y !== toward.y) moves.push({ toward, flip });
        current = holds() ? step(resolveParams(opts?.params), toward, flip) : null;
      };

      return {
        kind: 'tug',
        onMove: sample,
        onEnd(endCtx, reason): void {
          const releasedAtPress = endCtx.world.x === press.x && endCtx.world.y === press.y;
          if (reason === 'commit' && !(moves.length === 0 && releasedAtPress)) sample(endCtx);
          const done = current;
          current = null;
          if (reason === 'cancel' || !done || !holds()) return;
          commit(done);
        },
        replay(params): void {
          distance = 0;
          let done: typeof current = null;
          for (const m of moves) done = step(params, m.toward, m.flip);
          if (done) commit(done);
        },
        previewIds: preview.previewIds,
        previewPose: preview.previewPose,
        previewData: preview.previewData,
        previewRemoves: preview.previewRemoves,
      };
    },
  },
  enabled: (deps, at) => {
    if (!openPathEditOf(deps)) return ActionDisabledReason.NotApplicable;
    if (at && !endUnder(deps, at.x, at.y)) return ActionDisabledReason.NotApplicable;
    return true;
  },
}), editingLayer);
