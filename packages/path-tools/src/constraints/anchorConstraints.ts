/**
 * Add and remove geometric constraints on the anchors selected in path edit.
 * Neither has a default binding: a consumer binds each kind it offers, with
 * the kind as a param (see `<SceneCanvas tune>`). A bar, menu or palette lists
 * `constrainAnchors` once per kind.
 */

import {
  type Action, type ActionDeps, ActionDisabledReason, type ActionParamsOf, type DescriptorParams, type ActionVariantOf, defineAction,
  type ImmediateInvoker,
} from '@weasel-js/routing';
import { deepEqual, isFiniteNumber } from '@weasel-js/registry';
import {
  constraintAnchors,
  pathAnchorPoints,
  segmentBetween,
  type AnchorPair,
  type PathConstraint,
  type PathConstraintKind,
  type PolygonPath,
} from '@weasel-js/geom';
import { type EditAnchorsDep, pathOperationTags } from '@weasel-js/core';
import { openPathEditOf } from '../pathEdit/anchorEditing';
import { canDeleteSelectedMark, deleteSelectedMark } from '../pathEdit/pathEditMarks';
import { constraintsOf } from './pathConstraints';
import { editedPath, keepsConstraints, selectedConstraintOf, setConstraints } from './constraintsExtension';
import { icon } from '../icons.gen';
import type { IconRef } from '@weasel-js/icons';

/** The `group` the constraint actions sit in. */
export const CONSTRAINTS_GROUP = 'constraints';

/** Every constraint kind's name, in the order a menu lists them. */
export const CONSTRAINT_KIND_LABELS: Readonly<Record<PathConstraintKind, string>> = {
  horizontal: 'Horizontal',
  vertical: 'Vertical',
  parallel: 'Parallel',
  perpendicular: 'Perpendicular',
  equalLength: 'Equal length',
  length: 'Length',
  coincident: 'Coincident',
  fixed: 'Fixed',
  tangent: 'Tangent',
  onPath: 'On path',
};

/** Params for `constrainAnchors`: the kind, and for `length` alone, the length to hold. */
export type ConstrainAnchorsParams =
  | {
    kind: 'length';
    /** The length to hold. Default: each pair's length now. */
    length?: number;
  }
  | { kind: Exclude<PathConstraintKind, 'length'>; length?: undefined };

const pairsOf = (anchors: readonly number[]): AnchorPair[] =>
  anchors.slice(1).map((b, i) => [anchors[i], b] as const);

/** Two segments from three anchors, meeting at the middle one, or from four, as two pairs. */
function segmentPair(anchors: readonly number[]): readonly [AnchorPair, AnchorPair] | null {
  if (anchors.length === 3) return [[anchors[0], anchors[1]], [anchors[1], anchors[2]]];
  if (anchors.length === 4) return [[anchors[0], anchors[1]], [anchors[2], anchors[3]]];
  return null;
}

/**
 * The constraints of `kind` that `anchors`, in the order they were selected,
 * ask for: each anchor for `fixed`; each anchor with both handles for
 * `tangent`; for `onPath`, the first anchor held on a segment: of three, the
 * one the other two end, and of two, the one-anchor loop the second closes on
 * itself, since a selection cannot name that anchor twice; each consecutive
 * pair for `horizontal`, `vertical`, `length`, and `coincident`; and for the
 * kinds relating two segments, three anchors as two segments sharing the
 * middle one or four as two pairs. Empty when the anchors cannot make that
 * kind, or when one is not an anchor of `path`. Only the `length` kind reads
 * `length`; one that is not a finite number at or above zero is ignored for
 * the pair's measured one.
 */
export function constraintsForAnchors(
  kind: PathConstraintKind,
  anchors: readonly number[],
  path: PolygonPath,
  length?: number,
): PathConstraint[] {
  const points = pathAnchorPoints(path);
  if (!anchors.every((a) => Number.isInteger(a) && a >= 0 && a < points.length)) return [];
  switch (kind) {
    case 'fixed': return anchors.map((anchor) => ({ kind, anchor }));
    case 'onPath': {
      const segment = anchors.length === 3 ? segmentBetween(path, anchors[1], anchors[2])
        : anchors.length === 2 ? segmentBetween(path, anchors[1], anchors[1]) : null;
      return segment ? [{ kind, anchor: anchors[0], segment }] : [];
    }
    case 'tangent': return anchors.filter((a) => points[a].inHandle && points[a].outHandle).map((anchor) => ({ kind, anchor }));
    case 'horizontal':
    case 'vertical': return pairsOf(anchors).map((segment) => ({ kind, segment }));
    case 'coincident': return pairsOf(anchors).map((pair) => ({ kind, anchors: pair }));
    case 'length': {
      const given = isFiniteNumber(length) && length >= 0 ? length : undefined;
      return pairsOf(anchors).map((segment) => ({
        kind,
        segment,
        length: given ?? Math.hypot(points[segment[1]].x - points[segment[0]].x, points[segment[1]].y - points[segment[0]].y),
      }));
    }
    default: {
      const segments = segmentPair(anchors);
      return segments ? [{ kind, segments }] : [];
    }
  }
}

const sortedPair = ([a, b]: AnchorPair): AnchorPair => (a <= b ? [a, b] : [b, a]);

