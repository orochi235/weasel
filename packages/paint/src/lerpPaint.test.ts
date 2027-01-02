import { describe, expect, it } from 'vitest';
import { lerpFill, lerpPaint, lerpStroke } from './lerpPaint';
import { parseColor } from './color';
import { mixOklab } from './mix';
import type { GradientPaint, GradStop, Paint, Stroke } from './paint';
import type { PatternTransform } from './patternTransform';
import { BLENDS, brightStops, FAR_PLACES, HARD_PAIRS, HUGE_EASES, maxDiff, ROUGH_EASES, worstApart } from './pbt.fixture';
import { colorSampler, sampleColorRamp } from './ramp';

describe('lerpPaint between gradients with a transform', () => {
  const stops = [{ offset: 0, color: '#000000' }, { offset: 1, color: '#ffffff' }];
  const radial = (transform?: PatternTransform): GradientPaint => ({ kind: 'radial-gradient', center: { x: 0, y: 0 }, radius: 10, stops, ...(transform && { transform }) });
  const conic = (transform?: PatternTransform): GradientPaint => ({ kind: 'conic-gradient', center: { x: 0, y: 0 }, angle: 0, stops, ...(transform && { transform }) });
  const between = (a: GradientPaint, b: GradientPaint, t: number): PatternTransform => (lerpPaint(a, b, t) as { transform: PatternTransform }).transform;

  it('stretches a circle into an ellipse', () => {
    [2, 0, 0, 1].forEach((v, i) => expect(between(radial(), radial([3, 0, 0, 1]), 0.5)[i]).toBeCloseTo(v, 12));
  });

  it('never flattens an ellipse on its way to the same one turned half round or mirrored', () => {
    for (const same of [[-3, 0, 0, -1], [3, 0, 0, -1], [0, 1, -3, 0]] as const) {
      [3, 0, 0, 1].forEach((v, i) => expect(between(radial([3, 0, 0, 1]), radial(same), 0.5)[i]).toBeCloseTo(v, 12));
    }
  });

  it('turns a conic sweep rather than shrinking it', () => {
    const [a, b, c, d] = between(conic(), conic([0, 2, -1, 0]), 0.5);
    expect(Math.atan2(b, a)).toBeCloseTo(Math.PI / 4, 12);
    expect(Math.hypot(a, b)).toBeCloseTo(1.5, 12);
    expect(Math.hypot(c, d)).toBeCloseTo(1, 12);
  });

  it('holds none where neither end does', () => {
    expect(lerpPaint(radial(), radial(), 0.5)).not.toHaveProperty('transform');
  });
});

