import { describe, expect, it } from 'vitest';
import { sampleTrack, type Clip, type ClipKey, type ClipSampledTrack, type SampledTrack } from '@weasel-js/animator';
import { pathFromD } from '@weasel-js/core';
import { parseSvg } from '../read/parse';
import type { SvgNode } from '../types';
import { serializeSmilAnimatedSvg } from './smil';
import { dashTracksOf } from './trim';

const path = (id: string, d = 'M0 0 L50 0'): SvgNode => ({
  kind: 'path', id, path: pathFromD(d), fill: { kind: 'none' }, stroke: { paint: { kind: 'solid', color: '#000' }, width: 2 },
} as SvgNode);
const clipOf = (tracks: Record<string, ClipKey[]>, extra: Partial<Clip> = {}): Clip => ({
  version: 1, tracks: Object.entries(tracks).map(([target, keys]) => ({ kind: 'sampled', target, keys })), ...extra,
});
/** The `<animate>` or `<set>` for `attribute`, its attributes by name. */
const animateOf = (out: string, attribute: string): Record<string, string> | undefined => {
  const el = new RegExp(`<(?:animate|set) attributeName="${attribute}"[^>]*/>`).exec(out)?.[0];
  return el === undefined ? undefined : Object.fromEntries([...el.matchAll(/ ([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
};
const trackIn = (clip: Clip | undefined, target: string) => clip?.tracks.find((t) => (t as ClipSampledTrack).target === target) as ClipSampledTrack;
const at = (track: ClipSampledTrack, t: number) => sampleTrack({ kind: 'sampled', keys: track.keys } as SampledTrack<unknown>, t);

describe('serializeSmilAnimatedSvg', () => {
  it('writes a track that adds onto the one beneath it as additive="sum", after it', () => {
    const clip: Clip = { version: 1, tracks: [
      { kind: 'sampled', target: 'a.opacity', keys: [{ t: 0, value: 0.2 }, { t: 1000, value: 0.4 }] },
      { kind: 'sampled', target: 'a.opacity', composite: 'add', keys: [{ t: 0, value: 0 }, { t: 1000, value: 0.2 }] },
    ] };
    const out = serializeSmilAnimatedSvg([path('a')], clip);
    const animates = [...out.matchAll(/<animate [^>]*\/>/g)].map((m) => m[0]);
    expect(animates).toHaveLength(2);
    expect(animates[0]).not.toContain('additive');
    expect(animates[1]).toContain('additive="sum"');
  });

  it('leaves out a track whose weight is keyed, a trim included, and writes one of another weight whole, saying so', () => {
    const warnings: string[] = [];
    const keyed: ClipKey[] = [{ t: 0, value: 0 }, { t: 1000, value: 1 }];
    const out = serializeSmilAnimatedSvg([path('a')], { version: 1, tracks: [
      { kind: 'sampled', target: 'a.opacity', keys: keyed, weight: keyed },
      { kind: 'sampled', target: 'a.trim.end', keys: keyed, weight: keyed },
      { kind: 'sampled', target: 'a.stroke-width', keys: keyed, weight: 0.5 },
    ] }, { onWarn: (w) => warnings.push(w) });
    expect(animateOf(out, 'opacity')).toBeUndefined();
    expect(animateOf(out, 'stroke-dasharray')).toBeUndefined();
    expect(animateOf(out, 'stroke-width')).toMatchObject({ values: '0;1' });
    expect(warnings.sort()).toEqual([
      'a.opacity mixes with what is beneath it by a weight that moves, which SMIL cannot carry; it is skipped',
      'a.stroke-width is weighed against what is beneath it, which SMIL cannot do; it is written whole',
      'a.trim.end mixes with what is beneath it by a weight that moves, which SMIL cannot carry; it is skipped',
    ]);
  });

  it('writes the points of a linear() easing whose stops lie outside its span at key times within it', () => {
    const out = serializeSmilAnimatedSvg([path('a')], clipOf({ 'a.opacity': [{ t: 0, value: 0 }, { t: 1000, value: 1, easing: { linear: [[0, -0.25], [1, 1]] } }] }));
    const { keyTimes, values } = animateOf(out, 'opacity')!;
    expect(keyTimes.split(';').map(Number).every((k) => k >= 0 && k <= 1)).toBe(true);
    expect(values.split(';').slice(0, 2)).toEqual(['0', '0.2']);
  });

  it('writes steps past its key budget as a linear tween, warning, and cuts a billion steps without a key each', () => {
    const warnings: string[] = [];
    const steps = { steps: 1e9 };
    const out = serializeSmilAnimatedSvg([path('a')], clipOf({
      'a.stroke-width': [{ t: 0, value: 1 }, { t: 1e12, value: 1e9 + 1, easing: steps }],
    }, { duration: 1500 }), { onWarn: (m) => warnings.push(m) });
    expect(out.length).toBeLessThan(5000);
    expect(animateOf(out, 'stroke-width')?.values.split(';').at(-1)).toBe('2');
    expect(warnings).toEqual([]);
    const whole = serializeSmilAnimatedSvg([path('a')], clipOf({ 'a.stroke-width': [{ t: 0, value: 1 }, { t: 1e12, value: 1e9 + 1, easing: steps }] }), { onWarn: (m) => warnings.push(m) });
    expect(whole.length).toBeLessThan(5000);
    expect(warnings).toEqual(['a.stroke-width steps 1000000000 times, more than the 10000 keys SMIL writes steps out as; it is written as a linear tween']);
  });

  it('skips, warning, a transform track past an element\'s first of its type as it skips the first', () => {
    const warnings: string[] = [];
    const keys = [{ t: 0, value: [0, 0] }, { t: 1000, value: [5, 0] }];
    const out = serializeSmilAnimatedSvg([path('a')], clipOf({ 'a.transform.translate': keys, 'a.transform.translate.2': keys }), { onWarn: (m) => warnings.push(m) });
    expect(out).not.toContain('<animate');
    expect(warnings.filter((w) => w.includes('moves a transform'))).toHaveLength(2);
  });

  it('writes one animate per node and attribute, inside its element, keyed by fraction of the duration', () => {
    const out = serializeSmilAnimatedSvg([path('a')], clipOf({ 'a.opacity': [{ t: 0, value: 0 }, { t: 1000, value: 1 }] }));
    expect(out).toMatch(/<path id="a"[^>]*><animate attributeName="opacity" [^>]*\/><\/path>/);
    expect(animateOf(out, 'opacity')).toEqual({
      attributeName: 'opacity', values: '0;1', keyTimes: '0;1', dur: '1000ms', repeatCount: '1', fill: 'freeze',
    });
  });

  it('writes a bounce as a spline key at each contact and peak', () => {
    const out = serializeSmilAnimatedSvg([path('a')], clipOf({ 'a.opacity': [{ t: 0, value: 0 }, { t: 1000, value: 1, easing: 'easeOutBounce' }] }));
    expect(animateOf(out, 'opacity')).toMatchObject({
      calcMode: 'spline',
      values: '0;1;0.75;1;0.9375;1;0.9844;1',
      keyTimes: '0;0.363636;0.545455;0.727273;0.818182;0.909091;0.954545;1',
      keySplines: Array.from({ length: 7 }, (_, i) => (i % 2 === 0 ? '0.3333 0 0.6667 0.3333' : '0.3333 0.6667 0.6667 1')).join(';'),
    });
  });

  it('repeats as the clip loops, and holds the first and last values out to the ends', () => {
    const out = serializeSmilAnimatedSvg([path('a')], clipOf({ 'a.opacity': [{ t: 250, value: 0 }, { t: 500, value: 1 }] }, { loop: true, duration: 1000 }));
    expect(animateOf(out, 'opacity')).toMatchObject({ values: '0;0;1;1', keyTimes: '0;0.25;0.5;1', repeatCount: 'indefinite' });
  });

  it('lowers a trim to a dash on pathLength="1"', () => {
    const out = serializeSmilAnimatedSvg([path('a')], clipOf({
      'a.trim.start': [{ t: 0, value: 0.2 }], 'a.trim.end': [{ t: 0, value: 0.2 }, { t: 1000, value: 0.6 }],
    }));
    expect(out).toMatch(/<path id="a" [^>]*pathLength="1"/);
    expect(animateOf(out, 'stroke-dasharray')).toMatchObject({ values: '0 2.0001;0.4 2.0001', keyTimes: '0;1' });
    expect(animateOf(out, 'stroke-dashoffset')).toMatchObject({ values: '1;-0.2;-0.2', keyTimes: '0;0;1' });
    expect(out).not.toContain('visibility');
  });

  it('keeps keys a few milliseconds apart in a long clip apart', () => {
    const out = serializeSmilAnimatedSvg([path('a')], clipOf({ 'a.opacity': [{ t: 0, value: 0 }, { t: 3, value: 1 }, { t: 60000, value: 0 }] }));
    expect(animateOf(out, 'opacity')).toMatchObject({ values: '0;1;0', keyTimes: '0;0.00005;1' });
  });

  it('writes a value holding a ";" where the track holds it throughout, and skips a track that lists it', () => {
    const warnings: string[] = [];
    const family = '"A;B", serif';
    const still = serializeSmilAnimatedSvg([path('a')], clipOf({ 'a.font-family': [{ t: 0, value: family }] }), { onWarn: (m) => warnings.push(m) });
    expect(still).toContain('<set attributeName="font-family" to="&quot;A;B&quot;, serif"');
    expect(warnings).toEqual([]);
    const moving = serializeSmilAnimatedSvg([path('a')], clipOf({ 'a.font-family': [{ t: 0, value: family }, { t: 1000, value: 'serif' }] }), { onWarn: (m) => warnings.push(m) });
    expect(moving).not.toContain('font-family');
    expect(warnings[0]).toContain('a ";"');
  });

  it('writes two keys at one time as a jump, at equal keyTimes', () => {
    const out = serializeSmilAnimatedSvg([path('a')], clipOf({
      'a.opacity': [{ t: 0, value: 0 }, { t: 500, value: 0 }, { t: 500, value: 1 }, { t: 1000, value: 1 }],
    }));
    expect(animateOf(out, 'opacity')).toMatchObject({ values: '0;0;1;1', keyTimes: '0;0.5;0.5;1' });
  });

  it('warns once for an id no node has, and skips its tracks', () => {
    const warnings: string[] = [];
    const out = serializeSmilAnimatedSvg([path('a')], clipOf({
      'zz.opacity': [{ t: 0, value: 0 }, { t: 1000, value: 1 }], 'zz.fill-opacity': [{ t: 0, value: 0 }, { t: 1000, value: 1 }],
    }), { onWarn: (m) => warnings.push(m) });
    expect(warnings).toEqual(['the clip moves #zz, which no node has; its tracks are skipped']);
    expect(out).not.toContain('zz');
    expect(out).not.toContain('<animate');
  });

  it('writes a bezier key as a spline, with one keySplines entry per span', () => {
    const out = serializeSmilAnimatedSvg([path('a')], clipOf({
      'a.opacity': [{ t: 0, value: 0 }, { t: 400, value: 1, easing: { bezier: [0.4, 0, 0.2, 1] } }, { t: 800, value: 0 }],
    }));
    expect(animateOf(out, 'opacity')).toMatchObject({ calcMode: 'spline', keyTimes: '0;0.5;1', keySplines: '0.4 0 0.2 1;0 0 1 1' });
  });

  it('writes a track that only steps as discrete', () => {
    const out = serializeSmilAnimatedSvg([path('a')], clipOf({
      'a.opacity': [{ t: 0, value: 0 }, { t: 500, value: 1, easing: { steps: 1 } }, { t: 1000, value: 0, easing: { steps: 1 } }],
    }));
    expect(animateOf(out, 'opacity')).toMatchObject({ calcMode: 'discrete', values: '0;1;0', keyTimes: '0;0.5;1' });
  });

  it('writes a step beside a linear span as a hold and a jump', () => {
    const out = serializeSmilAnimatedSvg([path('a')], clipOf({
      'a.opacity': [{ t: 0, value: 0 }, { t: 500, value: 1, easing: { steps: 1 } }, { t: 1000, value: 0 }],
    }));
    const animate = animateOf(out, 'opacity');
    expect(animate?.calcMode).toBeUndefined();
    expect(animate).toMatchObject({ values: '0;0;1;0', keyTimes: '0;0.5;0.5;1' });
  });

  it('inserts the points of an easing SMIL has no form for', () => {
    const out = serializeSmilAnimatedSvg([path('a')], clipOf({
      'a.opacity': [{ t: 0, value: 0 }, { t: 1000, value: 1, easing: { linear: [[0.2, 0.25], [0.8, 0.75]] } }],
    }));
    // Before its first stop and past its last, linear() carries on along the nearest two, as blits plays it.
    expect(animateOf(out, 'opacity')).toMatchObject({ values: '0;-0.1;0.2;0.8;1.1;1', keyTimes: '0;0;0.25;0.75;1;1' });
  });

  it('writes a one-key track, or a clip of no duration, as a set', () => {
    const out = serializeSmilAnimatedSvg([path('a')], clipOf({ 'a.opacity': [{ t: 0, value: 0.5 }] }));
    expect(out).toContain('<set attributeName="opacity" to="0.5" fill="freeze"/>');
    expect(out).not.toContain('<animate');
  });

  it('reads a clip of no duration back as one key at 0, looping or not', () => {
    for (const loop of [undefined, true]) {
      const clip = clipOf({ 'a.opacity': [{ t: 0, value: 0.2 }, { t: 0, value: 0.5 }] }, { duration: 0, loop });
      const back = parseSvg(serializeSmilAnimatedSvg([path('a')], clip)).clip;
      expect(back?.loop).toBeUndefined();
      expect(trackIn(back, 'a.opacity').keys).toEqual([{ t: 0, value: 0.5 }]);
    }
  });

  it('prefixes its nodes\' ids by idPrefix, keeping each animation inside its node', () => {
    const out = serializeSmilAnimatedSvg([path('a')], clipOf({ 'a.opacity': [{ t: 0, value: 0 }, { t: 1000, value: 1 }] }), { idPrefix: 'one-' });
    expect(out).toMatch(/<path id="one-a"[^>]*><animate attributeName="opacity" [^>]*\/><\/path>/);
    expect(trackIn(parseSvg(out).clip, 'one-a.opacity').keys).toHaveLength(2);
  });

  it('writes a color as rgba', () => {
    const out = serializeSmilAnimatedSvg([path('a')], clipOf({ 'a.stroke': [{ t: 0, value: [1, 0, 0, 1] }, { t: 1000, value: [0, 0, 1, 0.5] }] }));
    expect(animateOf(out, 'stroke')?.values).toBe('rgba(255, 0, 0, 1);rgba(0, 0, 255, 0.5)');
  });

  it('warns for, and skips, a value a SMIL values list cannot hold', () => {
    const warnings: string[] = [];
    const out = serializeSmilAnimatedSvg([path('a')], clipOf({ 'a.font-family': [{ t: 0, value: 'a;b' }, { t: 1000, value: 'c' }] }), { onWarn: (m) => warnings.push(m) });
    expect(warnings).toEqual(['a.font-family holds a value with a ";", which a SMIL values list cannot; it is skipped']);
    expect(out).not.toContain('<animate');
  });

  it('warns for, and skips, an attribute the element cannot take', () => {
    const warnings: string[] = [];
    const out = serializeSmilAnimatedSvg([path('a')], clipOf({ 'a.cx': [{ t: 0, value: 0 }, { t: 1000, value: 5 }] }), { onWarn: (m) => warnings.push(m) });
    expect(warnings).toEqual(['a.cx moves cx, which SMIL cannot animate on a path; it is skipped']);
    expect(out).not.toContain('<animate');
  });

  it("keeps the caller's own decoration", () => {
    const out = serializeSmilAnimatedSvg([path('a')], clipOf({ 'a.opacity': [{ t: 0, value: 0 }, { t: 1000, value: 1 }] }), {
      decorate: { attrsOf: () => ({ 'data-x': '1' }), childrenOf: () => '<desc>d</desc>' },
    });
    expect(out).toMatch(/<path id="a" [^>]*data-x="1"[^>]*><desc>d<\/desc><animate /);
  });

  it('reads back as the clip it wrote, trim as the dash it lowered to', () => {
    const clip = clipOf({
      'a.opacity': [{ t: 0, value: 0 }, { t: 500, value: 1, easing: { bezier: [0.4, 0, 0.2, 1] } }, { t: 1000, value: 0.25 }],
      'b.trim.start': [{ t: 0, value: 0 }, { t: 1000, value: 0.5 }],
      'b.trim.end': [{ t: 0, value: 0.25 }, { t: 1000, value: 1 }],
      'c.opacity': [{ t: 0, value: 0 }, { t: 500, value: 0 }, { t: 500, value: 1 }, { t: 1000, value: 1 }],
    });
    const parsed = parseSvg(serializeSmilAnimatedSvg([path('a'), path('b'), path('c')], clip));
    const back = parsed.clip;
    const lowered = dashTracksOf(clip).clip;
    for (const target of ['a.opacity', 'b.stroke-dasharray', 'b.stroke-dashoffset']) {
      for (const t of [0, 250, 500, 1000]) {
        const want = at(trackIn(lowered, target), t);
        const got = at(trackIn(back, target), t);
        expect([target, t, got]).toEqual([target, t, Array.isArray(want) ? want.map((w: number) => expect.closeTo(w, 6)) : expect.closeTo(want as number, 6)]);
      }
    }
    const jump = trackIn(back, 'c.opacity');
    expect([at(jump, 499.99), at(jump, 500.01)]).toEqual([0, 1]);
    expect(parsed.warnings).toEqual([]);
  });

  it('blends path data of the same commands through an easing it expands, as SMIL blends it', () => {
    const warnings: string[] = [];
    const out = serializeSmilAnimatedSvg([path('a')], clipOf({
      'a.d': [{ t: 0, value: 'M0 0L10 0' }, { t: 1000, value: 'M0 0L30 0', easing: { steps: 2 } }],
    }), { onWarn: (m) => warnings.push(m) });
    expect(animateOf(out, 'd')).toMatchObject({ values: 'M0 0L10 0;M0 0L10 0;M0 0L20 0;M0 0L20 0;M0 0L30 0', keyTimes: '0;0.5;0.5;1;1' });
    expect(warnings).toEqual([]);
  });

  it('warns where it writes an easing between values it cannot blend as a linear tween', () => {
    const warnings: string[] = [];
    serializeSmilAnimatedSvg([path('a')], clipOf({ 'a.font-family': [{ t: 0, value: 'serif' }, { t: 1000, value: 'sans', easing: { steps: 4 } }] }), { onWarn: (m) => warnings.push(m) });
    expect(warnings.some((w) => w.includes('a.font-family') && w.includes('linear'))).toBe(true);
  });
});
