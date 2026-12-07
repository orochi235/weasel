/**
 * Average and Join on the anchors selected in path edit.
 */

import { pathOperationTags, type EditAnchorsDep } from '@weasel-js/core';
import type { Action, ImmediateInvoker } from '@weasel-js/routing';
import { ActionDisabledReason } from '@weasel-js/routing';
import {
  averageAnchorsAt, editAnchorSetTracked, joinAnchorsAt, joinSubpathEnds, subpathEndAt, type AnchorSet, type AverageAxis,
  type JoinOptions, type PolygonPath,
} from '@weasel-js/geom';
import { anchorEditWouldChange, commitAnchorEdit, commitAnchorFrame, openPathEditOf } from './anchorEditing';
import { turnedOrigins, turnedSubpathsFor } from '../pathCommands/turnedOrigins';
import { icon } from '../icons.gen';
import { BETWEEN_GESTURES } from '@weasel-js/routing';
import * as groups from '@weasel-js/core/groups';

/** An edit of an anchor set at its selected anchors, answering whether it changed anything. */
export type AnchorEdit = (set: AnchorSet, selected: number[]) => boolean;

const axisOf = (params: Record<string, unknown> | undefined): AverageAxis => {
  const axis = params?.axis;
  return axis === 'x' || axis === 'y' ? axis : 'both';
};

/**
 * Move the selected anchors to their mean position:
 * `params.axis` `'both'` (the default) stacks them on one point, `'x'` lines
 * them up on one vertical, `'y'` on one horizontal.
 */
export const averageAnchorsAction: Action & { requires: string[] } = {
  id: 'averageAnchors',
  label: 'Average anchors',
  icon: icon('core:averageAnchors'),
  tags: pathOperationTags('command'),
  group: groups.anchors,
  variants: [
    { key: 'both', label: 'Average anchors', params: { axis: 'both' } },
    { key: 'x', label: 'Line anchors up vertically', params: { axis: 'x' } },
    { key: 'y', label: 'Line anchors up horizontally', params: { axis: 'y' } },
  ],
  // Shift, since Mod+Alt+J is Chrome's console. `code` too: with Alt held on
  // a Mac the key reads as another glyph.
  defaultBinding: [{
    spec: { kind: 'key', key: 'j', code: 'KeyJ', mods: { mod: true, alt: true, shift: true }, phase: BETWEEN_GESTURES },
    opts: { id: 'averageAnchors.key', params: { axis: 'both' } },
  }],
  eligible: { capability: 'edits-anchors' },
  requires: ['editAnchors'],
  invoker: {
    timing: 'immediate',
    run: (deps, params) => {
      const dep = openPathEditOf(deps);
      if (!dep || dep.selectedAnchors.size < 2) return;
      const selected = [...dep.selectedAnchors];
      commitAnchorEdit(dep, 'Average anchors', (set) => averageAnchorsAt(set, selected, axisOf(params)));
    },
  } as ImmediateInvoker,
  enabled: (deps, _at, _carried, params) => {
    const dep = openPathEditOf(deps);
    if (!dep || dep.selectedAnchors.size < 2) return ActionDisabledReason.SelectionRequired;
    const selected = [...dep.selectedAnchors];
    return anchorEditWouldChange(deps, (set) => averageAnchorsAt(set, selected, axisOf(params)))
      ? true : ActionDisabledReason.NotApplicable;
  },
};

/** An edit joining the two selected end anchors, spanning the gap as
 *  `options` says (`joinAnchorsAt`). */
export const joinSelectedAnchors = (options: JoinOptions): AnchorEdit => (set, selected) =>
  selected.length === 2 && joinAnchorsAt(set, selected[0], selected[1], options);
const join = joinSelectedAnchors({});

/**
 * Commit the join of the two `selected` end anchors, as {@link joinSelectedAnchors} makes it, in one history entry,
 * each point of a subpath the join turns around marked reversed so its per-anchor data, such as left and right
 * stroke widths, turns with it. False when it commits nothing.
 */
export function commitAnchorJoin(dep: EditAnchorsDep, label: string, selected: readonly number[], options: JoinOptions): boolean {
  const path = dep.getEditablePath(dep.editingId) as PolygonPath | undefined;
  if (path?.kind !== 'polygon' || selected.length !== 2 || selected[0] === selected[1]) return false;
  const turned = new Set<number>();
  const made = editAnchorSetTracked(path, (set) => {
    const a = subpathEndAt(set, selected[0]);
    const b = subpathEndAt(set, selected[1]);
    if (!a || !b) return false;
    for (const s of turnedSubpathsFor(a, b)) turned.add(s);
    return joinSubpathEnds(set, a, b, options);
  });
  return commitAnchorFrame(dep, label, made && { path: made.path, origins: turnedOrigins(path, made.origins, turned) });
}

/**
 * Join the two selected anchors, each the end of an open
 * subpath: the ends of one subpath close it, and ends of two make them one
 * (`joinAnchorsAt`). Joining renumbers the anchors, so the anchor selection
 * is cleared.
 */
export const joinAnchorsAction: Action & { requires: string[] } = {
  id: 'joinAnchors',
  label: 'Join anchors',
  icon: icon('core:join'),
  tags: pathOperationTags('command'),
  group: groups.anchors,
  defaultBinding: [{ spec: { kind: 'key', key: 'j', mods: { mod: true }, phase: BETWEEN_GESTURES }, opts: { id: 'joinAnchors.key' } }],
  eligible: { capability: 'edits-anchors' },
  requires: ['editAnchors'],
  invoker: {
    timing: 'immediate',
    run: (deps) => {
      const dep = openPathEditOf(deps);
      if (!dep || dep.selectedAnchors.size !== 2) return;
      if (commitAnchorJoin(dep, 'Join anchors', [...dep.selectedAnchors], {})) dep.setSelectedAnchors([]);
    },
  } as ImmediateInvoker,
  enabled: (deps) => {
    const dep = openPathEditOf(deps);
    if (!dep || dep.selectedAnchors.size !== 2) return ActionDisabledReason.SelectionRequired;
    return anchorEditWouldChange(deps, (set) => join(set, [...openPathEditOf(deps)!.selectedAnchors]))
      ? true : ActionDisabledReason.NotApplicable;
  },
};
