import { describe, expect, it } from 'vitest';
import { bindClip, toClip } from './clip';
import { sampleTrack } from './sampleTrack';
import type { SampledTrack } from './types';

// Right along x, then down along y: SVG's y runs down, so the second leg heads at 90°.
const corner = (offset?: number): SampledTrack<number[]> => ({
  kind: 'sampled',
  keys: [
    { t: 0, value: [0, 0, 0] },
    { t: 100, value: [10, 0, 0] },
    { t: 200, value: [10, 10, 0] },
  ],
  face: offset === undefined ? {} : { offset },
});

describe('a track that faces the way it travels', () => {
  it('writes the heading of its path as each value\'s third number', () => {
    expect(sampleTrack(corner(), 50)).toEqual([5, 0, 0]);
    expect(sampleTrack(corner(), 150)?.[2]).toBeCloseTo(90, 9);
    // At a key it keeps the way it came in.
    expect(sampleTrack(corner(), 100)?.[2]).toBeCloseTo(0, 9);
    expect(sampleTrack(corner(), 200)?.[2]).toBeCloseTo(90, 9);
  });

  it('adds its offset, and keeps it through a clip', () => {
    const [track] = bindClip(toClip({ tracks: [corner(180)] }), {}).tracks as SampledTrack<number[]>[];
    expect(track.face).toEqual({ offset: 180 });
    expect(sampleTrack(track, 150)?.[2]).toBeCloseTo(270, 9);
  });

  it('keeps the path\'s own way where a key is reached going back along it, curved or straight, and through a clip', () => {
    // Out along a quarter turn that leaves rightward and arrives downward, then back along it.
    const there: SampledTrack<number[]> = {
      kind: 'sampled', pace: 'stop', face: {},
      keys: [
        { t: 0, value: [0, 0, 0], handles: { out: [6, 0] } },
        { t: 100, value: [10, 10, 0], handles: { in: [0, -6], out: [0, -6] } },
        { t: 200, value: [0, 0, 0], handles: { in: [6, 0] }, back: true },
      ],
    };
    const [track] = bindClip(toClip({ tracks: [there] }), {}).tracks as SampledTrack<number[]>[];
    for (const t of [10, 40, 75]) {
      const [x, y, angle] = sampleTrack(track, t)!;
      const back = sampleTrack(track, 200 - t)!;
      expect(back[0]).toBeCloseTo(x, 6);
      expect(back[1]).toBeCloseTo(y, 6);
      expect(back[2]).toBeCloseTo(angle, 6);
    }
  });

  it('turns by no jump, and while it holds faces along the handle it leaves by', () => {
    const jumping = (handles?: { out: number[] }): SampledTrack<number[]> => ({
      kind: 'sampled', face: {},
      keys: [{ t: 0, value: [0, 0, 0] }, { t: 100, value: [10, 0, 0], handles }, { t: 200, value: [10, 50, 0], easing: { steps: 1 } }],
    });
    expect(sampleTrack(jumping(), 150)).toEqual([10, 0, 0]);
    expect(sampleTrack(jumping({ out: [0, -1] }), 150)?.[2]).toBeCloseTo(-90, 9);
  });
});
