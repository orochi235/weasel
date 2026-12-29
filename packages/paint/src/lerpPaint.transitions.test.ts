import { expect, it } from 'vitest';
import { lerpPaint, lerpStroke } from './lerpPaint';
import type { GradientPaint, Stroke } from './paint';
import { colorSampler } from './ramp';

it('holds the whole gradient when a mixed ramp cannot read a shared stop', () => {
  const a: GradientPaint = { kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, stops: [{ offset: 0, color: 'var(--brand)' }, { offset: 1, color: 'white' }] };
  const b = { ...a, to: { x: 2, y: 0 }, stops: [a.stops[0]!, { ...a.stops[1]!, ease: { steps: 2 } }] };
  expect(lerpPaint(a, b, 0.25)).toBe(a);
  expect(lerpPaint(a, b, 0.5)).toBe(b);
});

it('keeps authored paint at either exact endpoint, including the visible end of a fade', () => {
  const solid = { color: 'rgb(12.5 0 0 / 0.5)' };
  const gradient: GradientPaint = { kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, stops: [{ offset: 0, color: solid.color }] };
  const other = { ...gradient, stops: [{ offset: 0, color: 'blue' }] };
  expect(lerpPaint(gradient, other, 0)).toBe(gradient);
  expect(lerpPaint(other, gradient, 1)).toBe(gradient);
  expect(lerpPaint(undefined, solid, 1)).toBe(solid);
  expect(lerpPaint(solid, undefined, 0)).toBe(solid);
});

it('mixes dash phases in matching units and keeps the nearer phase across a unit change', () => {
  const a: Stroke = { dash: [4, 4], dashOffset: 10 };
  const b: Stroke = { width: { px: 2 }, dash: [8, 8], dashOffset: 2 };
  expect(lerpStroke(a, b, 0.49)?.dashOffset).toBe(10);
  expect(lerpStroke(a, b, 0.5)?.dashOffset).toBe(2);
  expect(lerpStroke({ ...a, dashOffset: Number.NaN }, { ...a, dashOffset: 8 }, 0.5)?.dashOffset).toBe(4);
});

it.each(['rgb', 'oklab'] as const)('mixes gradient colors by effective alpha with a %s destination', (interpolate) => {
  const a: GradientPaint = { kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, stops: [{ offset: 0, color: 'blue' }, { offset: 1, color: 'blue' }] };
  const b = { ...a, interpolate, opacity: 0, stops: a.stops.map((stop) => ({ ...stop, color: 'red' })) };
  const c = { ...b, opacity: 1, stops: b.stops.map((stop) => ({ ...stop, color: '#ff000000' })) };
  for (const t of [0.2, 0.5, 0.8]) {
    const sample = (end: GradientPaint) => {
      const paint = lerpPaint(a, end, t) as GradientPaint;
      const [r, g, blue, alpha] = colorSampler(paint)(0.5);
      return [r, g, blue, alpha * (paint.opacity ?? 1)] as const;
    };
    const whole = sample(b), stops = sample(c);
    expect(whole.slice(0, 3)).toEqual(stops.slice(0, 3));
    expect(whole[3]).toBeCloseTo(stops[3], 2);
  }
});

it('opens and closes a hard stop using the visible span’s blend', () => {
  const wide: GradientPaint = { kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, interpolate: 'rgb', stops: [{ offset: 0.25, color: 'red' }, { offset: 0.75, color: 'blue' }] };
  const hard = { ...wide, interpolate: 'oklch' as const, hue: 'longer' as const, stops: wide.stops.map((stop) => ({ ...stop, offset: 0.5 })) };
  for (const [a, b] of [[hard, wide], [wide, hard]] as const) {
    const sample = colorSampler(lerpPaint(a, b, 0.5) as GradientPaint);
    for (const at of [0.4, 0.5, 0.6]) {
      const actual = sample(at), wanted = colorSampler(wide)(0.25 + (at - 0.375) * 2);
      for (const [i, channel] of actual.entries()) expect(Math.abs(channel - wanted[i]!)).toBeLessThan(0.01);
    }
  }
});
