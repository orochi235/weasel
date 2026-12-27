import type { LabContextValue } from '@weasel-js/labkit';

/**
 * An in-place swap a history entry records: the trial it changed, as `slot`, a token that follows the trial through
 * every swap since (each mints a new trial id), and the story it showed before and after.
 */
export interface InPlaceSwap {
  slot: object;
  from: string;
  to: string;
}

/**
 * Per history step, the in-place swap writing it made. Not kept across a reload, after which Back reads the stamps.
 * Module-wide, as window.history is, which outlives any workshop mounted over it.
 */
const swapsAt = new Map<number, InPlaceSwap>();
/** Per trial id, its slot: the trial's token across swaps, kept while a recorded swap holds it. */
const slots = new Map<string, object>();

/** Records `swap` as the one that writing step `step` made. */
export function recordSwap(step: number, swap: InPlaceSwap): void {
  swapsAt.set(step, swap);
}

/** Drops the swaps recorded at step `step` and after. */
export function dropSwapsFrom(step: number): void {
  for (const at of [...swapsAt.keys()]) if (at >= step) swapsAt.delete(at);
}

/** Drops each slot no recorded swap holds, since nothing will look it up again. */
export function dropUnheldSlots(): void {
  const held = new Set([...swapsAt.values()].map((swap) => swap.slot));
  for (const [trialId, slot] of [...slots]) if (!held.has(slot)) slots.delete(trialId);
}

/** Trial `trialId`'s slot, if a swap has ever named it. */
export const slotOf = (trialId: string): object | undefined => slots.get(trialId);

/** Trial `trialId`'s slot, given one for a swap about to be recorded. */
export function holdSlot(trialId: string): object {
  const slot = slots.get(trialId) ?? {};
  slots.set(trialId, slot);
  return slot;
}

/** What a swap is made through: the lab, or a chrome context over it. */
export type TrialSwapper = Pick<LabContextValue, 'trials' | 'swapTrial'>;

/**
 * Swaps trial `trialId` to `to` through `lab`, its slot moving to the trial's new id, which it returns (null when
 * nothing swapped). Every swap of a trial's story goes through here, so a recorded swap finds its trial after later ones.
 */
export function swapFollowing(lab: Pick<TrialSwapper, 'swapTrial'>, trialId: string, to: string, options?: Parameters<TrialSwapper['swapTrial']>[2]): string | null {
  const slot = slots.get(trialId);
  const next = lab.swapTrial(trialId, to, options);
  if (next === null) return null;
  if (slot) {
    slots.delete(trialId);
    slots.set(next, slot);
  }
  return next;
}

/**
 * The recorded swaps a history move from step `from` to step `to` crosses, in the order to replay them, with whether
 * each is undone; null when it crosses none, as after a reload, which leaves the stamps to say what to do.
 */
export function swapsCrossed(from: { step: number }, to: { step: number }): { swap: InPlaceSwap; undo: boolean }[] | null {
  const out: { swap: InPlaceSwap; undo: boolean }[] = [];
  const undo = to.step < from.step;
  const [first, last] = undo ? [from.step, to.step + 1] : [from.step + 1, to.step];
  for (let step = first; undo ? step >= last : step <= last; step += undo ? -1 : 1) {
    const swap = swapsAt.get(step);
    if (swap) out.push({ swap, undo });
  }
  return out.length > 0 ? out : null;
}
