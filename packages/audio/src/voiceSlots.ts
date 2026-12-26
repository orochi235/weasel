import type { LiveVoice, Slots } from './liveVoice';
import { makeRoom, stealRank } from './voicePool';

/**
 * A voice holds its bus for an interval: from `when` to `until`. A steal is decided by who sounds at the incoming
 * voice's start, by the rule the voice processor's guard uses (`makeRoom`), and stays revocable until then: every
 * steal still to come is decided again, in start order, whenever a voice is seated or freed, or a voice's end or
 * steal rank moves.
 */

/** Seconds far enough past any context's clock to stand for no stop: a source node takes no `stop(Infinity)`, so a
 *  cut withdrawn from a voice with no end of its own is moved here, unless its source can withdraw a stop itself. */
const NEVER_S = Number.MAX_SAFE_INTEGER;

/** What `voice`'s bus's steal policy ranks it by, the lowest stolen first. */
const rankOf = (voice: LiveVoice): number =>
  stealRank(voice.slots.steal, voice.when, voice.baseGain * voice.spatialGain, voice.fading || voice.releasing);

/** When `voice` will have ended, engine ms: the least of its own end, its fade's, and its cut. */
const endOf = (voice: LiveVoice): number => Math.min(voice.ends, voice.fadeEnd, voice.cut?.at ?? Infinity);

/** Whether `voice` sounds at `at`, engine ms. */
const soundsAt = (voice: LiveVoice, at: number): boolean =>
  voice.when <= at && endOf(voice) > at && voice.source?.ended !== true;

/** Which of two voices began first. */
const first = (a: LiveVoice, b: LiveVoice): boolean => a.when < b.when || (a.when === b.when && a.id < b.id);

const sameCut = (a: LiveVoice['cut'], b: LiveVoice['cut']): boolean => a?.at === b?.at && a?.by === b?.by;

/** Tell the bus's voice processor when a node voice holds its slot, if it has one to tell. */
function rehold(voice: LiveVoice): void {
  if (voice.slot !== null && !voice.remote) voice.slots.watch?.hold(voice);
}

/** Write `voice`'s deadlines where they take effect: its source's stop or cut, `until`, and the processor's hold.
 *  Nothing else writes any of them, so a fade, a release and a steal each move only their own. */
export function settle(voice: LiveVoice): void {
  const { source, written } = voice;
  if (source?.cut) {
    // A worklet voice ends at its own end, and the processor keeps a stop and a cut apart.
    if (voice.fadeEnd !== written.stop && Number.isFinite(voice.fadeEnd)) {
      written.stop = voice.fadeEnd;
      source.stop(voice.fadeEnd / 1000);
    }
    if (!sameCut(voice.cut, written.cut)) {
      written.cut = voice.cut;
      const { cut } = voice;
      source.cut(cut ? cut.at / 1000 : null, cut?.by.remote ? cut.by.id : undefined);
    }
  } else if (source) {
    const stop = Math.min(voice.fadeEnd, voice.cut?.at ?? Infinity, voice.endsItself ? Infinity : voice.ends);
    if (stop !== written.stop) {
      try {
        if (Number.isFinite(stop)) source.stop(stop / 1000);
        else if (source.unstop) source.unstop();
        else source.stop(NEVER_S);
        written.stop = stop;
      } catch { /* already ended */ }
    }
  }
  const until = endOf(voice);
  if (until !== voice.until) {
    voice.until = until;
    rehold(voice);
  }
}

/**
 * Decide every steal on `slots`'s bus still to come: each seated voice yet to start, and `newcomer`, in start order,
 * cuts what it must of the voices sounding at its start. Voices already seated that start at the newcomer's instant
 * are decided with it, in start order, since the order they were seated in is the order they were dispatched in, not
 * the order they start: the later makes the room, and the earlier can be cut, the newcomer too. A cut already past
 * stands. Returns the voices cut at once, for the caller to tear down.
 */
function plan(slots: Slots, now: number, newcomer: LiveVoice | null): LiveVoice[] {
  const seated = [...slots.byToken.values()];
  const was = seated.map((v) => v.cut);
  for (const v of seated) if (v.cut && v.cut.at > now) v.cut = null;
  const decided = (v: LiveVoice): boolean => v === newcomer || v.when > now || (newcomer !== null && v.when === newcomer.when);
  const placed = seated.filter((v) => !decided(v));
  const thieves = seated.filter(decided).sort((a, b) => (first(a, b) ? -1 : 1));
  for (const thief of thieves) {
    const at = Math.max(thief.when, now);
    // One with no length never sounds, so it takes no one's place.
    if (endOf(thief) > at) {
      makeRoom(
        placed,
        slots.limit,
        0,
        (v) => soundsAt(v, at),
        rankOf,
        first,
        (v) => { v.cut = { at, by: thief }; },
      );
    }
    placed.push(thief);
  }
  const doomed: LiveVoice[] = [];
  seated.forEach((v, i) => {
    if (sameCut(v.cut, was[i])) return;
    if (v.cut && v.cut.at <= now) doomed.push(v);
    else settle(v);
  });
  return doomed;
}

