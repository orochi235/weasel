import { describe, expect, it } from 'vitest';
import { resolveKeyEasing, sampleTrack, type Clip, type ClipKey, type ClipSampledTrack, type SampledTrack } from '@weasel-js/animator';
import { pathFromD } from '@weasel-js/core';
import { cubicAxisExtremaTs, cubicEvalAt, pathLengthTable } from '@weasel-js/geom';
import { resolveTrim } from '@weasel-js/stroke';
import type { SvgPathNode, SvgStroke } from '../types';
import { dashTracksOf, trimEdgesOf, trimsByLength } from './trim';

const clipOf = (tracks: Record<string, ClipKey[]>): Clip => ({
  version: 1, tracks: Object.entries(tracks).map(([target, keys]) => ({ kind: 'sampled', target, keys })),
});
const keysOf = (clip: Clip, target: string) => (clip.tracks.find((t) => (t as ClipSampledTrack).target === target) as ClipSampledTrack | undefined)?.keys;

/** The gap after the dash of a trim that is empty at times, which then lies a path's length before the path. */
const EMPTIED = 1.0001 + 1;

describe('dashTracksOf', () => {
  it('keys both edges at the union of their times, sampling the edge with no key there', () => {
    const { clip, trimmed } = dashTracksOf(clipOf({
      'a.trim.start': [{ t: 0, value: 0 }, { t: 1000, value: 0.5 }],
      'a.trim.end': [{ t: 0, value: 0.5 }, { t: 500, value: 0.5 }, { t: 1000, value: 1 }],
      'a.opacity': [{ t: 0, value: 1 }],
    }));
    expect(keysOf(clip, 'a.stroke-dasharray')).toEqual([
      { t: 0, value: [0.5, 1.0001] }, { t: 500, value: [0.25, 1.0001] }, { t: 1000, value: [0.5, 1.0001] },
    ]);
    expect(keysOf(clip, 'a.stroke-dashoffset')).toEqual([{ t: 0, value: -0 }, { t: 500, value: -0.25 }, { t: 1000, value: -0.5 }]);
    expect(keysOf(clip, 'a.trim.start')).toBeUndefined();
    expect(keysOf(clip, 'a.opacity')).toEqual([{ t: 0, value: 1 }]);
    expect([...trimmed]).toEqual(['a']);
  });

  it('keeps an excursion between equal values at the other edge’s key times', () => {
    const { clip } = dashTracksOf(clipOf({
      'a.trim.start': [{ t: 250, value: 0.1 }, { t: 500, value: 0.1 }],
      'a.trim.end': [{ t: 0, value: 0 }, { t: 1000, value: 0.5, easing: { bezier: [1 / 3, 4, 2 / 3, 1 / 3] } }],
    }));
    const dash = keysOf(clip, 'a.stroke-dasharray')!;
    expect(dash.some((k) => k.t > 250 && k.t < 500 && (k.value as number[])[0] > 0.8)).toBe(true);
  });

  it('keeps an edge\'s easing where it alone moves over a whole key segment', () => {
    const ease = { bezier: [0.4, 0, 0.2, 1] as [number, number, number, number] };
    const { clip } = dashTracksOf(clipOf({ 'a.trim.end': [{ t: 0, value: 0 }, { t: 1000, value: 1, easing: ease }] }));
    expect(keysOf(clip, 'a.stroke-dasharray')?.[1]).toEqual({ t: 1000, value: [1, EMPTIED], easing: ease });
    expect(keysOf(clip, 'a.stroke-dashoffset')).toEqual([{ t: 0, value: 1 }, { t: 0, value: -0 }, { t: 1000, value: -0 }]);
  });

  it('writes a jump in an edge as two keys at one time', () => {
    const { clip } = dashTracksOf(clipOf({ 'a.trim.end': [{ t: 0, value: 0 }, { t: 500, value: 0 }, { t: 500, value: 0.5 }] }));
    expect(keysOf(clip, 'a.stroke-dasharray')).toEqual([
      { t: 0, value: [0, EMPTIED] }, { t: 500, value: [0, EMPTIED] }, { t: 500, value: [0.5, EMPTIED] },
    ]);
    expect(keysOf(clip, 'a.stroke-dashoffset')).toEqual([{ t: 0, value: 1 }, { t: 500, value: 1 }, { t: 500, value: -0 }]);
  });

  it('samples a span whose edges move by different easings, showing the stroke where they part', () => {
    const { clip } = dashTracksOf(clipOf({
      'a.trim.start': [{ t: 0, value: 0 }, { t: 1000, value: 1 }],
      'a.trim.end': [{ t: 0, value: 0 }, { t: 1000, value: 1, easing: { bezier: [0, 1, 0, 1] } }],
    }));
    const sampled = (target: string, t: number) => sampleTrack({ kind: 'sampled', keys: keysOf(clip, target)! } as SampledTrack<unknown>, t);
    const end = resolveKeyEasing({ bezier: [0, 1, 0, 1] })(0.5);
    expect((sampled('a.stroke-dasharray', 500) as number[])[0]).toBeCloseTo(end - 0.5, 6);
    expect(sampled('a.stroke-dashoffset', 500)).toBeCloseTo(-0.5, 6);
  });

  it('rests an edge with no track where restOf puts it', () => {
    const { clip } = dashTracksOf(clipOf({ 'a.trim.end': [{ t: 0, value: 0.5 }, { t: 1000, value: 1 }] }), () => [0.25, 1]);
    expect(keysOf(clip, 'a.stroke-dasharray')).toEqual([{ t: 0, value: [0.25, 1.0001] }, { t: 1000, value: [0.75, 1.0001] }]);
    expect(keysOf(clip, 'a.stroke-dashoffset')).toEqual([{ t: 0, value: -0.25 }, { t: 1000, value: -0.25 }]);
  });
});

