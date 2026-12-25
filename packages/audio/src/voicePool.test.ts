import { describe, expect, it } from 'vitest';
import { createVoicePool, stealRank } from './voicePool';

describe('createVoicePool', () => {
  it('rejects a limit below one', () => {
    expect(() => createVoicePool({ limit: 0 })).toThrow(RangeError);
    expect(() => createVoicePool({ limit: -1 })).toThrow(RangeError);
  });

  it('rejects a limit that is not a whole number', () => {
    expect(() => createVoicePool({ limit: 1.5 })).toThrow(RangeError);
    expect(() => createVoicePool({ limit: Infinity })).toThrow(RangeError);
  });

  it('allocates distinct slots while under the limit', () => {
    const pool = createVoicePool({ limit: 3 });
    const a = pool.acquire({ startedAt: 0, gain: 1 });
    const b = pool.acquire({ startedAt: 1, gain: 1 });
    expect(a.slot).not.toBe(b.slot);
    expect(a.stolen).toBe(null);
    expect(b.stolen).toBe(null);
  });

  it('gives every acquisition its own token', () => {
    const pool = createVoicePool({ limit: 2 });
    const a = pool.acquire({ startedAt: 0, gain: 1 });
    const b = pool.acquire({ startedAt: 1, gain: 1 });
    expect(a.token).not.toBe(b.token);
  });

  it('reuses a released slot instead of growing', () => {
    const pool = createVoicePool({ limit: 2 });
    const a = pool.acquire({ startedAt: 0, gain: 1 });
    pool.release(a.slot, a.token);
    const b = pool.acquire({ startedAt: 1, gain: 1 });
    expect(b.slot).toBe(a.slot);
    expect(b.stolen).toBe(null);
  });

  it('mints a fresh token when a slot is reissued', () => {
    const pool = createVoicePool({ limit: 2 });
    const a = pool.acquire({ startedAt: 0, gain: 1 });
    pool.release(a.slot, a.token);
    const b = pool.acquire({ startedAt: 1, gain: 1 });
    expect(b.token).not.toBe(a.token);
  });

  it('steals the oldest voice when full, reporting its token', () => {
    const pool = createVoicePool({ limit: 2, steal: 'oldest' });
    const a = pool.acquire({ startedAt: 10, gain: 1 });
    pool.acquire({ startedAt: 20, gain: 1 });
    const c = pool.acquire({ startedAt: 30, gain: 1 });
    expect(c.stolen).toBe(a.token);
    expect(c.slot).toBe(a.slot);
  });

  it('steals the quietest voice under the quietest policy', () => {
    const pool = createVoicePool({ limit: 2, steal: 'quietest' });
    pool.acquire({ startedAt: 10, gain: 0.9 });
    const b = pool.acquire({ startedAt: 20, gain: 0.1 });
    const c = pool.acquire({ startedAt: 30, gain: 1 });
    expect(c.stolen).toBe(b.token);
    expect(c.slot).toBe(b.slot);
  });

  it('ranks a negative gain by its magnitude under the quietest policy', () => {
    expect(stealRank('quietest', 0, -1, false)).toBe(1);
    expect(stealRank('quietest', 0, -1, true)).toBe(0);
    expect(stealRank('oldest', 7, -1, true)).toBe(7);
  });

  it('rotates through tied voices rather than stealing one slot repeatedly', () => {
    const pool = createVoicePool({ limit: 2, steal: 'oldest' });
    const a = pool.acquire({ startedAt: 10, gain: 1 });
    const b = pool.acquire({ startedAt: 10, gain: 1 });
    const c = pool.acquire({ startedAt: 10, gain: 1 });
    const d = pool.acquire({ startedAt: 10, gain: 1 });
    expect(c.stolen).toBe(a.token);
    expect(d.stolen).toBe(b.token);
    expect(d.slot).toBe(b.slot);
  });

  it('steals a voice whose score is NaN rather than finding no victim', () => {
    const pool = createVoicePool({ limit: 1, steal: 'quietest' });
    const a = pool.acquire({ startedAt: 0, gain: Number.NaN });
    const b = pool.acquire({ startedAt: 1, gain: 1 });
    expect(b.stolen).toBe(a.token);
    expect(pool.active()).toBe(1);
  });

  it('reports how many voices are live', () => {
    const pool = createVoicePool({ limit: 4 });
    pool.acquire({ startedAt: 0, gain: 1 });
    pool.acquire({ startedAt: 1, gain: 1 });
    expect(pool.active()).toBe(2);
  });

  it('drops the count when a voice is released', () => {
    const pool = createVoicePool({ limit: 4 });
    const a = pool.acquire({ startedAt: 0, gain: 1 });
    pool.release(a.slot, a.token);
    expect(pool.active()).toBe(0);
  });

  it('ignores a release for a slot that is not live', () => {
    const pool = createVoicePool({ limit: 2 });
    expect(() => pool.release(99, 1)).not.toThrow();
    expect(pool.active()).toBe(0);
  });

  it('ignores a release from an acquisition whose slot was stolen', () => {
    const pool = createVoicePool({ limit: 1 });
    const a = pool.acquire({ startedAt: 0, gain: 1 });
    const b = pool.acquire({ startedAt: 1, gain: 1 });
    expect(b.slot).toBe(a.slot);
    pool.release(a.slot, a.token);
    expect(pool.active()).toBe(1);
    pool.release(b.slot, b.token);
    expect(pool.active()).toBe(0);
  });

  it('tracks a gain change so stealing sees the current value', () => {
    const pool = createVoicePool({ limit: 2, steal: 'quietest' });
    const a = pool.acquire({ startedAt: 10, gain: 1 });
    pool.acquire({ startedAt: 20, gain: 0.5 });
    pool.setGain(a.slot, a.token, 0.01);
    const c = pool.acquire({ startedAt: 30, gain: 1 });
    expect(c.stolen).toBe(a.token);
  });

  it('ignores a gain change from an acquisition whose slot was stolen', () => {
    const pool = createVoicePool({ limit: 2, steal: 'quietest' });
    const a = pool.acquire({ startedAt: 0, gain: 0.4 });
    const b = pool.acquire({ startedAt: 1, gain: 0.5 });
    const c = pool.acquire({ startedAt: 2, gain: 0.9 });   // steals a's slot
    pool.setGain(a.slot, a.token, 0.01);
    const d = pool.acquire({ startedAt: 3, gain: 1 });
    expect(c.slot).toBe(a.slot);
    expect(d.stolen).toBe(b.token);
  });

  it('admits past the limit, stealing nothing', () => {
    const pool = createVoicePool({ limit: 1 });
    pool.acquire({ startedAt: 0, gain: 1 });
    expect(pool.admit({ startedAt: 1, gain: 1 }).stolen).toBeNull();
    expect(pool.active()).toBe(2);
    expect(pool.tryAcquire({ startedAt: 2, gain: 1 })).toBeNull();
  });

  it('evicts the voice its policy picks among the eligible ones', () => {
    const pool = createVoicePool({ limit: 3, steal: 'quietest' });
    const [a, b] = [0.1, 0.4, 0.9].map((gain) => pool.acquire({ startedAt: 0, gain }));
    expect(pool.evict((token) => token !== a.token)).toBe(b.token);
    expect(pool.active()).toBe(2);
    expect(pool.evict(() => false)).toBeNull();
  });
});
