/**
 * Typed numbers into the anchors selected in path edit: the action a number
 * field commits through, so each entry is one undo step.
 */

import { ActionDisabledReason, defineAction, type ActionDeps } from '@weasel-js/routing';
import { createWarnOnce } from '@weasel-js/registry';
import { ANCHOR_FIELDS, writeAnchorField, type AnchorField, type AnchorSet, type NumberEntry } from '@weasel-js/geom';
import { pathOperationTags, type EditAnchorsDep, type PathSymmetryDep, type SetAnchorFieldParams } from '@weasel-js/core';
import { anchorEditWouldChange, commitAnchorEdit, openPathEditOf, requiresAnchorSelection } from './anchorEditing';
import { editedPathSymmetries } from './editAnchors/symmetry';
import type {} from '../actionParamSchema';

/** Params as a trigger hands them over: untyped at run time. */
type RawParams = Readonly<Partial<Record<keyof SetAnchorFieldParams, unknown>>>;

const warnOnce = createWarnOnce();

/** The edit `params` asks for, or null when they name no field, or neither or both of `to` and `by`; `warn`
 *  says so in the console, for a run rather than an `enabled` probe. */
function entryOf(params: RawParams | undefined, warn = false): { field: AnchorField; entry: NumberEntry } | null {
  const field = params?.field as AnchorField | undefined;
  if (!field || !ANCHOR_FIELDS.includes(field)) return null;
  const to = typeof params?.to === 'number', by = typeof params?.by === 'number';
  if (to === by) {
    if (warn) warnOnce('weasel: setAnchorField takes exactly one of `to` and `by`; it was given '
      + `${to ? 'both' : 'neither'}, so it changed nothing.`);
    return null;
  }
  return { field, entry: to ? { to: params!.to as number } : { by: params!.by as number } };
}

/** The edit `params` asks of the selected anchors, their images under `pathSymmetry` with them, or null when it
 *  asks none. */
function fieldEdit(
  deps: ActionDeps | undefined,
  dep: EditAnchorsDep,
  params: RawParams | undefined,
  warn = false,
): ((set: AnchorSet) => boolean) | null {
  const asked = entryOf(params, warn);
  if (!asked || dep.selectedAnchors.size === 0) return null;
  const flats = [...dep.selectedAnchors];
  const symmetry = (deps as { pathSymmetry?: PathSymmetryDep } | undefined)?.pathSymmetry;
  return (set) =>
    writeAnchorField(set, flats, asked.field, asked.entry, editedPathSymmetries(symmetry, dep.editingId, set));
}

/**
 * Set one number of every selected anchor (`writeAnchorField`): its X or Y, or
 * its handle's X, Y, angle, or length, skipping an anchor without that handle.
 * `params` is {@link SetAnchorFieldParams}.
 */
export const setAnchorFieldAction = defineAction({
  id: 'setAnchorField',
  label: 'Set anchor position',
  tags: pathOperationTags('command'),
  eligible: { capability: 'anchors.edit' },
  requires: ['editAnchors', 'pathSymmetry'],
  invoker: {
    timing: 'immediate',
    run: (deps, params) => {
      const dep = openPathEditOf(deps);
      const edit = dep ? fieldEdit(deps, dep, params, true) : null;
      if (dep && edit) commitAnchorEdit(dep, 'Set anchor position', edit);
    },
  },
  // An edit that would change nothing is disabled (ruled 2026-11-10). Asked with no params, as a listing asks,
  // it answers for the selection alone.
  enabled: (deps, _at, _carried, params) => {
    const selection = requiresAnchorSelection(deps);
    if (selection !== true || params === undefined) return selection;
    const edit = fieldEdit(deps, openPathEditOf(deps)!, params);
    return edit && anchorEditWouldChange(deps, edit) ? true : ActionDisabledReason.NotApplicable;
  },
});
