/**
 * Whether the ops applying now put back a failed step rather than take one. Replay is synchronous,
 * so nested histories can restore the enclosing rollback when they finish.
 */
let current: { skips: number } | undefined;

export function rollbackSkipCount(): number {
  return current?.skips ?? 0;
}

export function noteRollbackSkip(): void {
  if (current) current.skips++;
}

/** Whether a rollback is applying ops now. */
export function rollingBack(): boolean {
  return current !== undefined;
}

/** Run `fn` as a rollback, so what it applies reads as no step. */
export function rollBack<T>(fn: () => T): T {
  const previous = current;
  current = { skips: 0 };
  try {
    return fn();
  } finally {
    current = previous;
  }
}