describe('lerpPaint', () => {
  it('blends stop for stop two gradients alike but for a field untyped data left null, or an easing holding a loop', () => {
    const looped: Record<string, unknown> = { steps: 2 };
    looped.self = looped;
    const ramp = (color: string, ease: unknown, fields: object) => ({
      kind: 'linear-gradient' as const, from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, stops: [{ offset: 0, color: '#000' }, { offset: 1, color, ease }], ...fields,
    }) as GradientPaint;
    const mixed = lerpPaint(ramp('#f00', { steps: 2 }, { interpolate: null }), ramp('#00f', looped, {}), 0.5) as GradientPaint;
    expect(mixed.stops).toHaveLength(2);
    const polar = lerpPaint(ramp('#f00', undefined, { interpolate: 'hsl', hue: 'none such' }), ramp('#00f', undefined, { interpolate: 'hsl' }), 0.5) as GradientPaint;
    expect(polar.stops).toHaveLength(2);
  });

  it('holds a color it cannot read until halfway, rather than throwing', () => {
    const a = { color: 'var(--accent)' }, b = { color: 'red' };
    expect(lerpPaint(a, b, 0.3)).toBe(a);
    expect(lerpPaint(a, b, 0.7)).toBe(b);
    const ramp = (color: string) => ({
      kind: 'linear-gradient' as const, from: { x: 0, y: 0 }, to: { x: 1, y: 0 },
      stops: [{ offset: 0, color: '#000' }, { offset: 1, color }],
    });
    const p = ramp('rgb(from red r g b)'), q = ramp('#fff');
    expect(lerpPaint(p, q, 0.3)).toBe(p);
    expect(lerpPaint(p, q, 0.7)).toBe(q);
  });

  it('is each end at 0 and 1', () => {
    expect(lerpPaint({ color: '#ff0000' }, { color: '#0000ff' }, 0)).toEqual({ color: '#ff0000' });
    expect(lerpPaint({ color: '#ff0000' }, { color: '#0000ff' }, 1)).toEqual({ color: '#0000ff' });
  });

  it('mixes through OKLab, not sRGB', () => {
    // An sRGB midpoint of red and lime is #808000, a dull olive; OKLab's is
    // lighter and yellower.
    const mid = lerpPaint({ color: '#ff0000' }, { color: '#00ff00' }, 0.5) as { color: string };
    expect(mid.color).not.toBe('#808000');
    const g = parseInt(mid.color.slice(3, 5), 16);
    expect(g).toBeGreaterThan(0x90);
  });

  it("turns a conic gradient's start angle the short way round", () => {
    const stops = [{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#0000ff' }];
    const conic = (angle: number) => ({ kind: 'conic-gradient' as const, center: { x: 0, y: 0 }, angle, stops });
    const mid = lerpPaint(conic(3), conic(-3), 0.5) as { angle: number };
    expect(Math.abs(Math.abs(mid.angle) - Math.PI)).toBeLessThan(1e-9);
    expect((lerpPaint(conic(6.2), conic(0.1), 1) as { angle: number }).angle).toBe(0.1);
    expect((lerpPaint(conic(6.2), conic(0.1), 0.5) as { angle: number }).angle).toBeCloseTo(6.2 + (0.1 + 2 * Math.PI - 6.2) / 2);
  });

  it('keeps the color of a fully transparent solid', () => {
    const clearRed = { color: '#ff0000', opacity: 0 };
    expect(lerpPaint(clearRed, clearRed, 0)).toEqual({ color: '#ff0000', opacity: 0 });
    expect(lerpPaint(undefined, { color: '#ff0000' }, 0)).toEqual({ color: '#ff0000', opacity: 0 });
    expect(lerpPaint({ color: '#ff0000' }, undefined, 1)).toEqual({ color: '#ff0000', opacity: 0 });
  });

  it('fades a paint of any kind against a missing side, and is it exactly at its own end', () => {
    const ramp: Paint = { kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, stops: [{ offset: 0, color: '#000' }, { offset: 1, color: '#fff' }], opacity: 0.5 };
    for (const paint of [ramp, { kind: 'hatch', color: '#000' }, { color: 'var(--accent)' }, { kind: 'thermal' } as unknown as Paint] satisfies Paint[]) {
      const alpha = paint.opacity ?? 1;
      expect(lerpPaint(undefined, paint, 0.25)).toEqual({ ...paint, opacity: alpha * 0.25 });
      expect(lerpPaint(paint, undefined, 0.25)).toEqual({ ...paint, opacity: alpha * 0.75 });
      expect(lerpPaint(undefined, paint, 1)).toBe(paint);
      expect(lerpPaint(paint, undefined, 0)).toBe(paint);
    }
  });

  it('fades a missing side in as transparent', () => {
    expect(lerpPaint(undefined, { color: '#0000ff' }, 0.5)).toEqual({ color: '#0000ff', opacity: 0.5 });
  });

  it('keeps a gradient stop\'s alpha as it interpolates', () => {
    const a = { kind: 'linear-gradient' as const, from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, stops: [{ offset: 0, color: '#ff000000' }, { offset: 1, color: '#ff0000' }] };
    const b = { ...a, stops: [{ offset: 0, color: '#ff000000' }, { offset: 1, color: '#0000ff80' }] };
    const at0 = lerpPaint(a, b, 0) as typeof a;
    expect(at0.stops.map((s) => s.color)).toEqual(['#ff000000', '#ff0000']);
    const at1 = lerpPaint(a, b, 1) as typeof a;
    expect(at1.stops.map((s) => s.color)).toEqual(['#ff000000', '#0000ff80']);
    const mid = lerpPaint(a, b, 0.5) as typeof a;
    expect(parseInt(mid.stops[1]!.color.slice(7, 9), 16)).toBeCloseTo(0xc0, -1);
  });

  it('interpolates two like gradients stop by stop', () => {
    const a = { kind: 'linear-gradient' as const, from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, stops: [{ offset: 0, color: '#000000' }, { offset: 1, color: '#000000' }] };
    const b = { ...a, to: { x: 3, y: 0 }, stops: [{ offset: 0, color: '#ffffff' }, { offset: 1, color: '#ffffff' }] };
    const mid = lerpPaint(a, b, 0.5) as typeof a;
    expect(mid.to).toEqual({ x: 2, y: 0 });
    expect(mid.stops[0]!.color).not.toBe('#000000');
  });

  it('moves smoothly between gradients that blend in different spaces', () => {
    const ramp = (interpolate: GradientPaint['interpolate'], end: string): GradientPaint => ({
      kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, interpolate,
      stops: [{ offset: 0, color: '#ff0000' }, { offset: 0.4, color: '#00ff00' }, { offset: 0.4, color: '#000000' }, { offset: 1, color: end }],
    });
    const farthest = (p: GradientPaint, q: GradientPaint): number => Math.max(...Array.from({ length: 101 }, (_, i) => {
      const [x, y] = [p, q].map((g) => parseColor(sampleColorRamp(g, i / 100)));
      return Math.max(...x!.map((v, c) => Math.abs(v - y![c]!)));
    }));
    for (const [from, to] of [['rgb', 'oklab'], [undefined, 'oklch'], ['oklch', 'oklab']] as const) {
      const a = ramp(from, '#ffffff'), b = ramp(to, '#0000ff80');
      const at = (t: number) => lerpPaint(a, b, t) as GradientPaint;
      expect(farthest(at(0.4999), at(0.5001))).toBeLessThan(0.01);
      // A channel leaves 0 steeply, so the first straight step beside a pure color sits off the curve.
      expect(farthest(a, at(1e-4))).toBeLessThan(0.1);
      expect(farthest(at(1 - 1e-4), b)).toBeLessThan(0.1);
      expect(at(0)).toEqual(a);
      expect(at(1)).toEqual(b);
    }
    expect((lerpPaint(ramp(undefined, '#fff'), ramp('rgb', '#000'), 0.5) as GradientPaint).stops).toHaveLength(4);
  });

  describe('two gradients blended in different ways', () => {
    const ramp = (extra: Partial<GradientPaint> = {}, ease?: GradStop['ease']) => ({
      kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, interpolate: 'oklch',
      stops: [{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#0000ff', ...(ease === undefined ? {} : { ease }) }], ...extra,
    }) as GradientPaint;

    it.each([
      ['hue', ramp(), ramp({ hue: 'longer' })],
      ['ease', ramp(), ramp({}, 'ease-in')],
      ['ease that steps last at its end', ramp({ interpolate: 'rgb' }), ramp({ interpolate: 'rgb' }, { steps: 2 })],
      ['bounce', ramp({ interpolate: 'rgb' }), ramp({ interpolate: 'rgb' }, 'easeOutBounce')],
      ['stepped ease', ramp({ interpolate: 'rgb' }), ramp({ interpolate: 'rgb' }, { steps: 5, jump: 'start' })],
      ['an ease that overshoots', ramp(), ramp({}, { linear: [0, [1.4, 0.3], [-0.4, 0.6], 1] })],
    ] as [string, GradientPaint, GradientPaint][])('samples both sides where they differ in %s', (_, a, b) => {
      const mid = lerpPaint(a, b, 0.5) as GradientPaint;
      expect(mid.interpolate).toBe('rgb');
      expect(mid.hue).toBeUndefined();
      expect(mid.stops.every((s) => s.ease === undefined)).toBe(true);
      const [from, to, got] = [a, b, mid].map(colorSampler);
      expect(worstApart(got!, (t) => mixOklab(from!(t), to!(t), 0.5), mid.stops.map((s) => s.offset))).toBeLessThanOrEqual(2);
      expect(lerpPaint(a, b, 0)).toEqual(a);
      expect(lerpPaint(a, b, 1)).toEqual(b);
    });

    const between = (a: GradientPaint, b: GradientPaint, t: number) => lerpPaint(a, b, t) as GradientPaint;
    /** How far `t` of the way from `a` to `b` is, at the most, from its two sides' colors mixed. */
    const strays = (a: GradientPaint, b: GradientPaint, t: number): number => {
      const mid = between(a, b, t), [from, to, got] = [a, b, mid].map(colorSampler);
      return worstApart(got!, (at) => mixOklab(from!(at), to!(at), 1 - t), mid.stops.map((s) => s.offset), 300);
    };
    const TIMES = [0.01, 0.16, 0.33, 0.5, 0.71, 0.86, 0.985];

    /** {@link strays}, but between two stops where the mix itself jumps: OKLab folds beside pure blue, at a place that
     *  moves with `t`, and a stop held in one place cannot stay on it. */
    const straysOffJumps = (a: GradientPaint, b: GradientPaint, t: number): number => {
      const mid = between(a, b, t), [from, to, got] = [a, b, mid].map(colorSampler);
      const want = (at: number) => mixOklab(from!(at), to!(at), 1 - t);
      return Math.max(...mid.stops.slice(1).map(({ offset: hi }, i) => {
        const lo = mid.stops[i]!.offset, within = (f: number) => lo + (hi - lo) * f;
        if (hi - lo < 2e-6) return 0;
        const worst = worstApart((f) => got!(within(f)), (f) => want(within(f)), [], 12);
        if (worst <= 2) return 0;
        const steps = Array.from({ length: 4001 }, (_, k) => want(within(Math.min(1 - 1e-7, Math.max(1e-7, k / 4000)))));
        return steps.some((c, k) => k > 0 && 255 * maxDiff(c, steps[k - 1]!) > worst / 3) ? 0 : worst;
      }));
    };

    // A hue going the longer way crosses so many edges of the gamut that where the mix turns moves with `t`, and stops that
    // keep their places miss some of it.
    it('is within 2 of 255 levels of both sides mixed at any time, where no hue goes the longer way around', () => {
      const over: string[] = [];
      for (const [i, p] of BLENDS.entries()) for (const [j, q] of BLENDS.entries()) {
        if (p.hue === 'longer' || q.hue === 'longer') continue;
        for (const [x, y] of HARD_PAIRS) for (const ease of i === j ? [...ROUGH_EASES, 'ease-in' as const, 'easeOutElastic' as const] : [undefined]) {
          const a = ramp({ ...p, stops: [{ offset: 0, color: x }, { offset: 1, color: y }] });
          const b = ramp({ ...q, stops: [{ offset: 0, color: x }, { offset: 1, color: y, ease }] });
          for (const t of TIMES) {
            const worst = straysOffJumps(a, b, t);
            if (worst > 2) over.push(`${worst.toFixed(2)} ${x} ${y} ${p.interpolate} ${p.hue} to ${q.interpolate} ${q.hue} ${JSON.stringify(ease)} at ${t}`);
          }
        }
      }
      expect(over).toEqual([]);
    }, 60_000);

    it('holds one count of stops, each in its place, the whole way across', () => {
      for (const ease of [...ROUGH_EASES, 'easeOutElastic' as const]) {
        const places = TIMES.map((t) => between(ramp(), ramp({ hue: 'longer' }, ease), t).stops.map((s) => s.offset));
        for (const at of places) expect(at).toEqual(places[0]);
      }
      const many = (interpolate: 'oklch' | 'rgb', seed: number) => ramp({ interpolate, stops: brightStops(12, seed) });
      expect(new Set(TIMES.map((t) => between(many('oklch', 1), many('rgb', 2), t).stops.length)).size).toBe(1);
    });

    it('moves each stop evenly between two ramps whose own stops sit apart', () => {
      const at = (offset: number, interpolate: 'oklch' | 'rgb') => ramp({ interpolate, stops: [{ offset: 0, color: '#f00' }, { offset, color: '#0f0' }, { offset: 1, color: '#00f' }] });
      const [early, mid, late] = [0.2, 0.5, 0.8].map((t) => between(at(0.2, 'oklch'), at(0.6, 'rgb'), t).stops);
      mid!.forEach((s, i) => expect(s.offset).toBeCloseTo((early![i]!.offset + late![i]!.offset) / 2, 12));
    });

    it('reads a paint edited in place as it now is', () => {
      const a = ramp(), b = ramp({ hue: 'longer' }) as GradientPaint & { stops: GradStop[] };
      between(a, b, 0.5);
      b.stops[1]!.color = '#00ff00';
      expect(between(a, b, 0.5)).toEqual(between(ramp(), ramp({ hue: 'longer', stops: [{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#00ff00' }] }), 0.5));
      expect(between(a, b, 0.5).stops.at(-1)!.color).not.toBe('#0000ff');
    });

    it('keeps a step hard from both sides, whichever ramp steps', () => {
      const rgb = { interpolate: 'rgb' } as const, plain = ramp(rgb), stepped = ramp(rgb, { steps: 4 });
      for (const [a, b] of [[plain, stepped], [stepped, plain]] as const) {
        const at = colorSampler(between(a, b, 0.5));
        for (const step of [0.25, 0.5, 0.75]) expect(at(step - 1e-6)[0] - at(step + 1e-6)[0]).toBeGreaterThan(0.05);
        expect(at(0.3)[0] - at(0.3001)[0]).toBeLessThan(0.01);
      }
    });

    it('stays small, and finite, for stops however far past the ends and easings of any size', () => {
      for (const [from, to] of FAR_PLACES) for (const ease of ['ease-in', { steps: 3 }] as const) {
        const far = (eased?: GradStop['ease']) => ramp({ stops: [{ offset: from, color: '#f00' }, { offset: to, color: '#00f', ...(eased && { ease: eased }) }] });
        const { stops } = between(far(), far(ease), 0.5);
        expect(stops.length).toBeLessThan(300);
        expect(stops.every((s) => Number.isFinite(s.offset))).toBe(true);
      }
      for (const ease of HUGE_EASES) expect(strays(ramp({ interpolate: 'oklab' }), ramp({ interpolate: 'oklab' }, ease), 0.5)).toBeLessThanOrEqual(2);
    });

    it('holds one ceiling on stops for a pair, however far its easings overshoot', () => {
      const eases: GradStop['ease'][] = [...HUGE_EASES, { bezier: [0.5, 1000, 0.5, 1] }];
      const pairs = BLENDS.flatMap((p, i) => eases.flatMap((ease, k) => {
        const other = BLENDS[(i + k + 1) % BLENDS.length]!, next = eases[(k + 1) % eases.length];
        return [[ramp(p, ease), ramp(p)], [ramp(p, ease), ramp(p, next)], [ramp(p, ease), ramp(other, next)]] as const;
      }));
      for (const [a, b] of pairs) {
        for (const t of [0.5, 0.97]) {
          const { stops } = between(a, b, t);
          expect(stops.length).toBeLessThan(1200);
          expect(stops.every((s) => Number.isFinite(s.offset) && /^#[0-9a-f]{6,8}$/.test(s.color))).toBe(true);
        }
      }
    }, 60_000);

    it('keeps every stop and every step of a pair with more of them than the ceiling, and adds nothing else', () => {
      const steps = 100, count = 21;
      const stepped = (interpolate: 'rgb' | 'oklab') => ramp({ interpolate, stops: Array.from({ length: count }, (_, i) =>
        ({ offset: i / (count - 1), color: i % 2 ? '#ffffff' : '#000000', ...(i > 0 && { ease: { steps } }) })) });
      const { stops } = between(stepped('rgb'), stepped('oklab'), 0.5);
      const jumps = stops.filter((s, i) => i > 0 && stops[i - 1]!.offset === s.offset && stops[i - 1]!.color !== s.color);
      expect(jumps.length).toBeGreaterThanOrEqual((count - 1) * (steps - 1));
      expect(stops.length).toBeLessThanOrEqual(2 * (count - 1) * (steps - 1) + 2 * count);
      const many = (interpolate: 'rgb' | 'oklch') => ramp({ interpolate, stops: brightStops(3000, 3) });
      const mid = between(many('rgb'), many('oklch'), 0.5).stops;
      // Beside pure blue the way through OKLCh jumps to a stop's color, so some have a second stop at one place.
      expect(new Set(mid.map((s) => s.offset.toFixed(6))).size).toBe(3000);
      expect(mid.length).toBeLessThan(3100);
    });

    it('is right at every place a canvas reads, for two ramps of so many stops that they meet the ceiling', () => {
      const a = ramp({ interpolate: 'rgb', stops: brightStops(24, 1) }), b = ramp({ interpolate: 'oklch', stops: brightStops(24, 2).map((s) => ({ ...s, ease: 'easeInOutBounce' as const })) });
      const mid = between(a, b, 0.5), [from, to, got] = [a, b, mid].map(colorSampler);
      expect(mid.stops.length).toBeGreaterThan(900);
      expect(mid.stops.length).toBeLessThan(1200);
      const off = Array.from({ length: 256 }, (_, i) => i / 255).filter((t) => 255 * maxDiff(got!(t), mixOklab(from!(t), to!(t), 0.5)) > 2);
      expect(off).toEqual([]);
    });

    /** The most the middle of `a` and `b` is off their mix, in levels, at the 256 places a canvas reads. */
    const farthestRead = (a: GradientPaint, b: GradientPaint): number => {
      const [from, to, got] = [a, b, between(a, b, 0.5)].map(colorSampler);
      return 255 * Math.max(...Array.from({ length: 256 }, (_, i) => maxDiff(got!(i / 255), mixOklab(from!(i / 255), to!(i / 255), 0.5))));
    };

    it('keeps to the ceiling, and its places, where every way of many runs too steep to follow', () => {
      const steep = (interpolate: 'rgb' | 'oklab', seed: number) => ramp({ interpolate, stops: brightStops(520, seed).map((s) => ({ ...s, ease: { bezier: [0.5, -1e4, 0.5, 1e4] } as const })) });
      const a = steep('rgb', 1), b = steep('oklab', 2);
      expect(between(a, b, 0.5).stops.length).toBeLessThan(1020 + 2 * 520);
      expect(farthestRead(a, b)).toBeLessThan(1);
    });

    it('follows steps too small to see, however many larger ones there are', () => {
      const eased = (interpolate: 'rgb' | 'oklab', count: number, seed: number, ease: GradStop['ease']) =>
        ramp({ interpolate, stops: brightStops(count, seed, 0).map((s) => ({ ...s, ease })) });
      for (const [count, steps] of [[16, 100], [12, 128], [24, 128]] as const) for (const seed of [1, 2, 3]) {
        const a = eased('rgb', count, seed, { steps }), b = eased('oklab', count, seed + 100, { steps });
        expect(farthestRead(a, b), `${count} stops of ${steps} steps, seed ${seed}`).toBeLessThan(1);
        expect(between(a, b, 0.5).stops.length).toBeLessThanOrEqual(2 * (count - 1) * steps + count);
      }
    });

    it('follows small steps past a crowd of stops that meets the ceiling by itself', () => {
      const crowd = brightStops(1100, 5).map((s) => ({ ...s, offset: s.offset / 1000 }));
      const stairs = (interpolate: 'rgb' | 'oklab', end: string) => ramp({ interpolate, stops: [...crowd, { offset: 0.002, color: '#506070' }, { offset: 1, color: end, ease: { steps: 100 } }] });
      const a = stairs('rgb', '#a08060'), b = stairs('oklab', '#6a9a5a');
      expect(farthestRead(a, b)).toBeLessThan(1);
    });

    it('keeps the last place it samples where an easing turns a hair before its end', () => {
      const turns = Array.from({ length: 120 }, (_, i) => (i % 2 ? 1.5 : -0.5));
      const saw = (interpolate: 'rgb' | 'oklab', seed: number) =>
        ramp({ interpolate, stops: brightStops(24, seed).map((s) => ({ ...s, ease: { linear: [...turns, [0.999, 1 - 2e-9], 1] } as GradStop['ease'] })) });
      expect(farthestRead(saw('rgb', 1), saw('oklab', 101))).toBeLessThan(1);
    });

    it('holds a hue still between two shades of one, though it goes the longer way around', () => {
      for (const interpolate of ['hsl', 'oklch'] as const) for (const [from, to] of [['#ff0000', '#800000'], ['#0000ff', '#000080']] as const) {
        const stops = [{ offset: 0, color: from }, { offset: 1, color: to }], rgb = ramp({ interpolate: 'rgb', stops });
        expect(between(ramp({ interpolate, hue: 'longer', stops }), rgb, 0.25).stops).toEqual(between(ramp({ interpolate, stops }), rgb, 0.25).stops);
      }
    });

    it('carries space, hue, and ease through where both sides share them', () => {
      const steps = () => ({ steps: 3 });
      const a = ramp({ hue: 'longer' }, steps()), b = ramp({ hue: 'longer', to: { x: 3, y: 0 } }, steps());
      expect(lerpPaint(a, b, 0.5)).toEqual(ramp({ hue: 'longer', to: { x: 2, y: 0 } }, steps()));
    });

    it('reads a hue direction only in a space that has one, and an unset one as shorter', () => {
      expect((lerpPaint(ramp(), ramp({ hue: 'shorter' }), 0.5) as GradientPaint).stops).toHaveLength(2);
      const rgb = { interpolate: 'rgb' } as const;
      expect((lerpPaint(ramp(rgb), ramp({ ...rgb, hue: 'longer' }), 0.5) as GradientPaint).stops).toHaveLength(2);
    });
  });

  it('spreads stops whose offset is not finite, as a ramp does, before pairing them', () => {
    const at = (offsets: number[], interpolate?: GradientPaint['interpolate']): GradientPaint => ({
      kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, interpolate,
      stops: ['#ff0000', '#00ff00', '#0000ff'].map((color, i) => ({ offset: offsets[i]!, color })),
    });
    const spread = at([0.8, Number.NaN, Number.NaN]), placed = at([0.8, 0.9, 1]), other = at([0, 0.5, 1]);
    expect(lerpPaint(spread, other, 0)).toBe(spread);
    expect(colorSampler(spread)(0.9)).toEqual(colorSampler(placed)(0.9));
    for (const t of [0.25, 0.5, 1]) {
      const got = lerpPaint(spread, other, t) as GradientPaint, want = lerpPaint(placed, other, t) as GradientPaint;
      expect(got.stops.map((s) => s.color)).toEqual(want.stops.map((s) => s.color));
      got.stops.forEach((s, i) => expect(s.offset).toBeCloseTo(want.stops[i]!.offset, 12));
      const mixed = lerpPaint(spread, at([0, 0.5, 1], 'oklab'), t) as GradientPaint;
      expect(mixed.stops.every((s) => Number.isFinite(s.offset))).toBe(true);
    }
  });

  it('pairs stops by offset, whatever order each list holds them in', () => {
    const a = { kind: 'linear-gradient' as const, from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, stops: [{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#0000ff' }] };
    const b = { ...a, stops: [a.stops[1], a.stops[0]] };
    const mid = lerpPaint(a, b, 0.5) as typeof a;
    expect(mid.stops).toEqual([{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#0000ff' }]);
  });

  it('switches halfway between unlike paints', () => {
    const hatch = { kind: 'hatch' as const, color: '#000' };
    expect(lerpPaint(hatch, { color: '#fff' }, 0.4)).toBe(hatch);
  });
});

describe('lerpFill and lerpStroke', () => {
  it('keeps a fill that neither side has absent', () => {
    expect(lerpFill(null, null, 0.7)).toBeNull();
  });

  it('interpolates stroke width, and thins a missing stroke from zero', () => {
    expect(lerpStroke({ width: 2, cap: 'round' }, { width: 6 }, 0.25)).toEqual({ width: 3, cap: 'round' });
    expect(lerpStroke(null, { width: 4, paint: { color: '#000000' } }, 0.5)).toMatchObject({ width: 2 });
  });

  it('thins every width of a stroke against a missing side', () => {
    const drawing = { d: 'M0 0L-1 1L-1 -1Z', fill: { color: 'red' } };
    const stroke: Stroke = {
      paint: { color: '#000000' }, width: 8, vertexWidths: [4, { left: 2, right: 4 }], dash: [4, 4], dashOffset: 2,
      markerStart: 'arrow', markerMid: { key: 'dot', size: { px: 4 } }, markerEnd: { key: 'tip', size: 10, drawing },
    };
    const quarter = {
      ...stroke, paint: { color: '#000000', opacity: 0.25 }, width: 2, vertexWidths: [1, { left: 0.5, right: 1 }],
      markerStart: { key: 'arrow', opacity: 0.25 },
      markerMid: { key: 'dot', size: { px: 1 }, opacity: 0.25 }, markerEnd: { key: 'tip', size: 2.5, opacity: 0.25, drawing },
    };
    expect(lerpStroke(null, stroke, 0.25)).toEqual(quarter);
    expect(lerpStroke(stroke, undefined, 0.75)).toEqual(quarter);
    expect(lerpStroke(null, stroke, 1)).toEqual(stroke);
    expect(lerpStroke(stroke, null, 0)).toEqual(stroke);
  });

  it('slides a dash offset, from none as zero', () => {
    expect(lerpStroke({ width: 1, dash: [4, 4], dashOffset: 2 }, { width: 1, dash: [4, 4], dashOffset: 6 }, 0.25))
      .toEqual({ width: 1, dash: [4, 4], dashOffset: 3 });
    expect(lerpStroke({ width: 1, dash: [4, 4] }, { width: 1, dash: [4, 4], dashOffset: 8 }, 0.5)?.dashOffset).toBe(4);
  });
});

describe('lerpStroke per-anchor arrays', () => {
  const s = (vertexWidths: Stroke['vertexWidths'], vertexColors?: number[]): Stroke => ({ paint: { color: '#000' }, width: 2, vertexWidths, ...(vertexColors ? { vertexColors } : {}) });

  it('keeps them at either end', () => {
    const a = s([1, 8, 1], [1, 0, 0, 1, 0, 0, 1, 1]);
    expect(lerpStroke(a, a, 0)).toMatchObject({ vertexWidths: [1, 8, 1], vertexColors: [1, 0, 0, 1, 0, 0, 1, 1] });
    expect(lerpStroke(a, a, 1)).toMatchObject({ vertexWidths: [1, 8, 1] });
  });

  it('interpolates arrays of one length, reading a missing entry as the width', () => {
    const mid = lerpStroke(s([2, 8, { left: 1, right: 3 }], [0, 0, 0, 1]), s([4, undefined as unknown as number, 2], [1, 1, 1, 1]), 0.5)!;
    expect(mid.vertexWidths).toEqual([3, 5, { left: 1, right: 2 }]);
    expect(mid.vertexColors).toEqual([0.5, 0.5, 0.5, 1]);
  });

  it('keeps a missing entry on a screen-pixel stroke missing, so it follows the zoom', () => {
    const px = (vertexWidths: Stroke['vertexWidths']): Stroke => ({ paint: { color: '#000' }, width: { px: 4 }, vertexWidths });
    const gap = undefined as unknown as number;
    expect(lerpStroke(px([2, gap]), px([6, gap]), 0)!.vertexWidths).toEqual([2, gap]);
    expect(lerpStroke(px([2, gap]), px([6, gap]), 0.5)!.vertexWidths).toEqual([4, gap]);
    expect(lerpStroke(px([2, gap]), px([6, 8]), 0.25)!.vertexWidths).toEqual([3, gap]);
    expect(lerpStroke(px([2, gap]), px([6, 8]), 0.75)!.vertexWidths).toEqual([5, 8]);
  });

  it("takes the nearer side's array when the lengths differ", () => {
    expect(lerpStroke(s([1, 2]), s([3, 4, 5]), 0.25)!.vertexWidths).toEqual([1, 2]);
    expect(lerpStroke(s([1, 2]), s(undefined), 0.75)!.vertexWidths).toBeUndefined();
  });
});