/** `c` as it reads whichever order its anchors were selected in: each pair low anchor first, a kind's two segments in order. */
function canonicalConstraint(c: PathConstraint): PathConstraint {
  switch (c.kind) {
    case 'horizontal':
    case 'vertical':
    case 'length': return { ...c, segment: sortedPair(c.segment) };
    case 'coincident': return { ...c, anchors: sortedPair(c.anchors) };
    case 'parallel':
    case 'perpendicular':
    case 'equalLength': {
      const [s, t] = c.segments.map(sortedPair);
      return { ...c, segments: s[0] < t[0] || (s[0] === t[0] && s[1] <= t[1]) ? [s, t] : [t, s] };
    }
    default: return c;
  }
}

const sameConstraint = (a: PathConstraint, b: PathConstraint) =>
  deepEqual(canonicalConstraint(a), canonicalConstraint(b), { undefinedAsAbsent: true });

/** The constraints adding `params` to the edited path's would leave it with, or null for no change. */
function withAdded(dep: EditAnchorsDep, params: Readonly<Partial<ConstrainAnchorsParams>> | undefined): PathConstraint[] | null {
  const path = editedPath(dep);
  if (!path || !params?.kind) return null;
  const current = constraintsOf(dep.getNodeShape(dep.editingId)?.data);
  const added = constraintsForAnchors(params.kind, [...dep.selectedAnchors], path, params.length)
    .filter((c) => !current.some((had) => sameConstraint(had, c)));
  return added.length > 0 ? [...current, ...added] : null;
}

/** The constraints left once those on only selected anchors, of `kind` when given, are gone; null for no change. */
function withRemoved(dep: EditAnchorsDep, kind: PathConstraintKind | undefined): PathConstraint[] | null {
  const current = constraintsOf(dep.getNodeShape(dep.editingId)?.data);
  const kept = current.filter((c) =>
    (kind !== undefined && c.kind !== kind) || !constraintAnchors(c).every((a) => dep.selectedAnchors.has(a)));
  return kept.length < current.length ? kept : null;
}

function constraintCommand<const Id extends 'constrainAnchors' | 'unconstrainAnchors'>(
  id: Id,
  label: string,
  glyph: IconRef,
  next: (dep: EditAnchorsDep, params: Readonly<Partial<ActionParamsOf<Id>>> | undefined) => PathConstraint[] | null,
  variants?: readonly ActionVariantOf<DescriptorParams<Id>>[],
) {
  const ready = (deps: ActionDeps | undefined) => {
    const dep = openPathEditOf(deps);
    return dep && keepsConstraints(dep) && dep.selectedAnchors.size > 0 ? dep : null;
  };
  return defineAction<Id>({
    id,
    label,
    icon: glyph,
    group: CONSTRAINTS_GROUP,
    ...(variants ? { variants } : {}),
    tags: pathOperationTags('drag'),
    eligible: { capability: 'anchors.edit' },
    requires: ['editAnchors'],
    invoker: {
      timing: 'immediate',
      run: (deps, params) => {
        const dep = ready(deps);
        const list = dep && next(dep, params);
        if (dep && list) setConstraints(dep, list, label);
      },
    },
    // An edit that would change nothing is disabled (ruled 2026-11-10), by the same `next` the run takes.
    enabled: (deps, _at, _carried, params) => {
      const dep = ready(deps);
      if (!dep) return ActionDisabledReason.SelectionRequired;
      return next(dep, params) ? true : ActionDisabledReason.NotApplicable;
    },
  });
}

/**
 * Delete the constraint selected in path edit, as a command. Delete and
 * Backspace reach it through `deleteAnchors`, which deletes whichever of the
 * two is selected, so the keys have one binding.
 */
export const deleteConstraintAction: Action & { requires: string[] } = {
  id: 'deleteConstraint',
  label: 'Delete constraint',
  icon: icon('core:delete'),
  group: CONSTRAINTS_GROUP,
  eligible: { capability: 'anchors.edit' },
  requires: ['editAnchors'],
  invoker: {
    timing: 'immediate',
    run: (deps) => {
      const dep = openPathEditOf(deps);
      if (dep && selectedConstraintOf(dep) !== null) deleteSelectedMark(dep);
    },
  } as ImmediateInvoker,
  enabled: (deps) => {
    const dep = openPathEditOf(deps);
    return dep && selectedConstraintOf(dep) !== null && canDeleteSelectedMark(dep) ? true : ActionDisabledReason.SelectionRequired;
  },
};

/**
 * Constrain the selected anchors: params `{ kind }`, and `length` with the
 * `length` kind, read as {@link constraintsForAnchors} reads them. The path moves the least that
 * makes every constraint hold; a constraint that conflicts with the rest is
 * kept all the same, left unsolved, and shown as a conflict.
 */
export const constrainAnchorsAction = constraintCommand(
  'constrainAnchors',
  'Constrain anchors',
  icon('constrainAnchors'),
  (dep, params) => withAdded(dep, params),
  (Object.entries(CONSTRAINT_KIND_LABELS) as [PathConstraintKind, string][])
    .map(([kind, label]) => ({ key: kind, label, params: { kind } })),
);

/**
 * Remove the constraints whose anchors are all selected — only those of
 * `kind` when the params name one.
 */
export const unconstrainAnchorsAction = constraintCommand(
  'unconstrainAnchors',
  'Remove constraints',
  icon('unconstrainAnchors'),
  (dep, params) => withRemoved(dep, params?.kind),
);
