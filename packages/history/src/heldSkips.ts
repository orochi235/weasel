/**
 * Holding back `onSkip` until the step that met each skip has settled, as `onEvict` waits for its step: a callback
 * that clears or steps the history then finds its stacks as the step left them. Replay is synchronous, so one hold
 * stands for every history a step reaches.
 */
let held: (() => void)[] | undefined;

/** Hold `deliver` for the step running now, or answer false when none is: the caller delivers it itself. */
export function holdSkip(deliver: () => void): boolean {
  if (!held) return false;
  held.push(deliver);
  return true;
}

/** Run `step`, holding each skip it meets, and hand them, in the order met, to `release` once it has finished, a throw
 *  included. A hold inside another leaves its skips to the outer one. */
export function holdingSkips<T>(step: () => T, release: (deliver: () => void) => void = (deliver) => deliver()): T {
  if (held) return step();
  const mine: (() => void)[] = [];
  held = mine;
  try {
    return step();
  } finally {
    held = undefined;
    if (mine.length > 0) release(() => { for (const deliver of mine) deliver(); });
  }
}