/** The stretch of the path the dash of `clip`'s `a` covers at `t`; null where it draws nothing, not even a cap. */
function drawnAt(clip: Clip, t: number): [number, number] | null {
  const read = (target: string) => sampleTrack({ kind: 'sampled', keys: keysOf(clip, target)! } as SampledTrack<unknown>, t);
  const [length, gap] = read('a.stroke-dasharray') as number[];
  const start = -(read('a.stroke-dashoffset') as number);
  if (!(start + length + gap > 1)) throw new Error(`the dash repeats on the path at ${t}: ${start} + ${length} + ${gap}`);
  if (!(start - gap < 0)) throw new Error(`the dash's repeat before it ends on the path at ${t}: ${start} - ${gap}`);
  const [from, to] = [Math.max(0, start), Math.min(1, start + length)];
  return start + length < 0 || start > 1 ? null : [from, to];
}

describe('dashTracksOf through a trim that is empty for part of its time', () => {
  const drawn = (tracks: Record<string, ClipKey[]>, times: number[]) => {
    const { clip } = dashTracksOf(clipOf(tracks));
    return times.map((t) => drawnAt(clip, t)?.map((v) => Number(v.toFixed(3))) ?? null);
  };

  it('draws from where the end passes the start, and stops where it passes back', () => {
    expect(drawn({ 'a.trim.start': [{ t: 0, value: 0.5 }], 'a.trim.end': [{ t: 0, value: 0.25 }, { t: 1000, value: 0.75 }] }, [0, 250, 499, 600, 1000]))
      .toEqual([null, null, null, [0.5, 0.55], [0.5, 0.75]]);
    expect(drawn({ 'a.trim.start': [{ t: 0, value: 0 }, { t: 1000, value: 1 }], 'a.trim.end': [{ t: 0, value: 0.5 }] }, [0, 400, 501, 1000]))
      .toEqual([[0, 0.5], [0.4, 0.5], null, null]);
  });

  it('draws nothing under a step until it jumps', () => {
    const end = (easing: ClipKey['easing']) => ({ 'a.trim.end': [{ t: 0, value: 0 }, { t: 1000, value: 1, easing }] });
    expect(drawn(end({ steps: 1 }), [0, 500, 999, 1000])).toEqual([null, null, null, [0, 1]]);
    expect(drawn(end({ steps: 4 }), [100, 249, 251, 499, 501])).toEqual([null, null, [0, 0.25], [0, 0.25], [0, 0.5]]);
  });

  it('draws what the edges enclose at every time, whatever they ease by', () => {
    let seed = 7;
    const random = (): number => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const easings: ClipKey['easing'][] = [
      undefined, 'easeInBack', 'easeOutBack', 'easeOutBounce', { bezier: [0.4, 0, 0.2, 1] }, { steps: 3 }, { steps: 1 }, { linear: [0, 0.9, 1] },
      { linear: [0, [0, 0.5], [1.5, 0.51], [0, 0.52], 1] },
    ];
    const edge = (): ClipKey[] => [0, 300 + 400 * random(), 1000].map((t) => ({ t, value: random() * 1.4 - 0.2, easing: easings[Math.floor(random() * easings.length)] }));
    const valueOf = (keys: ClipKey[], t: number) => sampleTrack({ kind: 'sampled', keys } as SampledTrack<number>, t) as number;
    // Gathered and asserted once: an `expect` and its message for each of 2,000 samples cost more than what they check.
    const wrong: unknown[] = [];
    for (let n = 0; n < 60; n++) {
      const [start, end] = [edge(), edge()];
      const { clip } = dashTracksOf(clipOf({ 'a.trim.start': start, 'a.trim.end': end }));
      for (let t = 3; t < 1000; t += 31) {
        const [s, e] = [start, end].map((keys) => Math.min(1, Math.max(0, valueOf(keys, t))));
        const got = drawnAt(clip, t);
        const right = e - s <= 0
          ? got === null || got[1] - got[0] < 0.02
          : Math.abs((got?.[0] ?? s) - s) + Math.abs((got?.[1] ?? s) - e) < 0.05;
        if (!right) wrong.push({ t, start, end, got });
      }
    }
    expect(wrong).toEqual([]);
  });
});

