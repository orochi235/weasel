import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { chromaAt, type ChromaCurve } from '@weasel-js/paint';
import { effectiveCurve, PerceptualColorSlidersDemo, plottedPoints } from '../PerceptualColorSlidersDemo';

/** The chroma the diagram's polyline through B, P, and T draws at `L`. */
function plottedAt(L: number, curve: ChromaCurve): number {
  const pts = plottedPoints(curve);
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if (L <= b.L && b.L > a.L) return a.C + ((b.C - a.C) * (L - a.L)) / (b.L - a.L);
  }
  return pts.at(-1)!.C;
}

const sliders = () => screen.getAllByRole('slider');
const value = (el: Element) => Number(el.getAttribute('aria-valuenow'));

describe('PerceptualColorSlidersDemo', () => {
  it('keeps the L range ordered when a tighter bounds mode clamps it', () => {
    render(<PerceptualColorSlidersDemo />);
    fireEvent.click(screen.getByText('unconstrained'));
    const [, dark, light] = sliders();
    fireEvent.keyDown(dark, { key: 'Home' });
    fireEvent.keyDown(light, { key: 'Home' });
    fireEvent.click(screen.getByText('conservative'));
    const [, d, l] = sliders();
    expect(value(d)).toBeLessThanOrEqual(value(l));
  });


  it('leaves a neighboring index thumb alone while one is dragged toward it', () => {
    render(<PerceptualColorSlidersDemo />);
    const band = sliders().slice(-11);
    const held = band[6], neighbor = band[7];
    expect([value(held), value(neighbor)]).toEqual([500, 600]);
    const track = held.parentElement!;
    track.getBoundingClientRect = () => ({ x: 0, y: 0, left: 0, top: 0, width: 1000, height: 24, right: 1000, bottom: 24, toJSON: () => ({}) });
    fireEvent.pointerDown(held, { clientX: 500, clientY: 12, pointerId: 1, button: 0 });
    fireEvent.pointerMove(document, { clientX: 650, clientY: 12, pointerId: 1 });
    expect(value(sliders().slice(-11)[7])).toBe(600);
    fireEvent.pointerUp(document, { clientX: 650, clientY: 12, pointerId: 1 });
  });

  it('plots the curve the ramp samples, at and just inside each end, wherever the peak lands', () => {
    const chroma = { cTop: 0.04, cPeak: 0.16, cBot: 0.08 };
    const eps = 1e-6;
    for (const lRange of [[0.16, 0.97], [0.16, 0.6], [0.7, 0.97], [0.16, 0.65], [0.65, 0.97], [0.4, 0.4]] as [number, number][]) {
      const curve = effectiveCurve(lRange, chroma);
      for (const p of plottedPoints(curve)) expect(p.C, `${lRange} ${p.label}`).toBe(chromaAt(p.L, curve));
      const [lo, hi] = lRange;
      for (const L of [lo, lo + eps, hi - eps, hi].filter((l) => l >= lo && l <= hi)) {
        expect(plottedAt(L, curve), `${lRange} at ${L}`).toBeCloseTo(chromaAt(L, curve), 4);
      }
    }
  });

  it('keeps the stored peak, so it returns when the range holds it again', () => {
    const chroma = { cTop: 0.04, cPeak: 0.16, cBot: 0.08 };
    expect(effectiveCurve([0.16, 0.6], chroma)).toMatchObject({ midL: 0.6, cPeak: 0.04 });
    expect(effectiveCurve([0.7, 0.97], chroma)).toMatchObject({ midL: 0.7, cPeak: 0.08 });
    expect(effectiveCurve([0.4, 0.4], chroma)).toMatchObject({ cBot: 0.08, cPeak: 0.08, cTop: 0.08 });
    expect(effectiveCurve([0.16, 0.97], chroma)).toMatchObject({ midL: 0.65, cPeak: 0.16 });
  });
});
