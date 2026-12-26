/**
 * The context's generations: a loss ends one and the restore another, since what a lost context hands out is as
 * dead as what it held. Each handle the recorder mints is of the generation it was minted in, and one of an earlier
 * generation is dead, as is one killed since. Each of `states` is dropped as a generation ends. Listening from the
 * recorder's creation, it hears an event before any renderer does, so `isLost` is current when a renderer's handler
 * asks.
 */
export function watchGenerations(canvas: EventTarget, states: readonly { lose(): void }[]) {
  let current = 0;
  let lost = false;
  const born = new WeakMap<object, number>();
  const killed = new WeakSet<object>();
  for (const [event, nowLost] of [['webglcontextlost', true], ['webglcontextrestored', false]] as const) {
    canvas.addEventListener(event, () => {
      lost = nowLost;
      current++;
      for (const state of states) state.lose();
    });
  }
  return {
    mint(handle: object) { born.set(handle, current); },
    /** `handle` was deleted, and no later call may use it. */
    kill(handle: unknown) { if (typeof handle === 'object' && handle !== null) killed.add(handle); },
    /** Whether `value` is a handle that was killed, or that the recorder minted in an earlier generation. One it
     *  never minted, as a test may pass, is alive until killed. */
    isDead(value: unknown): boolean {
      if (typeof value !== 'object' || value === null) return false;
      if (killed.has(value)) return true;
      const generation = born.get(value);
      return generation !== undefined && generation !== current;
    },
    /** What `isContextLost()` answers: true from the loss to the restore. */
    isLost: () => lost,
  };
}
