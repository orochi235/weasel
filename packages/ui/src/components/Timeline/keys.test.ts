import { describe, expect, it, vi } from 'vitest';
import type { SampledTrack, TimelineTrack, Track } from '@weasel-js/animator';
import { deleteKey, insertKey, moveKey, refill, setKeyEasing, setKeyValue } from './keys';

const track = (ts: number[]): Track => ({
  kind: 'sampled',
  label: 'x',
  keys: ts.map((t) => ({ t, value: t })),
  onTick: () => {},
}) as Track;

const times = (tracks: Track[], i = 0): number[] =>
  (tracks[i] as SampledTrack<number>).keys.map((k) => k.t);

describe('moveKey', () => {
  it('moves a key in time', () => {
    const r = moveKey([track([0, 100, 200])], { trackPath: [0], keyIndex: 1 }, 150);
    expect(times(r.tracks)).toEqual([0, 150, 200]);
  });

  it('re-sorts when a key is dragged past its neighbour', () => {
    const r = moveKey([track([0, 100, 200])], { trackPath: [0], keyIndex: 1 }, 250);
    expect(times(r.tracks)).toEqual([0, 200, 250]);
  });

  it('reports the moved key’s new index after a re-sort', () => {
    const r = moveKey([track([0, 100, 200])], { trackPath: [0], keyIndex: 1 }, 250);
    expect(r.selection).toEqual({ trackPath: [0], keyIndex: 2 });
  });

  it('clamps a negative time to zero', () => {
    const r = moveKey([track([0, 100])], { trackPath: [0], keyIndex: 1 }, -50);
    expect(times(r.tracks)).toEqual([0, 0]);
  });

  it('does not mutate the input tracks', () => {
    const input = [track([0, 100, 200])];
    const before = times(input);
    moveKey(input, { trackPath: [0], keyIndex: 1 }, 150);
    expect(times(input)).toEqual(before);
  });

  it('preserves the track’s callbacks by reference', () => {
    const input = [track([0, 100])];
    const r = moveKey(input, { trackPath: [0], keyIndex: 1 }, 150);
    expect((r.tracks[0] as SampledTrack<number>).onTick)
      .toBe((input[0] as SampledTrack<number>).onTick);
  });

  it('moves an event track’s crossing', () => {
    const ev = { kind: 'event', label: 'step', events: [{ t: 10, fire: () => {} }] } as unknown as Track;
    const r = moveKey([ev], { trackPath: [0], keyIndex: 0 }, 40);
    expect((r.tracks[0] as { events: { t: number }[] }).events[0].t).toBe(40);
  });

  it('keeps a key moved onto its own time where it was among keys sharing that time', () => {
    const tie = { kind: 'sampled', label: 'x', keys: [{ t: 100, value: 1 }, { t: 100, value: 2 }] } as Track;
    const r = moveKey([tie], { trackPath: [0], keyIndex: 0 }, 100);
    expect((r.tracks[0] as SampledTrack<number>).keys.map((k) => k.value)).toEqual([1, 2]);
    expect(r.selection).toEqual({ trackPath: [0], keyIndex: 0 });
  });

  it('keeps an event moved onto its own time where it was among events sharing that time', () => {
    const fire = [() => {}, () => {}];
    const ev = { kind: 'event', events: [{ t: 10, fire: fire[0] }, { t: 10, fire: fire[1] }] } as unknown as Track;
    const r = moveKey([ev], { trackPath: [0], keyIndex: 0 }, 10);
    expect((r.tracks[0] as { events: { fire: unknown }[] }).events.map((e) => e.fire)).toEqual(fire);
  });

  it('leaves a nested timeline row alone', () => {
    const n = { kind: 'timeline', at: 0, timeline: { tracks: [] } } as unknown as Track;
    const r = moveKey([n], { trackPath: [0], keyIndex: 0 }, 40);
    expect(r.tracks[0]).toBe(n);
  });
});