describe('dashTracksOf through easings that turn between keys', () => {
  const drawn = (tracks: Record<string, ClipKey[]>, times: number[]) => {
    const { clip } = dashTracksOf(clipOf(tracks));
    return times.map((t) => drawnAt(clip, t)?.map((v) => Number(v.toFixed(3))) ?? null);
  };

  it('draws the flash of a linear() spike that no even sample lands on', () => {
    const tracks = { 'a.trim.start': [{ t: 0, value: 0.9 }], 'a.trim.end': [{ t: 0, value: 0 }, { t: 1000, value: 0.8, easing: { linear: [0, [0, 0.5], [1.5, 0.51], [0, 0.52], 1] } as never }] };
    expect(drawn(tracks, [500, 510, 530])).toEqual([null, [0.9, 1], null]);
  });

  it('stops drawing where an eased edge crosses the other just before its key', () => {
    const easing = { bezier: [0.42, 0, 1, 1] as [number, number, number, number] };
    const crossing = (() => {
      const ease = resolveKeyEasing(easing);
      let t = 0;
      while (ease((t + 1) / 1000) < 0.99) t++;
      return t + 1;
    })();
    const tracks = { 'a.trim.start': [{ t: 0, value: 0 }, { t: 1000, value: 1, easing }], 'a.trim.end': [{ t: 0, value: 0.99 }] };
    expect(crossing).toBeLessThan(1000);
    const [before, after] = drawn(tracks, [crossing - 30, Math.min(999, crossing + 1)]);
    expect(before?.[1]).toBe(0.99);
    expect(after).toBeNull();
  });

  it('keeps the repeat before the dash off the path while both edges overshoot its end', () => {
    const tracks = {
      'a.trim.start': [{ t: 0, value: 0.2 }, { t: 1000, value: 0.99, easing: 'easeOutBack' }],
      'a.trim.end': [{ t: 0, value: 0.3 }, { t: 1000, value: 1, easing: 'easeOutBack' }],
    } as Record<string, ClipKey[]>;
    const times = Array.from({ length: 50 }, (_, k) => k * 20);
    expect(() => drawn(tracks, times)).not.toThrow();
  });
});

