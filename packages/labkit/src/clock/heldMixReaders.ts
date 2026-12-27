import type { TrialClock } from './trialClock';

/** The followed subjects one view reads, in two generations: the one being read, and the one before, so reads that
 *  move on while others are still made do not have theirs dropped and followed again. */
export interface Reads {
  readonly clock: TrialClock;
  /** The time its clock stood at as this generation began. */
  at: number;
  /** The task this generation began in. */
  task: object | null;
  now: Set<unknown>;
  before: Set<unknown>;
}

/** The views still in use, held weakly: a render that is dropped makes one that nothing says is gone. */
export function createReaders() {
  const refs = new Set<WeakRef<Reads>>();
  /** How many references are held before the dead ones are looked for. */
  let sweepAt = 32;
  let task: object | null = null;
  const thisTask = (): object => {
    if (task) return task;
    task = {};
    setTimeout(() => {
      task = null;
    }, 0);
    return task;
  };
  /** The views in use, dropping the references to the rest. */
  const live = (): Reads[] => {
    const views: Reads[] = [];
    for (const ref of refs) {
      const reads = ref.deref();
      if (reads) views.push(reads);
      else refs.delete(ref);
    }
    return views;
  };
  return {
    add(clock: TrialClock): Reads {
      if (refs.size >= sweepAt) sweepAt = Math.max(32, 2 * live().length);
      const at = clock.elapsed;
      const reads: Reads = { clock, at, task: null, now: new Set(), before: new Set() };
      refs.add(new WeakRef(reads));
      return reads;
    },
    /** Notes that `reads` reads `subject`, which a run is played again for where it `replays`. A new time begins a
     *  generation, and so does a replay in a later task than the last: subjects read together stay together, and one
     *  read after another at one time leave. */
    note(reads: Reads, subject: unknown, replays = false): void {
      const at = reads.clock.elapsed;
      if (reads.at !== at || (replays && reads.task !== thisTask()))
        Object.assign(reads, { at, task: thisTask(), now: new Set(), before: reads.now });
      reads.now.add(subject);
    },
    /** Every subject a view still in use reads. */
    subjects(): Set<unknown> {
      const all = new Set<unknown>();
      for (const { now, before } of live())
        for (const subject of [...now, ...before]) all.add(subject);
      return all;
    },
    /** The earliest and the latest time a view still in use stands at; `[Infinity, -Infinity]` for none. */
    span(): [from: number, to: number] {
      const times = live().map(({ clock }) => clock.elapsed);
      return [Math.min(...times), Math.max(...times)];
    },
    /** How many references to views it holds, dead ones not yet swept included. */
    get held(): number {
      return refs.size;
    },
  };
}
