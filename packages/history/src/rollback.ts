/**
 * Whether the ops applying now put back a failed step rather than take one. Shared by every history:
 * ops apply synchronously, so one counter covers nested rollbacks.
 */
let rollbacks = 0;

/** Whether a rollback is applying ops now. */
export function rollingBack(): boolean {
  return rollbacks > 0;
}

/** Run `fn` as a rollback, so what it applies reads as no step. */
export function rollBack<T>(fn: () => T): T {
  rollbacks++;
  try {
    return fn();
  } finally {
    rollbacks--;
  }
}