describe('dashTracksOf past the ends of the path', () => {
  it('leaves a gap that keeps the dash\'s repeats off the path', () => {
    const { clip } = dashTracksOf(clipOf({
      'a.trim.start': [{ t: 0, value: -1 }, { t: 1000, value: 1.5 }], 'a.trim.end': [{ t: 0, value: -0.5 }, { t: 1000, value: 2 }],
    }));
    keysOf(clip, 'a.stroke-dasharray')!.forEach(({ value }, n) => {
      const [dash, gap] = value as number[];
      const start = -(keysOf(clip, 'a.stroke-dashoffset')![n].value as number);
      expect(start + dash + gap).toBeGreaterThan(1);
      expect(start - gap).toBeLessThan(0);
    });
  });
});

describe('trimsByLength', () => {
  const node = { kind: 'path', path: pathFromD('M0 0 L10 0 L100 0'), fill: { kind: 'none' }, stroke: { paint: { kind: 'solid', color: '#000' }, width: 1, trim: { pace: 'anchor' } } } as SvgPathNode;
  const endAt = (keys: ClipKey[], t: number, by: SvgPathNode = node) =>
    sampleTrack({ kind: 'sampled', keys: keysOf(trimsByLength(clipOf({ 'a.trim.end': keys }), () => by), 'a.trim.end')! } as SampledTrack<number>, t) as number;

  it('takes an anchor-paced edge to its fraction of the length, keyed where it passes an anchor', () => {
    const keys = [{ t: 0, value: 0 }, { t: 1000, value: 1 }];
    expect([250, 500, 750, 1000].map((t) => Number(endAt(keys, t).toFixed(6)))).toEqual([0.05, 0.1, 0.55, 1]);
    expect(keysOf(trimsByLength(clipOf({ 'a.trim.end': keys }), () => node), 'a.trim.end')).toHaveLength(3);
    const eased = resolveKeyEasing({ bezier: [0.9, 0, 1, 0.1] })(0.9);
    expect(endAt([keys[0], { ...keys[1], easing: { bezier: [0.9, 0, 1, 0.1] } }], 900)).toBeCloseTo(eased < 0.5 ? eased / 5 : 0.1 + (eased - 0.5) * 1.8, 2);
  });

  it('takes a brief easing peak past an anchor through the anchors', () => {
    const keys = [{ t: 0, value: 0 }, { t: 1000, value: 0.25, easing: { linear: [0, [4, 0.01], [0, 0.02], 1] } }] as ClipKey[];
    expect(endAt(keys, 10)).toBeCloseTo(1, 6);
    expect(endAt(keys, 5)).toBeCloseTo((resolveKeyEasing(keys[1].easing)(0.005) * 0.25 - 0.5) * 1.8 + 0.1, 6);
  });

  it('keeps a bezier peak crossing an anchor between even samples', () => {
    const bezier: [number, number, number, number] = [0.25, 2, 0.75, 1.1];
    const [u] = cubicAxisExtremaTs(0, bezier[1], bezier[3], 1);
    const [time, peak] = cubicEvalAt(0, 0, ...bezier, 1, 1, u);
    const end = (0.5 + 0.00001) / peak;
    const keys = [{ t: 0, value: 0 }, { t: 1000, value: end, easing: { bezier } }];
    expect(endAt(keys, time * 1000)).toBeCloseTo(0.1 + 0.00001 * 1.8, 7);
  });

  it('goes by length within a curved segment, as the anchor pace does', () => {
    const curve = { ...node, path: pathFromD('M0 0 C1 0 2 0 100 0') } as SvgPathNode;
    const table = pathLengthTable(curve.path);
    const keys = [{ t: 0, value: 0 }, { t: 1000, value: 1 }];
    for (const t of [250, 470, 500, 800]) {
      const right = resolveTrim(table, { end: t / 1000, pace: 'anchor' })!.to / table.total;
      expect(endAt(keys, t, curve), String(t)).toBeCloseTo(right, 6);
    }
  });

  it('follows the length of the path at each time while its d morphs', () => {
    const d: ClipKey[] = [{ t: 0, value: 'M0 0L10 0L100 0' }, { t: 1000, value: 'M0 0L90 0L100 0' }];
    const morphing = trimsByLength(clipOf({ 'a.trim.end': [{ t: 0, value: 0.5 }, { t: 1000, value: 0.5 }] }), () => node, () => d);
    const end = keysOf(morphing, 'a.trim.end')!;
    const at = (t: number) => sampleTrack({ kind: 'sampled', keys: end } as SampledTrack<number>, t) as number;
    expect([0, 500, 1000].map((t) => Number(at(t).toFixed(6)))).toEqual([0.1, 0.5, 0.9]);
    // An edge resting at an anchor moves with it too, as a track of its own.
    const resting = { ...node, stroke: { ...node.stroke!, trim: { pace: 'anchor', start: 0.5 } } } as SvgPathNode;
    const start = keysOf(trimsByLength(clipOf({ 'a.trim.end': [{ t: 0, value: 1 }] }), () => resting, () => d), 'a.trim.start')!;
    expect(Number((sampleTrack({ kind: 'sampled', keys: start } as SampledTrack<number>, 1000) as number).toFixed(6))).toBe(0.9);
  });

  it('keeps a jump, stepped or held, a jump', () => {
    const held = [{ t: 0, value: 0 }, { t: 1000, value: 1, easing: { steps: 1 } }];
    expect([999, 1000].map((t) => endAt(held, t))).toEqual([0, 1]);
    const stepped = [{ t: 0, value: 0 }, { t: 1000, value: 1, easing: { steps: 4 } }];
    expect([249, 251, 499, 501, 749, 751, 999].map((t) => Number(endAt(stepped, t).toFixed(6)))).toEqual([0, 0.05, 0.05, 0.1, 0.1, 0.55, 0.55]);
  });

  it('leaves a length-paced edge as it is', () => {
    const clip = clipOf({ 'a.trim.end': [{ t: 0, value: 0 }, { t: 1000, value: 1, easing: 'easeOutQuad' }] });
    expect(trimsByLength(clip, () => ({ ...node, stroke: { ...node.stroke!, trim: { start: 0.1 } } }))).toEqual(clip);
  });
});

