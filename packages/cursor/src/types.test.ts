import { describe, expect, it } from 'vitest';
import { bakeCursor } from './bake';
import { placeCursorPath } from './mark';
import { haloFitsInBox, rotationFitsInBox } from './fit';
import type { CursorGlyph } from './types';

const glyph = (box: number, d: string): CursorGlyph => ({
  box,
  hotspot: [0, 0],
  paths: [{ role: 'ink', d }],
});

describe('haloFitsInBox', () => {
  it('accepts ink inset by more than half the halo stroke', () => {
    // Half of 2.6 is 1.3; this square sits 2 units off every edge.
    expect(haloFitsInBox(glyph(24, 'M 2 2 L 22 2 L 22 22 L 2 22 Z'))).toBe(true);
  });

  it('rejects ink whose halo would be clipped by the viewBox', () => {
    // Flush with the edge: the outer 1.3 units of halo fall outside the box.
    expect(haloFitsInBox(glyph(24, 'M 0 0 L 24 0 L 24 24 L 0 24 Z'))).toBe(false);
  });

  it('reads an arc by its radii, not by its flags', () => {
    // The naive version scraped every number out of `d`, so the rotation and
    // the two 0/1 flags read as coordinates and every arc failed at once.
    const disc = 'M 12 8.8 A 3.2 3.2 0 1 0 12 15.2 A 3.2 3.2 0 1 0 12 8.8 Z';
    expect(haloFitsInBox(glyph(24, disc))).toBe(true);
  });

  it('bounds an arc by its true extent, not just its endpoints', () => {
    // Endpoints sit at x=21 (inside), but the disc reaches x=24.2.
    const offRight = 'M 21 8.8 A 3.2 3.2 0 1 0 21 15.2 A 3.2 3.2 0 1 0 21 8.8 Z';
    expect(haloFitsInBox(glyph(24, offRight))).toBe(false);
  });

  it('refuses a relative command rather than mismeasuring it', () => {
    expect(() => haloFitsInBox(glyph(24, 'M 5 5 l 6 6 Z'))).toThrow(/relative/);
  });
});

describe('rotationFitsInBox', () => {
  it('measures an arc by its circle, not by the corners of its bounding square', () => {
    // A centered ring of radius 9 reaches 10.3 with its halo, inside the 12 of the inscribed circle at every angle.
    expect(rotationFitsInBox(glyph(24, 'M 12 3 A 9 9 0 1 0 12 21 A 9 9 0 1 0 12 3 Z'))).toBe(true);
    expect(rotationFitsInBox(glyph(24, 'M 12 1 A 11 11 0 1 0 12 23 A 11 11 0 1 0 12 1 Z'))).toBe(false);
  });
});

describe('the fit guards’ reach', () => {
  const stroked = (d: string, width: number): CursorGlyph => ({ box: 24, hotspot: [0, 0], paths: [{ role: 'stroke', d, width }] });

  it("hold a stroke's halo, half its own width past the halo's, inside the box", () => {
    // A 2.8-wide stroke's halo reaches 2.7 past its end, so an end at 1.5 is clipped by 1.2.
    expect(haloFitsInBox(stroked('M 1.5 12 L 12 12', 2.8))).toBe(false);
    expect(haloFitsInBox(stroked('M 2.7 12 L 12 12', 2.8))).toBe(true);
    expect(rotationFitsInBox(stroked('M 2.5 12 L 12 12', 2.8))).toBe(false);
    expect(rotationFitsInBox(stroked('M 2.7 12 L 12 12', 2.8))).toBe(true);
  });

  it('hold a detail, which has no halo, to its own half width', () => {
    const detail: CursorGlyph = { box: 24, hotspot: [0, 0], paths: [{ role: 'detail', d: 'M 0.5 12 L 12 12', width: 1 }] };
    expect(haloFitsInBox(detail)).toBe(true);
  });
});

