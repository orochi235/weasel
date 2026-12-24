/**
 * Property tests of telling a held key from another across an owner's edits, on random track lists that share key
 * objects, callbacks, times, and values: a selection that stands is on the key a drag of it would write, and one whose
 * track is found by its own object stands only where that object still is.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import type { SampledTrack, Track } from '@weasel-js/animator';
import { runs, tally, timeoutFor } from '../../pbt.fixture';
import { isStillAt } from './heldKey';
import { keyPart } from './keyPart';
import { entriesOf } from './keys';

const RUNS = 1000;

type Lane = SampledTrack<unknown>;
const FNS = [() => {}, () => {}];
const key = fc.record({ t: fc.constantFrom(0, 100, 500), value: fc.constantFrom<unknown>(0, 1, '1') });
const lists = fc.array(key, { minLength: 3, maxLength: 3 }).chain((pool) => fc.array(
  fc.record({ keys: fc.array(fc.constantFrom(...pool), { minLength: 1, maxLength: 3 }), fn: fc.nat(1), name: fc.constantFrom(undefined, 'a') })
    .map(({ keys, fn, name }) => ({ kind: 'sampled', targetName: name, onTick: FNS[fn], keys: [...keys].sort((a, b) => a.t - b.t) }) as unknown as Track),
  { minLength: 1, maxLength: 3 },
));

const swap = <T>(list: readonly T[], i: number): T[] => {
  const out = [...list];
  const [a, b] = [i % out.length, (i + 1) % out.length];
  [out[a], out[b]] = [out[b]!, out[a]!];
  return out;
};
const onLane = (list: readonly Track[], i: number, edit: (keys: Lane['keys']) => Lane['keys']): Track[] =>
  list.map((t, n) => (n === i % list.length ? { ...(t as Lane), keys: edit((t as Lane).keys) } as Track : t));

/** An owner's edits, by name. */
const EDITS: Record<string, (list: Track[], i: number, k: number) => Track[]> = {
  copy: (list) => list.map((t) => ({ ...(t as Lane), keys: (t as Lane).keys.map((e) => ({ ...e })) }) as Track),
  swapLanes: swap,
  insertLane: (list, i) => [...list.slice(0, i % list.length), { kind: 'sampled', keys: [{ t: 0, value: 0 }] } as Track, ...list.slice(i % list.length)],
  dropLane: (list, i) => (list.length > 1 ? list.filter((_, n) => n !== i % list.length) : list),
  swapKeys: (list, i, k) => onLane(list, i, (keys) => swap(keys, k).sort((a, b) => a.t - b.t)),
  revalue: (list, i, k) => onLane(list, i, (keys) => keys.map((e, n) => (n === k % keys.length ? { ...e, value: 9 } : e))),
};

describe('a held key across its owner\'s edits', () => {
  it('is where a drag of it writes, and nowhere its track has left', async () => {
    const seen = tally();
    await fc.assert(fc.property(
      lists, fc.nat(), fc.nat(), fc.array(fc.tuple(fc.constantFrom(...Object.keys(EDITS)), fc.nat(5), fc.nat(5)), { minLength: 1, maxLength: 3 }),
      (tracks, i, k, edits) => {
        const track = tracks[i % tracks.length]!;
        const sel = { trackPath: [i % tracks.length], keyIndex: k % entriesOf(track)!.length };
        const list = edits.reduce((now, [name, a, b]) => EDITS[name]!(now, a, b), tracks);
        const stands = isStillAt({ tracks, sel }, list);
        seen.count(stands ? 'stood' : 'dropped');
        const places = list.flatMap((t, n) => (t === track ? [n] : []));
        if (places.length === 1) expect(stands).toBe(places[0] === sel.trackPath[0]);
        if (!stands) return;
        const part = keyPart(tracks, sel, ['t']);
        part.write(list, part.read(list)!);
        expect(part.placed()).toEqual(sel);
      },
    ), runs(RUNS));
    seen.atLeast('stood', 100);
    seen.atLeast('dropped', 100);
  }, timeoutFor(RUNS, 3));
});
