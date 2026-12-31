import type { Op } from '@weasel-js/history';

/** An adapter's batch commit: apply `ops` as one edit under an optional history label. `false` refuses the batch. */
export type ApplyOps = (ops: Op[], label?: string) => void | boolean;

/**
 * Default `applyOps` implementation: apply each op in order against
 * `adapter`. Used by hooks when an adapter omits `applyOps`. Apps that
 * need history integration (checkpoint + push entry) supply their own
 * `applyOps` instead.
 *
 * Use `dispatchApplyBatch(adapter, ops, label)` to choose between the
 * adapter method and this fallback. The fallback ignores `_label`.
 */
export function applyOpsTo<A>(adapter: A, ops: Op[], _label?: string): void {
  for (const op of ops) op.apply(adapter);
}

/**
 * Dispatcher: invokes `adapter.applyOps` if present, otherwise falls back
 * to `applyOpsTo`. Returns false only when the adapter refuses the batch.
 */
export function dispatchApplyBatch<A>(
  adapter: A & { applyOps?: ApplyOps },
  ops: Op[],
  label?: string,
): boolean {
  if (adapter.applyOps) return adapter.applyOps(ops, label) !== false;
  applyOpsTo(adapter, ops, label);
  return true;
}