describe('the fit guards’ arcs', () => {
  it('scale an arc too short for its chord up to half the chord, as SVG draws it', () => {
    // Drawn as a radius-10 half circle about (12, 8), whose circle reaches y = -2.
    expect(haloFitsInBox(glyph(24, 'M 2 8 A 1 1 0 0 1 22 8'))).toBe(false);
  });

  it('bound an arc with a zero radius as the line SVG draws it as', () => {
    // As a circle on its chord it would reach y = -4.
    expect(haloFitsInBox(glyph(24, 'M 4 4 A 0 0 0 0 1 20 4'))).toBe(true);
    expect(haloFitsInBox(glyph(24, 'M 4 4 A 0 5 0 0 1 20 4'))).toBe(true);
    expect(haloFitsInBox(glyph(24, 'M 4 4 A 0 0 0 0 1 24 4'))).toBe(false);
  });

  it('add nothing for an arc that ends where it starts, which SVG leaves out', () => {
    // As a circle about its point it would reach y = -5.
    expect(haloFitsInBox(glyph(24, 'M 4 4 A 9 9 0 0 1 4 4'))).toBe(true);
    expect(rotationFitsInBox(glyph(24, 'M 12 12 A 11 11 0 1 1 12 12'))).toBe(true);
  });

  it('measure no point for an arc SVG leaves out, until a segment that draws leaves it', () => {
    const triangle = 'M 10 10 L 14 10 L 12 14 Z';
    const turned: CursorGlyph = {
      box: 24, hotspot: [12, 12],
      paths: [{ role: 'ink', d: triangle }, { role: 'stroke', d: 'M 1 1 A 3 3 0 0 1 1 1', width: 2 }],
    };
    expect(haloFitsInBox(turned)).toBe(true);
    expect(rotationFitsInBox(turned)).toBe(true);
    // A later line, close or real arc draws from the point, so it is measured.
    for (const after of ['L 12 12', 'Z', 'A 3 3 0 0 1 4 4']) {
      expect(haloFitsInBox(glyph(24, `M 1 1 A 3 3 0 0 1 1 1 ${after}`))).toBe(false);
    }
    expect(haloFitsInBox(glyph(24, 'M 1 1 A 3 3 0 0 1 1 1 3 3 0 0 1 1 1'))).toBe(true);
  });

  it('start an arc after Z from the subpath start, where SVG puts the current point', () => {
    // From (12, 12) the arc is a small half circle; from the last vertex (12, 22.5) it would reach y = 24.3.
    expect(haloFitsInBox(glyph(24, 'M 12 12 L 12 22.5 Z A 1 1 0 0 1 2.5 12'))).toBe(true);
  });
});

describe('the fit guards’ paint', () => {
  // A centred triangle, and a zero-width detail that paints nothing reaching past where it could.
  const hidden = (d: string): CursorGlyph => ({
    box: 24, hotspot: [12, 12],
    paths: [{ role: 'ink', d: 'M 10 10 L 14 10 L 12 14 Z' }, { role: 'detail', d, width: 0 }],
  });

  it('measure nothing for a zero-width detail at a quarter turn', () => {
    const toCorner = hidden('M 12 12 L 24 24');
    expect(rotationFitsInBox(toCorner)).toBe(true);
    expect(() => bakeCursor(toCorner, { angle: Math.PI / 2 })).not.toThrow();
  });

  it('pad nothing for a zero-width detail past the box, so an upright bake at the cap still fits', () => {
    const past = hidden('M 12 12 L 25 12');
    expect(haloFitsInBox(past)).toBe(true);
    expect(decodeURIComponent(bakeCursor(past, { size: 128 }))).toContain('width="128"');
  });

  it('still measure a zero-width stroke, whose halo paints', () => {
    const halo: CursorGlyph = { box: 24, hotspot: [12, 12], paths: [{ role: 'stroke', d: 'M 12 12 L 23.5 12', width: 0 }] };
    expect(haloFitsInBox(halo)).toBe(false);
  });
});

