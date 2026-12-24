import type { Action, ImmediateInvoker } from '@weasel-js/routing';
import { ActionDisabledReason } from '@weasel-js/routing';
import { applyOutlineStroke, outlineStrokeDisabledReason } from './outlineStroke';
import { settleOutlines, withOutlines } from './createOutlinesAction';
import type { NodeId } from '@weasel-js/core';
import { icon } from '../icons.gen';
import * as groups from '@weasel-js/editing/groups';

/**
 * Static descriptor for Outline Stroke: replace each operand that is a
 * stroked path, or stroked outline, with the region its stroke covers, filled in
 * the stroke's paint. Reads the `createOutlinesAdapter` dep, published with
 * `useCreateOutlinesAdapter`, and needs its `getWorldPath` and `getPaint` for paths.
 */
export const outlineStrokeAction: Action = {
  id: 'outlineStroke',
  label: 'Outline Stroke',
  icon: icon('core:outlineStroke'),
  group: groups.pathfinder,
  eligible: { capability: 'shape.create' },
  requires: ['operands', 'createOutlinesAdapter', 'view', 'notices'],
  invoker: {
    timing: 'immediate',
    run: (deps) => {
      const adapter = deps.createOutlinesAdapter;
      if (!adapter) return;
      const ids = deps.operands?.get() ?? (adapter.getSelection() as readonly NodeId[]);
      const pending = withOutlines(adapter, ids, (at) => {
        // Read on each try: the view may have zoomed while a face loaded.
        const scale = deps.view?.get().scale;
        return applyOutlineStroke(adapter, scale ? { scale } : {}, at);
      }, 'outlineStroke', deps.notices);
      settleOutlines(pending, deps, adapter, 'outlineStroke', 'Outline Stroke');
    },
  } satisfies ImmediateInvoker,
  enabled: (deps) => {
    const ids = deps?.operands?.get() ?? [];
    if (ids.length === 0) return ActionDisabledReason.SelectionRequired;
    const adapter = deps?.createOutlinesAdapter;
    return adapter ? outlineStrokeDisabledReason(adapter, ids) ?? true : ActionDisabledReason.NotApplicable;
  },
};
