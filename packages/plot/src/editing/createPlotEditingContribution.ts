import { type SurfaceContribution, type AnyScene } from '@weasel-js/core';
import { ActionDisabledReason, type Action } from '@weasel-js/routing';
import type {} from '@weasel-js/text-tools';
import { EDIT_PLOT_VALUE_ACTION_ID, createPlotDragAction, type PlotDragOptions } from './dragAction';
import { PLOT_HANDLE_AFFORDANCE_KIND, PLOT_HANDLE_LAYER_ID, createPlotHandleLayer } from './handleLayer';
import { plotResizeFollower } from './resizeFollower';

/** The action id that absorbs a press on a handle, so it reaches neither marquee nor pan. */
export const GRAB_PLOT_HANDLE_ACTION_ID = 'plot.grabHandle';

/** The action id that opens the chart text under a double-click on a handle, such as a task name inside its bar. */
export const EDIT_PLOT_TEXT_AT_ACTION_ID = 'plot.editTextAt';

const grabHandleAction: Action = {
  id: GRAB_PLOT_HANDLE_ACTION_ID,
  label: 'Grab chart handle',
  group: 'plot',
  invoker: { timing: 'immediate', run: () => {} },
  enabled: () => true as const,
};

const editTextAtAction: Action = {
  id: EDIT_PLOT_TEXT_AT_ACTION_ID,
  label: 'Edit chart text here',
  group: 'plot',
  requires: ['textEdit'],
  eligible: { mode: 'normal' },
  invoker: {
    timing: 'immediate',
    run: (deps, params) => {
      const world = (params as { world?: { x: number; y: number } } | undefined)?.world;
      const hit = world === undefined ? null : deps.textEdit?.textAt(world);
      if (hit) deps.textEdit!.startEdit(hit.id, { caret: hit.caret });
    },
  },
  enabled: (deps, at) => (at !== undefined && deps?.textEdit?.textAt(at) ? true : ActionDisabledReason.NotApplicable),
};

/**
 * Editing a scene's plots by dragging, as one entry to pass as `ambient`: the
 * handle layer, a drag on a handle bound to `plot.editValue`, a double-click on
 * one opening the chart text under it, and a resized plot's marks laid out
 * again at its new size, as the resize previews and in its commit.
 */
export function createPlotEditingContribution(
  opts: PlotDragOptions & { scene: AnyScene },
): SurfaceContribution {
  const actionId = opts.id ?? EDIT_PLOT_VALUE_ACTION_ID;
  const target = `affordance:${PLOT_HANDLE_AFFORDANCE_KIND}` as const;
  const follower = plotResizeFollower(opts.scene, opts.measure);
  return {
    id: 'weasel-plot-editing',
    eligibility: { claimed: [PLOT_HANDLE_LAYER_ID] },
    layers: [createPlotHandleLayer(opts.scene, opts)],
    actions: [createPlotDragAction({ ...opts, id: actionId }), grabHandleAction, editTextAtAction],
    deps: { transformFollowers: (below) => [...(below() ?? []), follower] },
    bindings: [
      { spec: { kind: 'drag', target }, actionId, opts: { id: 'weasel-plot-editing.drag' } },
      { spec: { kind: 'pointerDown', target }, actionId: GRAB_PLOT_HANDLE_ACTION_ID, opts: { id: 'weasel-plot-editing.pointerDown' } },
      { spec: { kind: 'click', target }, actionId: GRAB_PLOT_HANDLE_ACTION_ID, opts: { id: 'weasel-plot-editing.click' } },
      { spec: { kind: 'doubleClick', target }, actionId: EDIT_PLOT_TEXT_AT_ACTION_ID, opts: { id: 'weasel-plot-editing.doubleClick' } },
    ],
  };
}