describe('the fit guards’ dialect', () => {
  it('refuses an absolute command outside M, L, A and Z rather than skipping it', () => {
    // `H 23.5` reaches past the margin; read as pairs it visits no point at all.
    expect(() => haloFitsInBox(glyph(24, 'M 12 12 H 23.5 V 12 Z'))).toThrow(/'H'/);
    expect(() => haloFitsInBox(glyph(24, 'M 2 2 C 4 4 6 6 8 8 Z'))).toThrow(/'C'/);
  });

  it('refuses a command whose numbers are not whole points', () => {
    expect(() => haloFitsInBox(glyph(24, 'M 2 2 L 3 Z'))).toThrow(/whole points/);
  });

  it('refuses an elliptical arc, whose bounds a circle does not give', () => {
    expect(() => haloFitsInBox(glyph(24, 'M 2 12 A 100 0.1 0 0 1 2 14 Z'))).toThrow(/elliptical/);
  });

  it('reads a negative arc radius as its size, as SVG does, so a circle written with one is not elliptical', () => {
    const ring = 'M 12 4 A -8 8 0 1 0 12 20 A 8 -8 0 1 0 12 4 Z';
    expect(haloFitsInBox(glyph(24, ring))).toBe(true);
    expect(rotationFitsInBox(glyph(24, ring))).toBe(true);
    expect(() => haloFitsInBox(glyph(24, 'M 2 12 A -3 4 0 0 1 2 14 Z'))).toThrow(/elliptical/);
  });

  it('refuses an elliptical arc in every reader, an upright bake and a placed path included', () => {
    const d = 'M 8 12 A 4 2 0 0 1 16 12';
    const ellipse: CursorGlyph = { box: 24, hotspot: [12, 12], paths: [{ role: 'stroke', d, width: 2 }] };
    expect(() => bakeCursor(ellipse)).toThrow(/elliptical/);
    expect(() => placeCursorPath(d, 1, 0, 0)).toThrow(/elliptical/);
    // Its ends meeting draws nothing, but the path is still outside the dialect.
    expect(() => haloFitsInBox(glyph(24, 'M 8 12 A 4 2 0 0 1 8 12'))).toThrow(/elliptical/);
    // A later group is read too.
    expect(() => placeCursorPath('M 8 12 A 4 4 0 0 1 16 12 4 2 0 0 1 8 12', 1, 0, 0)).toThrow(/elliptical/);
  });

  it('takes an arc with a zero radius, which draws a line', () => {
    expect(() => bakeCursor(glyph(24, 'M 8 12 A 0 5 0 0 1 16 12'))).not.toThrow();
    expect(placeCursorPath('M 8 12 A 5 0 0 0 1 16 12', 1, 0, 0)).toContain('A');
  });
});

it('fits the painted sweep of a short arc on a large circle', () => {
  const arc = glyph(24, 'M 8 12 A 20 20 0 0 1 16 12');
  expect(haloFitsInBox(arc)).toBe(true);
  expect(rotationFitsInBox(arc)).toBe(true);
});

describe('a move that draws nothing', () => {
  const ink = (d: string): CursorGlyph => ({ box: 24, hotspot: [12, 12], paths: [{ role: 'ink', d }] });

  it('is no part of the paint the fit guards measure, unless something is drawn from it', () => {
    for (const d of ['M 0 0 M 10 10 L 14 10 L 12 14 Z', 'M 10 10 L 14 10 L 12 14 Z M 0 0']) {
      expect(haloFitsInBox(ink(d))).toBe(true);
      expect(rotationFitsInBox(ink(d))).toBe(true);
    }
    for (const d of ['M 0 0 Z M 10 10 L 14 10 Z', 'M 0 0 L 12 12', 'M 0 0 12 12']) expect(haloFitsInBox(ink(d))).toBe(false);
  });
});
