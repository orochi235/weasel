/**
 * Bridge: join open path ends with a curve that leaves each end along the
 * direction its path was heading, on whole paths or on the two anchors
 * selected in path edit.
 */
import { type Action, ActionDisabledReason, BETWEEN_GESTURES, defineAction } from '@weasel-js/routing';
import { pathOperationTags, representationOf, type EditAnchorsDep } from '@weasel-js/core';
import { anchorEditWouldChange, openPathEditOf } from '../pathEdit/anchorEditing';
import { createJoinPathsAction } from '../pathCommands/cutJoin';
import { commitAnchorJoin, joinSelectedAnchors } from '../pathEdit/anchorJoin';
import { pref } from '@weasel-js/prefs-schema';
import { icon } from '../icons.gen';
import type {} from '../actionParamSchema';
import { isFiniteNumber } from '@weasel-js/registry';
import { editAnchorSetTracked, samePolygon, type PolygonPath } from '@weasel-js/geom';
import * as groups from '@weasel-js/core/groups';

/** How long Bridge makes each handle, as a fraction of the gap, when its
 *  params name no `tension`. */
export const DEFAULT_BRIDGE_TENSION = 0.4;

/** Bridge's params as a form, for the last-operation panel. */
export const BRIDGE_PARAMS = pref.group('Bridge', {
  tension: pref.number('Tension', DEFAULT_BRIDGE_TENSION, {
    description: 'How long each handle is, as a fraction of the gap.', min: 0, max: 1.5, step: 0.05, control: 'slider',
  }),
});

/** A bridge's `params.tension`, or the default. Negative reads as `0`. */
export function bridgeTensionOf(params: Readonly<Record<string, unknown>> | undefined): number {
  const t = params?.tension;
  return isFiniteNumber(t) ? Math.max(0, t) : DEFAULT_BRIDGE_TENSION;
}

/**
 * Bridge open paths: as `joinPaths`, but the gap is spanned by
 * a curve leaving each end along the direction its path was heading, each
 * handle `params.tension` times the gap long (default
 * {@link DEFAULT_BRIDGE_TENSION}). Two paths become one. In path edit,
 * `bridgeAnchors` bridges the two selected anchors instead.
 */
export const bridgePathsAction: Action & { requires: string[] } = {
  ...createJoinPathsAction(
    {
      id: 'bridgePaths',
      label: 'Bridge',
      icon: icon('core:bridge'),
      // `code` too: with Alt held on a Mac the key reads as another glyph.
      defaultBinding: [{ spec: { kind: 'key', key: 'j', code: 'KeyJ', mods: { alt: true }, phase: BETWEEN_GESTURES }, opts: { id: 'bridgePaths.key' } }],
    },
    (params) => ({ tension: bridgeTensionOf(params) }),
  ),
  params: BRIDGE_PARAMS,
};

/** The open node's editable path with the `selected` anchors bridged at `tension`, or null when they cannot be. */
function bridgedAt(dep: EditAnchorsDep, selected: readonly number[], tension: number): PolygonPath | null {
  const path = dep.getEditablePath(dep.editingId) as PolygonPath | null;
  if (path?.kind !== 'polygon') return null;
  const bridge = joinSelectedAnchors({ tension });
  return editAnchorSetTracked(path, (set) => bridge(set, [...selected]))?.path ?? null;
}

/** Whether the open node is drawn through a representation, which rebuilds its curve from the anchors and so keeps
 *  no handle a bridge, and the bridge of `selected` at `tension` adds one: it differs from the same join at 0, as
 *  ends that meet do not, being merged with no handle made. */
function dropsBridgeHandles(dep: EditAnchorsDep, selected: readonly number[], tension: number): boolean {
  if (tension <= 0 || representationOf(dep.extensions, dep.getNodeShape(dep.editingId)?.data) === null) return false;
  const at = bridgedAt(dep, selected, tension), flat = bridgedAt(dep, selected, 0);
  return !(at && flat && samePolygon(at, flat));
}

/**
 * Bridge the two selected anchors, each the end of an open
 * subpath, as `joinAnchors` does, but with a curve leaving each end along the
 * direction its path was heading, each handle `params.tension` times the gap
 * long (`bridgePaths`'s default when absent). The anchor selection is
 * cleared. Unavailable on a node drawn through a representation, such as a
 * spiro, which keeps no handles, wherever the bridge would add one: above a
 * tension of 0, unless the two ends meet and merge.
 */
export const bridgeAnchorsAction = defineAction({
  id: 'bridgeAnchors',
  label: 'Bridge anchors',
  tags: pathOperationTags('command'),
  icon: icon('core:bridge'),
  group: groups.anchors,
  params: BRIDGE_PARAMS,
  defaultBinding: [{ spec: { kind: 'key', key: 'j', code: 'KeyJ', mods: { alt: true }, phase: BETWEEN_GESTURES }, opts: { id: 'bridgeAnchors.key' } }],
  eligible: { capability: 'anchors.edit' },
  requires: ['editAnchors'],
  invoker: {
    timing: 'immediate',
    run: (deps, params) => {
      const dep = openPathEditOf(deps);
      const tension = bridgeTensionOf(params);
      if (!dep || dep.selectedAnchors.size !== 2 || dropsBridgeHandles(dep, [...dep.selectedAnchors], tension)) return;
      commitAnchorJoin(dep, 'Bridge anchors', [...dep.selectedAnchors], { tension });
    },
  },
  enabled: (deps, _at, _carried, params) => {
    const dep = openPathEditOf(deps);
    if (!dep || dep.selectedAnchors.size !== 2) return ActionDisabledReason.SelectionRequired;
    const tension = bridgeTensionOf(params);
    const selected = [...dep.selectedAnchors];
    if (dropsBridgeHandles(dep, selected, tension)) return ActionDisabledReason.NotApplicable;
    const bridge = joinSelectedAnchors({ tension });
    return anchorEditWouldChange(deps, (set) => bridge(set, selected)) ? true : ActionDisabledReason.NotApplicable;
  },
});
