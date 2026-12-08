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
  release(slot: number, token: number): void;
  setGain(slot: number, token: number, gain: number): void;
  active(): number;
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

  const victim = (): number => {
    let worst = -1;
    let worstScore = Infinity;
    for (const [slot, rec] of live) {
      const score = steal === 'quietest' ? rec.gain : rec.startedAt;
      if (worst < 0 || score < worstScore) { worstScore = score; worst = slot; }
    }
    return worst;
  };

  const takeFree = (record: VoiceRecord): VoiceAcquisition | null => {
    if (live.size >= limit) return null;
    const token = nextToken++;
    const slot = free.length > 0 ? free.pop()! : nextSlot++;
    live.set(slot, { ...record, token });
    return { slot, token, stolen: null };
  };

  return {
    tryAcquire: takeFree,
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
