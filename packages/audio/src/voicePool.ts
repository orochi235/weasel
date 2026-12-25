/** Which voice a full pool evicts: the earliest started, or the lowest gain. */
export type StealPolicy = 'oldest' | 'quietest';

/** Options for `createVoicePool`. */
export interface VoicePoolOptions {
  /** Maximum concurrent voices, at least 1. Beyond this, `acquire` steals. */
  limit: number;
  /** Default 'oldest'. */
  steal?: StealPolicy;
}

/** What the pool knows about a voice, for choosing one to steal. */
export interface VoiceRecord {
  /** Engine time the voice started, in ms. */
  startedAt: number;
  /** Current gain, consulted by the 'quietest' steal policy. */
  gain: number;
}

/** The result of `VoicePool.acquire`. */
export interface VoiceAcquisition {
  slot: number;
  /** Identifies this voice, not its slot: a stolen slot is reissued at once,
   *  so `release` and `setGain` take the token and ignore a stale one. */
  token: number;
  /** Token of the voice evicted to make room, or null. The caller is
   *  responsible for actually stopping that voice's nodes. */
  stolen: number | null;
}

/** Slot accounting for concurrent voices. See `createVoicePool`. */
export interface VoicePool {
  acquire(record: VoiceRecord): VoiceAcquisition;
  tryAcquire(record: VoiceRecord): VoiceAcquisition | null;
  /** Take a slot past the limit if need be, stealing nothing: for a voice that
   *  is already sounding, whatever the pool would have said. */
  admit(record: VoiceRecord): VoiceAcquisition;
  /** Take a slot back from the voice the policy picks among those `eligible`
   *  accepts. Returns its token, or null when there is none. */
  evict(eligible: (token: number) => boolean): number | null;
  release(slot: number, token: number): void;
  setGain(slot: number, token: number, gain: number): void;
  active(): number;
}

/** What `steal` ranks a voice by, the lowest stolen first: when it started, or the magnitude of its level, a
 *  negative gain being a polarity inversion as loud as its positive; one on its way out (`leaving`) ranks 0. The
 *  pool and the voice processor's guard both rank by this. */
export function stealRank(steal: StealPolicy, startedAt: number, level: number, leaving: boolean): number {
  if (steal === 'oldest') return startedAt;
  return leaving ? 0 : Math.abs(level);
}

/**
 * Cut voices sounding at one instant until one more fits under `limit`: the rule the engine's slots and the voice
 * processor's guard both decide a steal by. `fixed` voices sound then and cannot be cut. Of the `voices` that
 * `sounds` accepts, the lowest `rank` goes first, and of equal rank the one `first` puts ahead; `cut` must leave
 * `sounds` false for it. False when the fixed voices alone fill the limit, so no cut makes room.
 */
export function makeRoom<V>(
  voices: readonly V[],
  limit: number,
  fixed: number,
  sounds: (v: V) => boolean,
  rank: (v: V) => number,
  first: (a: V, b: V) => boolean,
  cut: (v: V) => void,
): boolean {
  let count = fixed;
  for (const v of voices) if (sounds(v)) count += 1;
  for (; count >= limit; count -= 1) {
    let victim: V | undefined;
    let low = 0;
    for (const v of voices) {
      if (!sounds(v)) continue;
      const r = rank(v);
      if (victim === undefined || r < low || (r === low && first(v, victim))) {
        victim = v;
        low = r;
      }
    }
    if (victim === undefined) return false;
    cut(victim);
  }
  return true;
}

/** Throws a `RangeError` on a steal policy other than `'oldest'` or `'quietest'`. */
export function checkSteal(steal: StealPolicy | undefined): void {
  if (steal !== undefined && steal !== 'oldest' && steal !== 'quietest') {
    throw new RangeError(`@weasel-js/audio: a steal policy is 'oldest' or 'quietest', not ${String(steal)}`);
  }
}

/** Throws a `RangeError` unless `limit` is a whole number, 1 or more. */
export function checkVoiceLimit(limit: number): void {
  if (!(Number.isInteger(limit) && limit >= 1)) {
    throw new RangeError(`@weasel-js/audio: voice pool limit must be a whole number, at least 1, got ${limit}`);
  }
}

/**
 * Slot bookkeeping for concurrent voices, with a steal policy for when the
 * limit is reached.
 *
 * This is pure accounting — it owns no audio nodes. The engine reuses its
 * `GainNode`/`StereoPannerNode` chains separately, and mints a fresh
 * `AudioBufferSourceNode` per play, because a source node is single-use by
 * specification and cannot be restarted once stopped.
 */
export function createVoicePool(opts: VoicePoolOptions): VoicePool {
  const { limit } = opts;
  checkVoiceLimit(limit);
  checkSteal(opts.steal);
  const steal = opts.steal ?? 'oldest';
  const live = new Map<number, VoiceRecord & { token: number }>();
  const free: number[] = [];
  let nextSlot = 0;
  let nextToken = 1;

  const victim = (eligible?: (token: number) => boolean): number => {
    let worst = -1;
    let worstScore = Infinity;
    for (const [slot, rec] of live) {
      if (eligible && !eligible(rec.token)) continue;
      const score = stealRank(steal, rec.startedAt, rec.gain, false);
      if (worst < 0 || score < worstScore) { worstScore = score; worst = slot; }
    }
    return worst;
  };

  const admit = (record: VoiceRecord): VoiceAcquisition => {
    const token = nextToken++;
    const slot = free.length > 0 ? free.pop()! : nextSlot++;
    live.set(slot, { ...record, token });
    return { slot, token, stolen: null };
  };
  const takeFree = (record: VoiceRecord): VoiceAcquisition | null => live.size >= limit ? null : admit(record);

  return {
    tryAcquire: takeFree,
    admit,
    evict(eligible) {
      const slot = victim(eligible);
      if (slot < 0) return null;
      const { token } = live.get(slot)!;
      live.delete(slot);
      free.push(slot);
      return token;
    },
    acquire(record) {
      const available = takeFree(record);
      if (available) return available;
      const token = nextToken++;
      const slot = victim();
      const stolen = live.get(slot)!.token;
      // Re-inserting moves the slot to the back of the iteration order, so
      // voices tied on score take turns being the victim.
      live.delete(slot);
      live.set(slot, { ...record, token });
      return { slot, token, stolen };
    },
    release(slot, token) {
      if (live.get(slot)?.token !== token) return;
      live.delete(slot);
      free.push(slot);
    },
    setGain(slot, token, gain) {
      const rec = live.get(slot);
      if (rec?.token === token) rec.gain = gain;
    },
    active: () => live.size,
  };
}