/** Decide the bus's steals again; `newcomer` is a voice just seated, which tears down what it cuts at once. */
function replan(slots: Slots, newcomer: LiveVoice | null = null, teardown?: (voice: LiveVoice) => void): void {
  if (slots.planning) {
    slots.dirty = true;
    return;
  }
  slots.planning = true;
  try {
    let doomed = plan(slots, slots.clock(), newcomer);
    for (;;) {
      // Freeing each replans, which the flag defers to the next pass here.
      for (const v of doomed) teardown?.(v);
      if (!slots.dirty) break;
      slots.dirty = false;
      doomed = plan(slots, slots.clock(), null);
    }
  } finally {
    slots.planning = false;
    slots.dirty = false;
  }
}

/**
 * Run `change`, which may move `voice`'s own end, its fade, or what its steal rank reads (its gain, its distance gain,
 * whether it fades or releases), then write its deadlines. True when a seated voice's end or rank moved, so the bus's
 * steals still to come must be decided again.
 */
export function changed(voice: LiveVoice, change: () => void): boolean {
  const end = endOf(voice);
  const rank = rankOf(voice);
  change();
  settle(voice);
  return voice.slot !== null && (endOf(voice) !== end || rankOf(voice) !== rank);
}

/** {@link changed}, then the bus's steals decided again if it says so. */
export function changing(voice: LiveVoice, change: () => void): void {
  if (changed(voice, change)) replan(voice.slots);
}

/** Decide `slots`'s steals again, once, after several {@link changed} voices on it. */
export function replanBus(slots: Slots): void {
  replan(slots);
}

// The pool numbers seats only; the steal rank is read from the voice itself, so the record's gain is never kept up.
const recordOf = (voice: LiveVoice) => ({ startedAt: voice.when, gain: 0 });

function seat(voice: LiveVoice): void {
  const { slot, token } = voice.slots.pool.admit(recordOf(voice));
  voice.slot = slot;
  voice.token = token;
  voice.slots.byToken.set(token, voice);
  rehold(voice);
}

/** Seat a voice about to start, cutting what it must of the voices sounding at its start: at once, by tearing them
 *  down, when that is now. */
export function claimSlot(voice: LiveVoice, teardown: (voice: LiveVoice) => void): void {
  seat(voice);
  replan(voice.slots, voice, teardown);
}

/** Seat a worklet voice that is already sounding. Its processor made room for it when it started, so it cuts no
 *  one: until the `ended` of whatever it cut arrives, more can sound than the limit. */
export function admitSlot(voice: LiveVoice): void {
  seat(voice);
  replan(voice.slots);
}

/** The processor did not carry out `voice`'s cut by `by` at `at` (context seconds), its thief having started
 *  already: it plays on. An answer about a cut since replaced changes nothing: the processor holds the newer one. */
export function readmitSlot(voice: LiveVoice, answer: { by: number; at: number }): void {
  const sent = voice.written.cut;
  if (!voice.source || voice.source.ended || !sent || sent.by.id !== answer.by || sent.at / 1000 !== answer.at) return;
  if (sameCut(voice.cut, sent)) voice.cut = null;
  // The processor never applied it, so there is nothing to withdraw.
  voice.written.cut = null;
  settle(voice);
}

export function freeSlot(voice: LiveVoice): void {
  if (voice.slot === null) return;
  const { slots } = voice;
  slots.byToken.delete(voice.token);
  slots.pool.release(voice.slot, voice.token);
  if (!voice.remote) slots.watch?.free(voice);
  voice.slot = null;
  // What it was to cut plays on, and what it would have been cut for may now fit.
  replan(slots);
}

/** How many voices on the bus sound now. */
export function soundingNow(slots: Slots): number {
  const now = slots.clock();
  let count = 0;
  for (const v of slots.byToken.values()) if (soundsAt(v, now)) count += 1;
  return count;
}

/** Stop the node voice the policy picks, if more sound than the bus's limit: the processor started one past it,
 *  having no voice of its own to cut. One for each such start, as it reports each. */
export function stealNode(slots: Slots, teardown: (voice: LiveVoice) => void): void {
  const now = slots.clock();
  let count = 0;
  let victim: LiveVoice | undefined;
  let low = 0;
  for (const v of slots.byToken.values()) {
    if (!v.source || !soundsAt(v, now)) continue;
    count += 1;
    if (v.remote) continue;
    const r = rankOf(v);
    if (victim === undefined || r < low || (r === low && first(v, victim))) {
      victim = v;
      low = r;
    }
  }
  if (count > slots.limit && victim) teardown(victim);
}
