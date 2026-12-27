/** Which queued writes a send takes: all of them, or those the retry timer sends again. */
export type Taking = 'all' | 'retried';

/** One send, which the flushes it was made for wait on. */
export interface Attempt {
  ended: boolean;
}

/** The batches on their way, and what waits for the last of them to end. */
export function createBatches(idle: () => void) {
  let active = 0;
  let waiting: (() => void)[] = [];
  function startWaiting(): void {
    if (active > 0) return;
    const next = waiting;
    waiting = [];
    for (const start of next) start();
  }
  return {
    busy: () => active > 0,
    run: async (send: () => Promise<void>, done: () => void): Promise<void> => {
      active++;
      try {
        await send();
      } finally {
        active--;
        // On its own, so a callback that throws cannot keep the batch from ending, and ahead of what `done` resolves.
        if (active === 0) queueMicrotask(idle);
        done();
        startWaiting();
      }
    },
    /** Run `start` once no batch is on its way, at once when none is. */
    whenIdle: (start: () => void): void => {
      if (active === 0) start();
      else waiting.push(start);
    },
  };
}

/** The one send waiting for the batch on its way to end, which every call made meanwhile shares; it takes the most any
 *  of them asked for. */
export function createFollowUp(
  batches: { whenIdle(start: () => void): void },
  send: (taking: Taking, attempt: Attempt) => void,
): (taking: Taking) => Attempt {
  let waiting: { taking: Taking; attempt: Attempt } | null = null;
  return (taking) => {
    if (waiting) {
      if (taking === 'all') waiting.taking = 'all';
      return waiting.attempt;
    }
    const mine = { taking, attempt: { ended: false } };
    waiting = mine;
    batches.whenIdle(() => {
      waiting = null;
      send(mine.taking, mine.attempt);
    });
    return mine.attempt;
  };
}

/** A send held until no batch is on its way, which `now` starts at once if it has not left: for a page leaving. */
export function createHeldSend(batches: { whenIdle(start: () => void): void }): { hold(send: () => void): void; now(): void } {
  let held: (() => void) | null = null;
  return {
    hold: (send) => {
      const start = (): void => {
        if (held !== start) return;
        held = null;
        send();
      };
      held = start;
      batches.whenIdle(start);
    },
    now: () => held?.(),
  };
}
