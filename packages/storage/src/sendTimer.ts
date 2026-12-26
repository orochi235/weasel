import { after } from '@weasel-js/registry';

/** Calls `send` once `debounceMs` has passed with no `schedule`, or `maxWaitMs` after the first one. */
export function createSendTimer(debounceMs: number, maxWaitMs: number, send: () => void) {
  let cancel: (() => void) | undefined;
  let firstQueuedAt: number | undefined;
  return {
    schedule: () => {
      const now = Date.now();
      firstQueuedAt ??= now;
      cancel?.();
      const wait = Math.max(0, Math.min(debounceMs, firstQueuedAt + maxWaitMs - now));
      cancel = after(wait, send);
    },
    stop: () => {
      cancel?.();
      cancel = undefined;
      firstQueuedAt = undefined;
    },
  };
}
