import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { SHAPES } from './index';
import { withDefaults } from './params';
import { BADGE_SHAPES } from '../catalog';

describe('withDefaults', () => {
  it('keeps the default for a key set to undefined', () => {
    expect(withDefaults({ a: 1, b: 2 }, { a: undefined, b: 3 })).toEqual({ a: 1, b: 3 });
  });
});

describe('a shape param set to undefined', () => {
  for (const name of BADGE_SHAPES) {
    const m = SHAPES[name];
    const defaults = m.defaults as Record<string, unknown> | undefined;
    if (!defaults || Object.keys(defaults).length === 0) continue;
    const unset = Object.fromEntries(Object.keys(defaults).map((k) => [k, undefined]));
    it(`${name} draws what its defaults draw`, () => {
      if (m.compose) {
        expect(m.compose(unset as never)).toEqual(m.compose(defaults as never));
      }
      if (m.Component) {
        const C = m.Component;
        const draw = (params: unknown) => render(
          <svg viewBox="0 0 100 100"><C variant="solid" focused params={params as never} phase={0} /></svg>,
        ).container.innerHTML.replace(/_r_[\w]+_|«r\w+»|:r\w+:/g, '');
        expect(draw(unset)).toBe(draw(defaults));
      }
    });
  }
});

describe('a house badge', () => {
  it('keeps its peak inside the box', () => {
    const peak = (params: Record<string, number>) =>
      (SHAPES.house.compose!(params).baseParams as { vertices: [number, number][] }).vertices[0];
    expect(peak({ peakHeight: 100 })).toEqual([50, 0]);
    expect(peak({ eaveY: 60, peakHeight: 1000 })).toEqual([50, 0]);
  });

  const verts = (params: Record<string, number>) =>
    (SHAPES.house.compose!(params).baseParams as { vertices: [number, number][] }).vertices;

  it('retraces no edge with a flat roof, overhang or not', () => {
    const flat = verts({ peakHeight: 0, roofOverhang: 10 });
    // An edge retraced runs back along the one before it: their directions are opposite.
    for (let i = 0; i < flat.length; i++) {
      const [a, b, c] = [flat[i], flat[(i + 1) % flat.length], flat[(i + 2) % flat.length]];
      const u = [b[0] - a[0], b[1] - a[1]];
      const v = [c[0] - b[0], c[1] - b[1]];
      const cross = u[0] * v[1] - u[1] * v[0];
      const dot = u[0] * v[0] + u[1] * v[1];
      expect(cross === 0 && dot < 0).toBe(false);
    }
    expect(flat).toEqual(verts({ peakHeight: 0, roofOverhang: 0 }));
  });
});

describe('a repeat count', () => {
  const pathOf = (name: 'sparkler' | 'starburst' | 'receipt', params: Record<string, number>) => {
    const C = SHAPES[name].Component!;
    const { container } = render(
      <svg viewBox="0 0 100 100"><C variant="solid" focused={false} params={params as never} phase={0} /></svg>,
    );
    return container.querySelector('path')!.getAttribute('d')!;
  };
  const vertices = (d: string) => (d.match(/[ML] /g) ?? []).length;

  for (const name of ['sparkler', 'starburst'] as const) {
    it(`${name} draws at least three points from zero or a negative count`, () => {
      expect(vertices(pathOf(name, { points: 0 }))).toBe(6);
      expect(vertices(pathOf(name, { points: -4 }))).toBe(6);
    });
    it(`${name} draws whole points from a fractional count`, () => {
      expect(vertices(pathOf(name, { points: 2.5 }))).toBe(6);
      expect(vertices(pathOf(name, { points: 5.9 }))).toBe(10);
    });
  }
  it('beavis takes its spike count through the same bounds', () => {
    const count = (points: number) => (SHAPES.beavis.compose!({ points }).effects![0].params as { count: number }).count;
    expect(count(5.9)).toBe(5);
  });
  it('beavis hands its cornerRadius to the base as CSS px', () => {
    expect(SHAPES.beavis.compose!({ cornerRadius: 9 }).baseParams).toEqual({ radius: 9 });
  });
  it('receipt keeps its two tears from crossing', () => {
    const xs = (d: string) => [...d.matchAll(/L ([\d.]+) ([\d.]+)/g)].map((m) => Number(m[1]));
    const d = pathOf('receipt', { tearDepth: 1000 });
    const half = d.indexOf('L 0 100');
    expect(Math.min(...xs(d.slice(0, half)))).toBeGreaterThan(50);
    expect(Math.max(...xs(d.slice(half)))).toBeLessThan(50);
  });
});
