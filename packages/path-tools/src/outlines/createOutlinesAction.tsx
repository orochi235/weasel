import type { Action, ImmediateInvoker } from '@weasel-js/routing';
import { ActionDisabledReason, BETWEEN_GESTURES } from '@weasel-js/routing';
import { type NodeId, type NodeOutline, type NodeOutlineError, type NoticesDep, type OperandsDep, warnOutlines, warnUser } from '@weasel-js/core';
import {
  applyCreateOutlines, outlinesDisabledReason, type CreateOutlinesAdapter, type CreateOutlinesResult,
} from './createOutlines';
import { icon } from '../icons.gen';
import { handBackOperands } from '../shared/handBackOperands';

/** What an outline conversion answers when an outline could not be built. */
type OutlinesFailure = { kind: 'failed'; error: NodeOutlineError };

/** What an outline action answers when the adapter's scene was replaced while it waited for an outline to load: it
 *  converted nothing, since the ids it was given name nodes of the scene it began in. */
export type OutlinesDiscarded = { kind: 'noop'; reason: 'scene-replaced' };

/**
 * Run `apply` over the `given` ids, waiting first for any outline whose geometry has not
 * landed (`NodeOutlineError.pending`): a text face is parsed on first use, so
 * the first conversion in a session would otherwise fail. The retry converts
 * them as they were at the call, whatever is selected by then, less any node deleted meanwhile. Warns
 * the user through `notices` (under `tag` on the console without it) when they
 * still cannot be converted, a face that failed to load included. Where the adapter's `getScene` answers another scene
 * after the wait, the retry is dropped: it converts nothing, warns nothing, and answers {@link OutlinesDiscarded}.
 */
export async function withOutlines<R extends { kind: string } | OutlinesFailure>(
  adapter: CreateOutlinesAdapter,
  given: readonly NodeId[],
  apply: (ids: readonly NodeId[]) => R,
  tag: string,
  notices?: NoticesDep,
): Promise<R | OutlinesDiscarded> {
  const ids = [...given];
  const failure = (r: R): NodeOutlineError | null => (r.kind === 'failed' ? (r as OutlinesFailure).error : null);
  let result = apply(ids);
  if (failure(result)?.pending) {
    const scene = adapter.getScene?.();
    const outlines = ids
      .map((id) => adapter.getOutline(id))
      .filter((o): o is NodeOutline => o !== undefined);
    await Promise.allSettled(outlines.map((o) => o.load()));
    // The adapter reads whatever scene is mounted now, and writes to it too: the ids belong to the one it began in.
    if (adapter.getScene?.() !== scene) return { kind: 'noop', reason: 'scene-replaced' };
    result = apply(ids.filter((id) => adapter.getNode(id) != null));
  }
  const error = failure(result);
  if (error) warnOutlines(notices, tag, error);
  return result;
}

/** {@link applyCreateOutlines} through {@link withOutlines}. */
export function runCreateOutlines(
  adapter: CreateOutlinesAdapter, notices?: NoticesDep, ids: readonly NodeId[] = adapter.getSelection() as readonly NodeId[],
): Promise<CreateOutlinesResult | OutlinesDiscarded> {
  return withOutlines(adapter, ids, (at) => applyCreateOutlines(adapter, at), 'createOutlines', notices);
}

/**
 * Settle an outline action's `pending` conversion: hand its results back to `operands`, or, when it throws, warn the
 * user under `label` through `notices`, since an error past the outlines' load reaches no dispatcher.
 */
export function settleOutlines(
  pending: Promise<{ kind: string; resultIds?: readonly string[] }>,
  deps: { operands?: OperandsDep; notices?: NoticesDep },
  adapter: CreateOutlinesAdapter,
  tag: string,
  label: string,
): void {
  pending.then(
    (r) => handBackOperands(deps.operands, adapter, r),
    (err: unknown) => warnUser(deps.notices, tag, `${label} failed`, { description: err instanceof Error ? err.message : String(err) }),
  );
}

/** The `group` Create Outlines sits in, beside the text tools. */
export const TEXT_GROUP = 'text';

/**
 * Static descriptor for Create Outlines: replace the operands that have
 * an outline (text's glyphs) with path nodes carrying it. Reads the
 * `createOutlinesAdapter` dep, published with `useCreateOutlinesAdapter`.
 */
export const createOutlinesAction: Action = {
  id: 'createOutlines',
  label: 'Create Outlines',
  icon: icon('core:createOutlines'),
  group: TEXT_GROUP,
  // Mod+Enter, since Mod+Shift+O is Chrome's bookmark manager.
  defaultBinding: [{ spec: { kind: 'key', key: 'Enter', mods: { mod: true }, phase: BETWEEN_GESTURES }, opts: { id: 'createOutlines.key' } }],
  eligible: { capability: 'shape.create' },
  requires: ['operands', 'createOutlinesAdapter', 'notices'],
  invoker: {
    timing: 'immediate',
    run: (deps) => {
      const adapter = deps.createOutlinesAdapter;
      if (!adapter) return;
      settleOutlines(runCreateOutlines(adapter, deps.notices, deps.operands?.get()), deps, adapter, 'createOutlines', 'Create Outlines');
    },
  } satisfies ImmediateInvoker,
  enabled: (deps) => {
    const ids = deps?.operands?.get() ?? [];
    if (ids.length === 0) return ActionDisabledReason.SelectionRequired;
    const adapter = deps?.createOutlinesAdapter;
    return adapter ? outlinesDisabledReason(adapter, ids) ?? true : ActionDisabledReason.NotApplicable;
  },
};
