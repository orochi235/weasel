import type { Action, ImmediateInvoker } from '@weasel-js/routing';
import { ActionDisabledReason } from '@weasel-js/routing';
import { hasStroke } from '@weasel-js/core';
import { applyOutlineStroke } from './outlineStroke';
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
  eligible: { capability: 'creates-shapes' },
  requires: ['operands', 'createOutlinesAdapter', 'view', 'notices'],
  invoker: {
    timing: 'immediate',
    run: (deps) => {
      const adapter = deps.createOutlinesAdapter;
      if (!adapter) return;
      const scale = deps.view?.get().scale;
      const ids = deps.operands?.get() ?? (adapter.getSelection() as readonly NodeId[]);
      const pending = withOutlines(adapter, ids, (at) => applyOutlineStroke(adapter, scale ? { scale } : {}, at), 'outlineStroke', deps.notices);
      settleOutlines(pending, deps, adapter, 'outlineStroke', 'Outline Stroke');
    },
  } satisfies ImmediateInvoker,
  enabled: (deps) => {
    const ids = deps?.operands?.get() ?? [];
    if (ids.length === 0) return ActionDisabledReason.SelectionRequired;
    const adapter = deps?.createOutlinesAdapter;
    return adapter && ids.some((id) => hasStroke(adapter.getPaint?.(id)?.stroke) || adapter.getOutline(id)?.stroked === true)
      ? true
      : ActionDisabledReason.NotApplicable;
  },
};
