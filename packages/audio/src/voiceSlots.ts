import type { LiveVoice } from './liveVoice';
import { stealRank } from './voicePool';

/** The gain the 'quietest' policy ranks a voice by: one on its way out goes first. */
export const stealGain = (voice: LiveVoice): number =>
  stealRank('quietest', voice.when, voice.baseGain * voice.spatialGain, voice.fading || voice.releasing);

/** Tell the bus's voice processor when a node voice holds its slot, if it has one to tell. */
export function rehold(voice: LiveVoice): void {
  if (voice.slot !== null && !voice.remote) voice.slots.watch?.hold(voice);
}

/** Run `change`, and report the voice's slot again if that moved its end. */
export function holding(voice: LiveVoice, change: () => void): void {
  const before = voice.until;
  change();
  if (voice.until !== before) rehold(voice);
}

const recordOf = (voice: LiveVoice) => ({ startedAt: voice.when, gain: stealGain(voice) });

function seat(voice: LiveVoice, { slot, token }: { slot: number; token: number }): void {
  voice.slot = slot;
  voice.token = token;
  voice.slots.byToken.set(token, voice);
}

/** Give a stolen voice's place to `voice`: cut now, or at `voice`'s start when only that is still to come. */
function stealFrom(victim: LiveVoice, voice: LiveVoice, now: number, teardown: (voice: LiveVoice) => void): void {
  if (!victim.source || victim.when > now || voice.when <= now) {
    teardown(victim);
    return;
  }
  const at = voice.when / 1000;
  try {
    if (voice.remote && victim.source.cede) victim.source.cede(at, voice.id);
    else victim.source.stop(at);
  } catch {
    teardown(victim);
    return;
  }
  holding(victim, () => { victim.until = Math.min(victim.until, voice.when); });
}

/** Take a slot for a voice about to start, stealing one from a full bus. */
export function claimSlot(voice: LiveVoice, now: number, teardown: (voice: LiveVoice) => void): void {
  const { slots } = voice;
  const acquired = slots.pool.acquire(recordOf(voice));
  seat(voice, acquired);
  const victim = acquired.stolen === null ? undefined : slots.byToken.get(acquired.stolen);
  if (victim) stealFrom(victim, voice, now, teardown);
  rehold(voice);
}

/** Take a slot for a worklet voice that is already sounding. Its processor made
 *  room for it when it started, so nothing is stolen here: until the `ended` of
 *  whatever it cut arrives, the pool can be past its limit. */
export function admitSlot(voice: LiveVoice): void {
  seat(voice, voice.slots.pool.admit(recordOf(voice)));
}

/** Seat a worklet voice again, after a steal that came too late to be carried out. */
export function readmitSlot(voice: LiveVoice): void {
  if (!voice.source || voice.source.ended) return;
  voice.slots.byToken.delete(voice.token);
  voice.until = Infinity;
  admitSlot(voice);
}

export function freeSlot(voice: LiveVoice): void {
  if (voice.slot === null) return;
  voice.slots.byToken.delete(voice.token);
  // Safe on the steal path too: the pool has already reissued this slot
  // under a new token, and it ignores a release carrying the old one.
  voice.slots.pool.release(voice.slot, voice.token);
  if (!voice.remote) voice.slots.watch?.free(voice);
  voice.slot = null;
}

/** Stop the node voice the policy picks, if more are sounding than the bus's
 *  limit: the processor started one past it, having no voice of its own to cut. */
export function stealNode(slots: LiveVoice['slots'], now: number, teardown: (voice: LiveVoice) => void): void {
  const sounding = (v: LiveVoice): boolean =>
    v.source !== null && !v.source.ended && v.when <= now && v.until > now;
  let count = 0;
  for (const v of slots.byToken.values()) if (sounding(v)) count += 1;
  if (count <= slots.limit) return;
  const token = slots.pool.evict((t) => {
    const v = slots.byToken.get(t);
    return v !== undefined && !v.remote && sounding(v);
  });
  const victim = token === null ? undefined : slots.byToken.get(token);
  if (victim) teardown(victim);
}