describe('insertKey', () => {
  it('inserts in sorted position', () => {
    const r = insertKey([track([0, 200])], [0], 100);
    expect(times(r.tracks)).toEqual([0, 100, 200]);
  });

  it('selects the inserted key', () => {
    const r = insertKey([track([0, 200])], [0], 100);
    expect(r.selection).toEqual({ trackPath: [0], keyIndex: 1 });
  });

  it('seeds the new key with the track’s value at that time', () => {
    const r = insertKey([track([0, 200])], [0], 100);
    expect((r.tracks[0] as SampledTrack<number>).keys[1].value).toBeCloseTo(100, 6);
  });

  it('gives a key inserted before the first or after the last no easing', () => {
    const eased = { kind: 'sampled', onTick: () => {}, keys: [{ t: 100, value: 0, easing: 'easeInQuad' }, { t: 200, value: 1, easing: 'easeInQuad' }] } as unknown as Track;
    expect((insertKey([eased], [0], 50).tracks[0] as SampledTrack<number>).keys[0]).toEqual({ t: 50, value: 0 });
    expect((insertKey([eased], [0], 300).tracks[0] as SampledTrack<number>).keys[2]).toEqual({ t: 300, value: 1 });
  });

  it('inserts into an empty track', () => {
    const r = insertKey([track([])], [0], 50);
    expect(times(r.tracks)).toEqual([50]);
  });

  it('seeds an empty track with a target from what the target shows', () => {
    const tr = { kind: 'sampled', keys: [], target: { read: () => '#ff0000' } } as unknown as Track;
    expect((insertKey([tr], [0], 50).tracks[0] as SampledTrack<string>).keys).toEqual([{ t: 50, value: '#ff0000' }]);
  });

  it('inserts nothing on an empty track it cannot seed, and warns', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const tr = { kind: 'sampled', label: 'fill', keys: [], interpolate: (a: string) => a } as unknown as Track;
    const r = insertKey([tr], [0], 50);
    expect(r.selection).toBeNull();
    expect((r.tracks[0] as SampledTrack<string>).keys).toEqual([]);
    expect(warn.mock.calls[0][0]).toContain('seedKey');
    warn.mockRestore();
  });

  it('seeds an empty track through the seed it is given', () => {
    const tr = { kind: 'sampled', keys: [], interpolate: (a: string) => a } as unknown as Track;
    const r = insertKey([tr], [0], 50, () => 'red');
    expect((r.tracks[0] as SampledTrack<string>).keys).toEqual([{ t: 50, value: 'red' }]);
  });
});

describe('deleteKey', () => {
  it('removes the key', () => {
    const r = deleteKey([track([0, 100, 200])], { trackPath: [0], keyIndex: 1 });
    expect(times(r.tracks)).toEqual([0, 200]);
  });

  it('selects the previous key', () => {
    const r = deleteKey([track([0, 100, 200])], { trackPath: [0], keyIndex: 1 });
    expect(r.selection).toEqual({ trackPath: [0], keyIndex: 0 });
  });

  it('selects the new first key when the first key goes', () => {
    const r = deleteKey([track([0, 100, 200])], { trackPath: [0], keyIndex: 0 });
    expect(r.selection).toEqual({ trackPath: [0], keyIndex: 0 });
    expect(times(r.tracks)).toEqual([100, 200]);
  });

  it('clears the selection when the last key goes', () => {
    const r = deleteKey([track([0])], { trackPath: [0], keyIndex: 0 });
    expect(r.selection).toBeNull();
  });
});

describe('setKeyEasing', () => {
  it('writes a named easing', () => {
    const r = setKeyEasing([track([0, 100])], { trackPath: [0], keyIndex: 1 }, 'easeOutBack');
    expect((r[0] as SampledTrack<number>).keys[1].easing).toBe('easeOutBack');
  });

  it('writes bezier control points', () => {
    const spec = { bezier: [0.4, 0, 0.2, 1] } as const;
    const r = setKeyEasing([track([0, 100])], { trackPath: [0], keyIndex: 1 }, spec);
    expect((r[0] as SampledTrack<number>).keys[1].easing).toEqual(spec);
  });

  it('clears easing when given undefined', () => {
    let r = setKeyEasing([track([0, 100])], { trackPath: [0], keyIndex: 1 }, 'easeOutBack');
    r = setKeyEasing(r, { trackPath: [0], keyIndex: 1 }, undefined);
    expect((r[0] as SampledTrack<number>).keys[1].easing).toBeUndefined();
  });
});