describe('trimEdgesOf', () => {
  const node = (trim?: SvgStroke['trim']): SvgPathNode => ({
    kind: 'path', path: pathFromD('M0 0 L30 0 L30 10'), fill: { kind: 'none' }, stroke: { paint: { kind: 'solid', color: '#000' }, width: 1, trim },
  } as SvgPathNode);

  it("reads a node's own trim as fractions of its length, by distance, anchor or default", () => {
    expect(trimEdgesOf(node())).toEqual([0, 1]);
    expect(trimEdgesOf(node({ start: 0.25 }))).toEqual([0.25, 1]);
    expect(trimEdgesOf(node({ start: { length: 10 }, end: { anchor: 1 } }))).toEqual([0.25, 0.75]);
  });

  it("measures an absolute trim on a framed path where its stroke is drawn, in the frame's own coordinates", () => {
    // Under a frame of uneven scale 2 by 1, lengths scale by its uniform part, √2; the path is 20 long in the frame.
    const framed = {
      kind: 'path', path: pathFromD('M0 0 L40 0'), frame: [2, 0, 0, 1, 0, 0], fill: { kind: 'none' },
      stroke: { paint: { kind: 'solid', color: '#000' }, width: 1, trim: { start: { length: 20 } } },
    } as SvgPathNode;
    expect(trimEdgesOf(framed)[0]).toBeCloseTo(20 / Math.SQRT2 / 20, 9);
  });
});
