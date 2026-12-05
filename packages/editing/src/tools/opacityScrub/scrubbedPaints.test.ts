import { describe, it, expect } from 'vitest';
import { solid, solidStroke } from '@weasel-js/paint';
import type { Paint } from '@weasel-js/core';
import { brightestAlphaOf, scrubbedPaints } from './scrubbedPaints';

/** Opacity of the scrubbed fill / stroke paint, rounded to 3 places so the
 *  8-bit hex the fixtures are written in compares cleanly. */
function alphas(out: ReturnType<typeof scrubbedPaints>) {
  const round = (n: number) => Math.round(n * 1000) / 1000;
  return {
    fill: out.fill?.paint ? round(out.fill.paint.opacity ?? 1) : null,
    stroke: out.stroke?.paint ? round(out.stroke.paint.opacity ?? 1) : null,
  };
}

describe('scrubbedPaints', () => {
  it('scales both opacities by the same factor, preserving ratio', () => {
    // fill α=0.8, stroke α=0.4 → ratio 2:1
    // target brightest = 0.4 → factor 0.5 → fill α=0.4, stroke α=0.2
    const out = scrubbedPaints(
      { fill: { paint: solid('#ff0000cc') }, stroke: solidStroke('#00ff0066') }, // 0xcc≈0.8, 0x66≈0.4
      0.4,
    );
    expect(alphas(out)).toEqual({ fill: 0.4, stroke: 0.2 });
  });

  it('clamps target to [0, 1]', () => {
    const out = scrubbedPaints(
      { fill: { paint: solid('#ff0000ff') }, stroke: solidStroke('#00ff00ff') },
      1.5,
    );
    expect(alphas(out)).toEqual({ fill: 1, stroke: 1 });
  });

  it('handles target = 0', () => {
    const out = scrubbedPaints(
      { fill: { paint: solid('#ff0000ff') }, stroke: solidStroke('#00ff0080') },
      0,
    );
    expect(alphas(out)).toEqual({ fill: 0, stroke: 0 });
  });

  it('passes through an absent paint unchanged', () => {
    const out = scrubbedPaints({ fill: null, stroke: solidStroke('#000000ff') }, 0.5);
    expect(out.fill).toBeNull();
    expect(alphas(out).stroke).toBe(0.5);
  });

  it('gives each paint the target when both start at 0, so a transparent node can be raised', () => {
    const out = scrubbedPaints(
      { fill: { paint: solid('#ff000000') }, stroke: solidStroke('#00ff0000') },
      0.5,
    );
    expect(alphas(out)).toEqual({ fill: 0.5, stroke: 0.5 });
  });

  it('scales against a shared base, so a dimmer node keeps its ratio to the brightest', () => {
    // Base 1 is another node's fill; this one sits at 0.4 and drops by the same 5%.
    const out = scrubbedPaints({ fill: { paint: solid('#ff000066') }, stroke: null }, 0.95, 1);
    expect(alphas(out).fill).toBe(0.38);
  });

  it('raises a node that is transparent under a shared base of 0', () => {
    const out = scrubbedPaints({ fill: { paint: solid('#ff000000') }, stroke: null }, 0.2, 0);
    expect(alphas(out).fill).toBe(0.2);
  });

  it('scrubs a gradient fill, which the old hex-splicing form could not', () => {
    // The whole reason opacity lives on the paint: a gradient has no hex to
    // splice an alpha into, and used to pass through untouched.
    const gradient: Paint = {
      kind: 'linear-gradient',
      from: { x: 0, y: 0 }, to: { x: 1, y: 0 },
      stops: [{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#0000ff' }],
      opacity: 1,
    };
    const out = scrubbedPaints({ fill: { paint: gradient }, stroke: null }, 0.5);
    expect(out.fill).toEqual({ paint: { ...gradient, opacity: 0.5 } });
  });

  it('keeps the stroke geometry while scrubbing its paint', () => {
    const dashed = { paint: solid('#000000ff'), width: 4, dash: [2, 2] };
    const out = scrubbedPaints({ fill: null, stroke: dashed }, 0.25);
    expect(out.stroke).toEqual({ ...dashed, paint: { color: '#000000', opacity: 0.25 } });
  });

  it('counts a stroke that only carries markers as painting nothing', () => {
    const snapshot = { fill: { paint: solid('#ff000066') }, stroke: { width: 2, markerEnd: 'arrow' } } as never;
    expect(brightestAlphaOf(snapshot)).toBeCloseTo(0.4, 2);
    expect(alphas(scrubbedPaints(snapshot, 0.8)).fill).toBe(0.8);
  });
});
