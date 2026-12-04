import type { Action } from '@weasel-js/routing';

/**
 * Escape mid-gesture tells the dispatcher to abort every in-flight handle
 * (`onEnd('cancel')` on each, no scene mutation). A pointer drag's own session
 * cancels it on Escape first; this reaches the handles no pointer holds.
 *
 * Phase-gated to `[*:engaged]` so it fires only when a handle is in flight,
 * leaving the idle-phase `deselect` action without conflict.
 */
// No `eligible` field: canceling an in-flight gesture must work in every mode.
export const cancelAllAction: Action & { requires: string[] } = {
  id: 'dispatch.cancelAll',
  label: 'Cancel gesture',
  defaultBinding: [{
    spec: {
      kind: 'key',
      key: 'Escape',
      phase: [{ channel: '*', phase: 'engaged' }],
    },
    opts: { id: 'dispatch.cancelAll.key' },
  }],
  requires: ['dispatcher'],
  invoker: {
    timing: 'immediate',
    run: (deps) => {
      const d = deps.dispatcher;
      d?.cancelAll('cancel');
    },
  },
};
