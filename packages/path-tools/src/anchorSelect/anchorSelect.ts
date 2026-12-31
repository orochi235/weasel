/**
 * Anchor selection along the path in path edit: grow or shrink it by one
 * anchor, every Nth anchor, corners or smooth anchors, and the complement.
 * They change which anchors are selected and nothing else, so none of them
 * is an undo step.
 */
import type { ActionDeps, ActionParamsOf } from '@weasel-js/routing';
import { ActionDisabledReason, BETWEEN_GESTURES, defineAction } from '@weasel-js/routing';
import {
  anchorCount, cornerAnchors, everyNthAnchor, growAnchorSelection, invertAnchorSelection, pathToAnchors,
  shrinkAnchorSelection, smoothAnchors, type AnchorSet, type PolygonPath,
} from '@weasel-js/geom';
import { pathOperationTags, type EditAnchorsDep } from '@weasel-js/core';
import type { KeySpec } from '@weasel-js/gestures';
import { openPathEditOf } from '../pathEdit/anchorEditing';
import { icon, type PathToolsIconName } from '../icons.gen';
import { pref, type PrefGroup } from '@weasel-js/prefs-schema';
import { isFiniteNumber } from '@weasel-js/registry';

/** The group every action here is in, which an `ActionBar` can show. */
export const ANCHOR_SELECTION_GROUP = 'anchorSelection';

type Pick<P> = (set: AnchorSet, selected: number[], params: Readonly<Partial<P>> | undefined) => number[];

/** The edited path decoded, or null when it is not a polygon. */
function editedSet(dep: EditAnchorsDep): AnchorSet | null {
  const path = dep.getEditablePath(dep.editingId) as PolygonPath | undefined;
  return path && path.kind === 'polygon' ? pathToAnchors(path) : null;
}

/** The open path's anchors and those of them selected, or null with no editable polygon open. */
function editedSelection(deps: ActionDeps | undefined): { set: AnchorSet; selected: number[] } | null {
  const dep = openPathEditOf(deps);
  const set = dep ? editedSet(dep) : null;
  if (!dep || !set) return null;
  const total = anchorCount(set);
  return { set, selected: [...dep.selectedAnchors].filter((k) => k >= 0 && k < total) };
}

/** Enabled with an editable polygon open, and when `needsSelection`, one of its anchors selected. */
function selectionGate(needsSelection: boolean) {
  return (deps?: ActionDeps): true | ActionDisabledReason => {
    const at = editedSelection(deps);
    if (!at) return ActionDisabledReason.SelectionRequired;
    return needsSelection && at.selected.length === 0 ? ActionDisabledReason.SelectionRequired : true;
  };
}

/** A selection command bound to `key`; `needsSelection` when `pick` reads
 *  the current selection and so has nothing to do without one. */
function createAnchorSelectAction<const Id extends PathToolsIconName>(
  id: Id, label: string, key: KeySpec, needsSelection: boolean, pick: Pick<ActionParamsOf<Id>>, params?: PrefGroup,
) {
  const enabled = selectionGate(needsSelection);
  return defineAction<Id>({
    id,
    label,
    icon: icon(id),
    group: ANCHOR_SELECTION_GROUP,
    tags: pathOperationTags('command'),
    defaultBinding: [{ spec: { ...key, phase: BETWEEN_GESTURES }, opts: { id: `${id}.key` } }],
    eligible: { capability: 'anchors.edit' },
    requires: ['editAnchors'],
    ...(params ? { params } : {}),
    invoker: {
      timing: 'immediate',
      run: (deps, params) => {
        const at = enabled(deps) === true ? editedSelection(deps) : null;
        if (at) openPathEditOf(deps)!.setSelectedAnchors(pick(at.set, at.selected, params));
      },
    },
    enabled,
  });
}

/** A key with Alt held, matched on `code` too: with Alt held on a Mac the
 *  key reads as another glyph. */
const altKey = (key: string, code: string): KeySpec => ({ kind: 'key', key, code, mods: { alt: true } });

/** Select every Nth anchor's params as a form. Selecting anchors is no undo step, so no last-operation panel
 *  shows it; a bar or a menu driving the action reads its range here. */
export const SELECT_EVERY_NTH_ANCHOR_PARAMS = pref.group('Select every Nth anchor', {
  n: pref.number('Every', 2, { description: 'Select one anchor in this many along each subpath.', min: 1, max: 100, step: 1 }),
});

/** The count `params.n` asks for, the form's default when it names none. */
const stepOf = (params: Readonly<{ n?: number }> | undefined): number => {
  const n = params?.n;
  return isFiniteNumber(n) && n >= 1 ? Math.floor(n) : SELECT_EVERY_NTH_ANCHOR_PARAMS.children.n.default;
};

/** Add each selected anchor's neighbors along the path. `]`. */
export const growAnchorSelectionAction = createAnchorSelectAction(
  'growAnchorSelection', 'Grow anchor selection', { kind: 'key', key: ']', code: 'BracketRight' }, true,
  (set, selected) => growAnchorSelection(set, selected),
);

/** Drop the anchors at the ends of each selected run. `[`. */
export const shrinkAnchorSelectionAction = createAnchorSelectAction(
  'shrinkAnchorSelection', 'Shrink anchor selection', { kind: 'key', key: '[', code: 'BracketLeft' }, true,
  (set, selected) => shrinkAnchorSelection(set, selected),
);

/**
 * Select every `params.n`th anchor along each subpath, counting
 * from its first selected anchor, or from the start of every subpath when
 * none is selected. Alt+N.
 */
export const selectEveryNthAnchorAction = createAnchorSelectAction(
  'selectEveryNthAnchor', 'Select every Nth anchor', altKey('n', 'KeyN'), false,
  (set, selected, params) => everyNthAnchor(set, stepOf(params), selected), SELECT_EVERY_NTH_ANCHOR_PARAMS,
);

/** Select every corner anchor of the edited path. Alt+C. */
export const selectCornerAnchorsAction = createAnchorSelectAction(
  'selectCornerAnchors', 'Select corner anchors', altKey('c', 'KeyC'), false,
  (set) => cornerAnchors(set),
);

/** Select every smooth anchor of the edited path. Alt+M. */
export const selectSmoothAnchorsAction = createAnchorSelectAction(
  'selectSmoothAnchors', 'Select smooth anchors', altKey('m', 'KeyM'), false,
  (set) => smoothAnchors(set),
);

/** Select the anchors that are not selected, and only those. Alt+I. */
export const invertAnchorSelectionAction = createAnchorSelectAction(
  'invertAnchorSelection', 'Invert anchor selection', altKey('i', 'KeyI'), false,
  (set, selected) => invertAnchorSelection(set, selected),
);