describe('setKeyValue', () => {
  it('writes the value without moving the key', () => {
    const r = setKeyValue([track([0, 100])], { trackPath: [0], keyIndex: 1 }, 42);
    expect((r[0] as SampledTrack<number>).keys[1]).toMatchObject({ t: 100, value: 42 });
  });
});

describe('nested tracks', () => {
  /** One nested timeline at `at`, holding a single sampled track. */
  const nest = (ts: number[], at = 100): Track => ({
    kind: 'timeline',
    label: 'blink',
    at,
    timeline: { tracks: [track(ts)] },
  }) as Track;

  const nestedKeys = (tracks: Track[]): SampledTrack<number> =>
    (tracks[0] as TimelineTrack).timeline.tracks[0] as SampledTrack<number>;

  it('moves a key inside a nested timeline', () => {
    const r = moveKey([nest([0, 100, 200])], { trackPath: [0, 0], keyIndex: 1 }, 150);
    expect(nestedKeys(r.tracks).keys.map((k) => k.t)).toEqual([0, 150, 200]);
    expect(r.selection).toEqual({ trackPath: [0, 0], keyIndex: 1 });
  });

  it('leaves the input tree untouched', () => {
    const input = [nest([0, 100, 200])];
    const before = nestedKeys(input).keys;
    moveKey(input, { trackPath: [0, 0], keyIndex: 1 }, 150);
    expect(nestedKeys(input).keys).toBe(before);
    expect(before.map((k) => k.t)).toEqual([0, 100, 200]);
  });

  it('keeps the nested track’s onTick across an edit', () => {
    const input = [nest([0, 100])];
    const tick = nestedKeys(input).onTick;
    const r = moveKey(input, { trackPath: [0, 0], keyIndex: 1 }, 150);
    expect(nestedKeys(r.tracks).onTick).toBe(tick);
  });

  it('keeps the enclosing timeline track’s `at`', () => {
    const r = moveKey([nest([0, 100], 300)], { trackPath: [0, 0], keyIndex: 1 }, 150);
    expect((r.tracks[0] as TimelineTrack).at).toBe(300);
  });

  it('inserts, deletes and re-eases a nested key', () => {
    const inserted = insertKey([nest([0, 200])], [0, 0], 100);
    expect(nestedKeys(inserted.tracks).keys.map((k) => k.t)).toEqual([0, 100, 200]);

    const deleted = deleteKey(inserted.tracks, { trackPath: [0, 0], keyIndex: 1 });
    expect(nestedKeys(deleted.tracks).keys.map((k) => k.t)).toEqual([0, 200]);

    const eased = setKeyEasing(deleted.tracks, { trackPath: [0, 0], keyIndex: 1 }, 'easeOutBack');
    expect(nestedKeys(eased).keys[1].easing).toBe('easeOutBack');

    const valued = setKeyValue(eased, { trackPath: [0, 0], keyIndex: 1 }, 42);
    expect(nestedKeys(valued).keys[1].value).toBe(42);
  });

  it('returns the tree unchanged for a path that leaves it', () => {
    const input = [nest([0, 100])];
    const r = moveKey(input, { trackPath: [0, 7], keyIndex: 0 }, 50);
    expect(nestedKeys(r.tracks).keys.map((k) => k.t)).toEqual([0, 100]);
  });
});

describe('refill', () => {
  it('replaces a list too long to spread into one call, in place', () => {
    const list = [1, 2, 3];
    const next = Array.from({ length: 500_000 }, (_, i) => i);
    refill(list, next);
    expect(list.length).toBe(500_000);
    expect(list[499_999]).toBe(499_999);
  });

  it('shortens a list to a shorter one', () => {
    const list = [1, 2, 3];
    refill(list, [9]);
    expect(list).toEqual([9]);
  });
});
