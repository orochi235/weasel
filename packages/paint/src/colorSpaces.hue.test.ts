import { describe, expect, it } from 'vitest';
import { parseColor } from './color';
import { interpolateSrgb, lerpOklch } from './colorSpaces';
import { lerpHueDeg } from './hue';

const PI = Math.PI;
const TWO_PI = 2 * PI;

/** The hue step `lerpOklch` used before it was closed-form: the reference for finite inputs. */
function loopArc(dh: number): number {
  while (dh > PI) dh -= TWO_PI;
  while (dh < -PI) dh += TWO_PI;
  return dh;
}

/** The hue `lerpOklch` lands on at `t` from hue `h1` to `h2`, both endpoints chromatic. */
const hueAt = (h1: number, h2: number, t: number): number => lerpOklch([0.5, 0.1, h1], [0.5, 0.1, h2], t)[2];

describe('lerpOklch hue', () => {
  it('matches the old loop away from half turns for hues atan2 can produce', () => {
    const hues: number[] = [PI, -PI, 0, -0];
    for (let i = 0; i <= 400; i++) hues.push(-PI + (i * TWO_PI) / 400 + 1e-13 * Math.sin(i));
    for (const h1 of hues) {
      for (const h2 of [h1 + PI, h1 - PI, ...hues.slice(0, 60)]) {
        const arc = loopArc(h2 - h1);
        if (Math.abs(arc) !== PI) expect(Object.is(hueAt(h1, h2, 1), h1 + arc)).toBe(true);
      }
    }
  });

  it('resolves the sign of a half turn in the positive hue range', () => {
    expect(hueAt(0, PI, 0.5)).toBe(PI / 2);
    expect(hueAt(0, -PI, 0.5)).toBe(PI / 2);
    expect(hueAt(-PI, 2 * PI, 1)).toBe(-2 * PI);
    expect(hueAt(PI, -2 * PI, 1)).toBe(0);
  });

  it('wraps a delta past a whole turn the shorter way', () => {
    expect(hueAt(0, 5 * PI / 2, 1)).toBeCloseTo(PI / 2, 12);
    expect(hueAt(0, -5 * PI / 2, 1)).toBeCloseTo(-PI / 2, 12);
  });

  it('returns NaN promptly for an infinite or NaN hue instead of hanging', () => {
    const start = performance.now();
    expect(hueAt(0, Infinity, 0.5)).toBeNaN();
    expect(hueAt(0, -Infinity, 0.5)).toBeNaN();
    expect(hueAt(Infinity, 0, 0.5)).toBeNaN();
    expect(hueAt(0, Number.NaN, 0.5)).toBeNaN();
    expect(performance.now() - start).toBeLessThan(100);
  }, 1000);
});

describe('lerpHueDeg', () => {
  it('takes the shorter arc across 0, and keeps the sign of a half turn, as CSS does', () => {
    expect(lerpHueDeg(350, 10, 0.5)).toBeCloseTo(0);
    expect(lerpHueDeg(0, 180, 0.5)).toBeCloseTo(90);
    expect(lerpHueDeg(180, 0, 0.5)).toBeCloseTo(90);
    expect(lerpHueDeg(270, 90, 0.5)).toBeCloseTo(180);
  });

  it('goes the long way round under longer, keeping the sign of a half turn', () => {
    expect(lerpHueDeg(0, 90, 0.5, 'longer')).toBeCloseTo(225);
    expect(lerpHueDeg(0, 180, 0.5, 'longer')).toBeCloseTo(90);
    expect(lerpHueDeg(180, 0, 0.5, 'longer')).toBeCloseTo(90);
  });

  it('holds two hues a rounding error apart still under longer, across 0 too, and no two farther apart', () => {
    const [a, b] = [264.0520206380550, 264.0520206380551];
    for (const [h1, h2] of [[a, b], [b, a], [1e-13, 360 - 1e-13], [360 - 1e-13, 1e-13], [-1e-7, 1e-7], [30, 750]] as const) {
      for (const t of [0.25, 0.5, 1]) expect(Math.abs(((lerpHueDeg(h1, h2, t, 'longer') - h1 + 540) % 360) - 180), `${h1} to ${h2}`).toBeLessThan(1e-6);
    }
    expect(lerpHueDeg(10, 10.001, 0.5, 'longer')).toBeCloseTo(190.0005, 6);
    expect(lerpHueDeg(359.9995, 0.0005, 0.5, 'longer')).toBeCloseTo(180, 6);
  });

  it('agrees with lerpOklch on a half turn', () => {
    const deg = (r: number) => (((r * 180) / PI) % 360 + 360) % 360;
    expect(lerpHueDeg(180, 0, 0.5)).toBeCloseTo(deg(hueAt(PI, 0, 0.5)));
    expect(lerpHueDeg(0, 180, 0.5)).toBeCloseTo(deg(hueAt(0, PI, 0.5)));
    expect(lerpHueDeg(-90, 90, 0.5)).toBeCloseTo(deg(hueAt(-PI / 2, PI / 2, 0.5)));
    expect(lerpHueDeg(90, -90, 0.5)).toBeCloseTo(deg(hueAt(PI / 2, -PI / 2, 0.5)));
  });
});

it('keeps the hue of a faint HSL tint and borrows hue for grays', () => {
  const red = [1, 0, 0] as const;
  const [redChannel, greenChannel, blueChannel] = parseColor('hsl(120 0.005% 50%)');
  const tint = [redChannel, greenChannel, blueChannel] as const;
  const [, green, blue] = interpolateSrgb(tint, red, 0.5, 'hsl', 'longer');
  expect(blue).toBeGreaterThan(green);
  const [r0, g0, b0] = parseColor('oklab(0.5 0 0)');
  for (const gray of [[0, 0, 0], [1, 1, 1], [r0, g0, b0]] as const) {
    const [r, g, b] = interpolateSrgb(gray, red, 0.5, 'hsl', 'longer');
    expect(r).toBeGreaterThan(g);
    expect(g).toBeCloseTo(b, 12);
  }
});
