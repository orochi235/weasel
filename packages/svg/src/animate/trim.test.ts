import { describe, expect, it } from 'vitest';
import { resolveKeyEasing, sampleTrack, type Clip, type ClipKey, type ClipSampledTrack, type SampledTrack } from '@weasel-js/animator';
import { pathFromD } from '@weasel-js/core';
import type { SvgPathNode, SvgStroke } from '../types';
import { dashTracksOf, trimEdgesOf, trimsByLength } from './trim';

const clipOf = (tracks: Record<string, ClipKey[]>): Clip => ({
  version: 1, tracks: Object.entries(tracks).map(([target, keys]) => ({ kind: 'sampled', target, keys })),
});
const keysOf = (clip: Clip, target: string) => (clip.tracks.find((t) => (t as ClipSampledTrack).target === target) as ClipSampledTrack | undefined)?.keys;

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

  it('keeps an edge\'s easing where it alone moves over a whole key segment', () => {
    const ease = { bezier: [0.4, 0, 0.2, 1] as [number, number, number, number] };
    const { clip } = dashTracksOf(clipOf({ 'a.trim.end': [{ t: 0, value: 0 }, { t: 1000, value: 1, easing: ease }] }));
    expect(keysOf(clip, 'a.stroke-dasharray')?.[1]).toEqual({ t: 1000, value: [1, 1.0001], easing: ease });
    expect(keysOf(clip, 'a.stroke-dashoffset')?.[1]).toEqual({ t: 1000, value: -0 });
  });

  it('writes a jump in an edge as two keys at one time', () => {
    const { clip } = dashTracksOf(clipOf({ 'a.trim.end': [{ t: 0, value: 0 }, { t: 500, value: 0 }, { t: 500, value: 0.5 }] }));
    expect(keysOf(clip, 'a.stroke-dasharray')).toEqual([
      { t: 0, value: [0, 1.0001] }, { t: 500, value: [0, 1.0001] }, { t: 500, value: [0.5, 1.0001] },
    ]);
    expect(keysOf(clip, 'a.visibility')).toEqual([{ t: 0, value: 'hidden' }, { t: 500, value: 'hidden' }, { t: 500, value: 'visible' }]);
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
    const shown = (t: number) => keysOf(clip, 'a.visibility')!.filter((k) => k.t <= t).at(-1)?.value;
    expect([250, 500, 999].map(shown)).toEqual(['visible', 'visible', 'visible']);
  });

  it('rests an edge with no track where restOf puts it', () => {
    const { clip } = dashTracksOf(clipOf({ 'a.trim.end': [{ t: 0, value: 0.5 }, { t: 1000, value: 1 }] }), () => [0.25, 1]);
    expect(keysOf(clip, 'a.stroke-dasharray')).toEqual([{ t: 0, value: [0.25, 1.0001] }, { t: 1000, value: [0.75, 1.0001] }]);
    expect(keysOf(clip, 'a.stroke-dashoffset')).toEqual([{ t: 0, value: -0.25 }, { t: 1000, value: -0.25 }]);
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
});
