/** Throw `error` on its own, as a throwing event listener's error is, so what follows still runs. */
export function reportError(error: unknown): void {
  queueMicrotask(() => {
    throw error;
  });
}
