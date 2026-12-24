import { runBehaviorCancel } from '@weasel-js/core';

/** Behaviors as closing a run reads them. */
export type Cancelable<TCtx> = readonly { onCancel?(ctx: TCtx): void; onSettled?(ctx: TCtx, committed: boolean): void }[];

/** Cancels the behaviors while another error is already on its way out, which wins over theirs. */
export function cancelQuietly<TCtx>(behaviors: Cancelable<TCtx>, ctx: TCtx): void {
  try {
    runBehaviorCancel(behaviors, ctx);
  } catch { /* the error that closed the gesture is the one reported */ }
}
