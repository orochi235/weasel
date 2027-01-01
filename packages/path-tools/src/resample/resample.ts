/**
 * Resample: the selected paths' anchors spread evenly along them, as one
 * command whose params the last-operation panel adjusts afterward.
 */
import { anchorsToPath, pathToAnchors, resamplePathTracked, samePolygon, type PolygonPath, type ResamplePathOptions } from '@weasel-js/geom';
import { pref } from '@weasel-js/prefs-schema';
import { ActionDisabledReason, defineAction } from '@weasel-js/routing';
import { anchorDataPatch, commitOps, pathOperationTags, reshapeOps, operandPathNodes } from '@weasel-js/core';
import { icon } from '../icons.gen';
import type {} from '../actionParamSchema';
import { isFiniteNumber } from '@weasel-js/registry';

const LABEL = 'Resample';

/** What the `resamplePath` action reads from its params. */
export type ResamplePathParams = {
  /** The anchor count to aim for; 0 or absent aims for the count the path has. A target, not a promise:
   *  kept corners, open ends and the tolerance can leave the result with more. */
  count?: number;
  /** Distance between anchors along the path; overrides `count` when above 0. */
  spacing?: number;
  /** Hold corner anchors where they are. Default `true`. */
  keepCorners?: boolean;
  /** How far the result may stray from the original. Default 0.5. */
  tolerance?: number;
};

/** Resample's params as a form, for the last-operation panel. */
export const RESAMPLE_PARAMS = pref.group(LABEL, {
  count: pref.number('Anchors', 0, { description: 'The anchor count to aim for; 0 aims for the count each path has. Kept corners, open ends and the tolerance can leave more.', min: 0, max: 200, step: 1 }),
  spacing: pref.number('Spacing', 0, { description: 'Distance between anchors along the path; above 0 it overrides Anchors.', min: 0, max: 200, step: 1 }),
  keepCorners: pref.boolean('Keep corners', true, { description: 'Hold corner anchors where they are.' }),
  tolerance: pref.number('Tolerance', 0.5, {
    description: 'How far the result may stray from the original.', min: 0.05, max: 5, step: 0.05, control: 'slider',
  }),
});

const num = (v: unknown): number | undefined => (isFiniteNumber(v) ? v : undefined);

/** `params` as `resamplePath` options. */
function resampleOptions(params: Readonly<ResamplePathParams>): ResamplePathOptions {
  const count = num(params.count) ?? 0;
  const spacing = num(params.spacing);
  const tolerance = num(params.tolerance);
  return {
    ...(spacing !== undefined && spacing > 0 ? { spacing } : count > 0 ? { count } : {}),
    ...(tolerance !== undefined ? { tolerance } : {}),
    keepCorners: params.keepCorners !== false,
  };
}

/**
 * Redistribute each selected path's anchors evenly by arc length
 * (`resamplePath`), aiming for `params.count` anchors (a target that kept
 * corners, open ends and the tolerance can exceed) or spacing them
 * `params.spacing` apart, with corners held unless `params.keepCorners` is
 * false, and curves refitted within `params.tolerance` of the original
 * ({@link ResamplePathParams}). A path the resample would leave as it is gets
 * no edit, and keeps its shape generator; with no selected path changing, the
 * action is disabled. One undo entry.
 */
export const resamplePathAction = defineAction({
  id: 'resamplePath',
  label: LABEL,
  icon: icon('resamplePath'),
  tags: pathOperationTags('command'),
  eligible: { capability: 'shape.create' },
  requires: ['operands', 'scene', 'applyOps', 'view'],
  params: RESAMPLE_PARAMS,
  invoker: {
    timing: 'immediate',
    run: (deps, params) => {
      const ops = planResample(deps, params ?? {}).flatMap(({ target, path, origins }) =>
        reshapeOps(target, path, LABEL, anchorDataPatch(target.node.data, target.path, path, origins)));
      commitOps(deps, ops, LABEL);
    },
  },
  enabled: (deps, _press, _ctx, params) => {
    if (operandPathNodes(deps, 'in-place').length === 0) return ActionDisabledReason.SelectionRequired;
    return planResample(deps, params ?? {}).length > 0 ? true : ActionDisabledReason.NotApplicable;
  },
});

/** Each selected path the resample would change, with its resampled path. A path that comes back the same keeps
 *  everything it has, its shape generator included: an edit that would change nothing is not made. */
function planResample(deps: Parameters<typeof operandPathNodes>[0], params: Readonly<ResamplePathParams>) {
  const options = resampleOptions(params);
  return operandPathNodes(deps, 'in-place').flatMap((target) => {
    const { path, origins } = resamplePathTracked(target.path, options);
    return unchanged(target.path, path) ? [] : [{ target, path, origins }];
  });
}

/** Whether `next` is `current` as it was, compared as written and in the form the resampler writes anchors. */
function unchanged(current: PolygonPath, next: PolygonPath): boolean {
  if (samePolygon(current, next)) return true;
  const { anchors, closed } = pathToAnchors(current);
  return samePolygon(anchorsToPath(anchors, closed, current), next);
}
