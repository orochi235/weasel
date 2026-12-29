import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import type { CSSProperties, ReactElement } from 'react';
import { paintGradientTrack } from './paintGradientTrack';
import { arcShape, lineShape, pathFromD, pathShape, trackRun, trackShapeD, type TrackRun } from '@weasel-js/geom';
import type { TrackCtx } from './';

const ctx: TrackCtx = {
  shape: trackRun(lineShape({ x: 0, y: 12 }, { x: 200, y: 12 })),
  trackWidth: 200,
  valueToFraction: (v: number) => v,
  fractionToPosition: (f: number) => `${(f * 100).toFixed(1)}%`,
  along: false,
};

describe('paintGradientTrack', () => {
  it("places the ramp and the hatch on the slider's rail, not the bare track", () => {
    const railed: TrackCtx = { ...ctx, fractionToPosition: (f) => `rail(${f})` };
    const renderTrack = paintGradientTrack({
      gradient: () => '#888',
      samples: 2,
      activeRange: [0.25, 0.75],
    });
    // Read off the element rather than the DOM: jsdom drops a background it can't parse.
    const bg = (renderTrack(railed) as ReactElement<{ style: CSSProperties }>).props.style.background as string;
    // Every sample sits at the rail position for its fraction.
    expect(bg).toContain('rail(0)');
    expect(bg).toContain('rail(0.5)');
    expect(bg).toContain('rail(1)');
    // The dimmed ends run to the rail positions of the active range's ends.
    expect(bg).toContain('rail(0.25)');
    expect(bg).toContain('rail(0.75)');
  });

  it('returns a function that renders a div with a sampled linear gradient', () => {
    const renderTrack = paintGradientTrack({
      gradient: t => (t < 0.5 ? '#000' : '#fff'),
      samples: 4,
    });
    const { container } = render(<>{renderTrack(ctx)}</>);
    const div = container.querySelector('div')!;
    const bg = (div as HTMLElement).style.background;
    expect(bg).toContain('linear-gradient(to right');
    expect([...bg.matchAll(/(\d+(?:\.\d+)?)%/g)].map((m) => Number(m[1]))).toEqual([0, 25, 50, 75, 100]);
    expect(bg).toContain('rgb(0, 0, 0)');
    expect(bg).toContain('rgb(255, 255, 255)');
  });

  it('layers hatched overlays for activeRange < full', () => {
    const renderTrack = paintGradientTrack({
      gradient: () => '#888',
      samples: 2,
      activeRange: [0.25, 0.75],
      hatch: { angleDeg: 135, stripe: 2, gap: 4, dim: 75 },
    });
    const { container } = render(<>{renderTrack(ctx)}</>);
    const div = container.querySelector('div')!;
    const bg = (div as HTMLElement).style.background;
    expect(bg).toContain('repeating-linear-gradient(135deg');
    // Two outer hatched regions (left and right), so two repeating-linear-gradient layers and two dim layers.
    expect(bg.match(/repeating-linear-gradient/g)?.length).toBe(2);
  });

  it('right to left, runs the ramp from the right and dims the low end there', () => {
    const rtl: TrackCtx = { ...ctx, shape: trackRun(lineShape({ x: 0, y: 12 }, { x: 200, y: 12 }), 0, 1, { direction: 'rtl' }), fractionToPosition: (f) => `rail(${f})` };
    const renderTrack = paintGradientTrack({ gradient: () => '#888', samples: 2, activeRange: [0.25, 0.75] });
    const bg = (renderTrack(rtl) as ReactElement<{ style: CSSProperties }>).props.style.background as string;
    expect(bg).toContain('linear-gradient(to left');
    // The stops run up from the right, so each is measured from there.
    expect(bg).toContain('#888 calc(100% - rail(0)), #888 calc(100% - rail(0.5)), #888 calc(100% - rail(1))');
    expect(bg).toMatch(/right 0 \/ calc\(100% - rail\(0\.25\)\) 100%/);
    expect(bg).toMatch(/left 0 \/ rail\(0\.75\) 100%/);
  });

  it('keeps the span between the ends clear when activeRange gives them high end first', () => {
    const railed: TrackCtx = { ...ctx, fractionToPosition: (f) => `rail(${f})` };
    const renderTrack = paintGradientTrack({ gradient: () => '#888', samples: 2, activeRange: [0.75, 0.25] });
    const bg = (renderTrack(railed) as ReactElement<{ style: CSSProperties }>).props.style.background as string;
    expect(bg).toMatch(/left 0 \/ rail\(0\.25\) 100%/);
    expect(bg).toMatch(/right 0 \/ calc\(100% - rail\(0\.75\)\) 100%/);
  });

  it('takes a hatch option given as undefined at its default, as a caller spreading optional settings passes it', () => {
    const renderTrack = paintGradientTrack({ gradient: () => '#888', activeRange: [0.25, 0.75], hatch: { angleDeg: undefined, stripe: 3 } });
    const bg = (renderTrack(ctx) as ReactElement<{ style: CSSProperties }>).props.style.background as string;
    expect(bg).toContain('repeating-linear-gradient(135deg, transparent 0 3px');
    const { container: c } = render(<>{renderTrack({ ...ctx, along: true })}</>);
    expect(c.querySelector('pattern')!.getAttribute('patternTransform')).toBe('rotate(45)');
  });

  it('omits overlays when activeRange covers full range', () => {
    const renderTrack = paintGradientTrack({
      gradient: () => '#888',
      activeRange: [0, 1],
      hatch: { angleDeg: 135 },
    });
    const { container } = render(<>{renderTrack(ctx)}</>);
    const div = container.querySelector('div')!;
    expect((div as HTMLElement).style.background).not.toContain('repeating-linear-gradient');
  });

});

describe('paintGradientTrack on a curve', () => {
  // A quarter of the way in from each end of a 180° arc is the value span; the rest is band past it.
  const arc = arcShape({ center: { x: 100, y: 100 }, radius: 80, start: 90, end: 270, direction: 'ccw' });
  const curved: TrackCtx = { ...ctx, shape: trackRun(arc, 0.25, 0.75), trackWidth: arc.length / 2, along: true };
  const paint = (opts: Parameters<typeof paintGradientTrack>[0]) => render(<svg>{paintGradientTrack(opts)(curved)}</svg>).container;
  const near = (a: number, b: number) => Math.abs(a - b) < 1e-6;

  it('strokes the value span in segments, each a ramp between the samples at its ends', () => {
    const c = paint({ gradient: (t) => `rgb(${Math.round(t * 255)}, 0, 0)`, samples: 4 });
    const ramps = [...c.querySelectorAll('linearGradient')];
    expect(ramps).toHaveLength(4);
    const run = curved.shape;
    ramps.forEach((g, i) => {
      const [a, b] = [run.at(i / 4).point, run.at((i + 1) / 4).point];
      expect(near(Number(g.getAttribute('x1')), a.x) && near(Number(g.getAttribute('y1')), a.y)).toBe(true);
      expect(near(Number(g.getAttribute('x2')), b.x) && near(Number(g.getAttribute('y2')), b.y)).toBe(true);
      const stops = [...g.querySelectorAll('stop')].map((s) => s.getAttribute('stop-color'));
      expect(stops).toEqual([`rgb(${Math.round((i / 4) * 255)}, 0, 0)`, `rgb(${Math.round(((i + 1) / 4) * 255)}, 0, 0)`]);
    });
    for (const g of ramps) expect(c.querySelector(`path[stroke="url(#${g.id})"]`)).not.toBeNull();
  });

  it('carries the end colors over the band past each end of the span', () => {
    const c = paint({ gradient: (t) => (t < 0.5 ? 'black' : 'white'), samples: 2 });
    const solid = [...c.querySelectorAll('path')].filter((p) => !p.getAttribute('stroke')?.startsWith('url('));
    // Reading order runs against the arc here, so the arc's start holds the span's end.
    const run = curved.shape as TrackRun;
    expect(run.reversed).toBe(true);
    // Each runs from its end of the band to the span's end, where the ramp begins, abutting it.
    expect(solid.map((p) => p.getAttribute('stroke'))).toEqual(['black', 'white']);
    expect(solid[0]!.getAttribute('d')).toBe(trackShapeD(arc, 0.75, 1));
    expect(solid[1]!.getAttribute('d')).toBe(trackShapeD(arc, 0, 0.25));
  });

  it('dims and hatches the band outside the active range', () => {
    const c = paint({ gradient: () => '#888', activeRange: [0.25, 0.75] });
    const dim = [...c.querySelectorAll('path[data-dim]')].map((p) => p.getAttribute('d'));
    const hatch = [...c.querySelectorAll('path[data-hatch]')].map((p) => p.getAttribute('d'));
    // Span fractions 0.25 and 0.75 are arc fractions 0.625 and 0.375, reversed.
    const outside = [trackShapeD(arc, 0.625, 1), trackShapeD(arc, 0, 0.375)];
    expect(dim).toEqual(outside);
    expect(hatch).toEqual(outside);
    const pattern = c.querySelector('pattern')!;
    expect(c.querySelector(`path[data-hatch]`)!.getAttribute('stroke')).toBe(`url(#${pattern.id})`);
    expect(pattern.getAttribute('patternTransform')).toBe('rotate(45)');
  });

  it('draws nothing on a shape with no length, as on the render before an Along is measured', () => {
    const point = lineShape({ x: 50, y: 50 }, { x: 50, y: 50 });
    const collapsed: TrackCtx = { ...curved, shape: trackRun(point, 0.5, 0.5) };
    const c = render(<svg>{paintGradientTrack({ gradient: () => '#888', activeRange: [0.25, 0.75] })(collapsed)}</svg>).container;
    expect(c.querySelector('path')).toBeNull();
  });

  it('paints the first color up to a span collapsed on a shape shorter than a thumb, and the last after it', () => {
    const short: TrackCtx = { ...curved, shape: trackRun(arc, 0.5, 0.5) };
    const c = render(<svg>{paintGradientTrack({ gradient: (t) => (t < 0.5 ? 'black' : 'white'), samples: 2 })(short)}</svg>).container;
    const solid = [...c.querySelectorAll('path')].map((p) => [p.getAttribute('stroke'), p.getAttribute('d')]);
    // Reading runs against the arc, so the span's start color lies past the collapse point along the arc.
    expect(solid).toEqual([['black', trackShapeD(arc, 0.5, 1)], ['white', trackShapeD(arc, 0, 0.5)]]);
    const dimmed = render(<svg>{paintGradientTrack({ gradient: () => '#888', activeRange: [0.5, 1] })({ ...short, valueToFraction: (v) => v })}</svg>).container;
    expect([...dimmed.querySelectorAll('path[data-dim]')].map((p) => p.getAttribute('d'))).toEqual([trackShapeD(arc, 0.5, 1)]);
  });

  it('draws no dimming when the active range covers the span', () => {
    const c = paint({ gradient: () => '#888', activeRange: [0, 1] });
    expect(c.querySelector('[data-dim], [data-hatch], pattern')).toBeNull();
  });
});

it('strokes a line shape the slider lies along as a band, not a box-wide CSS ramp', () => {
  const line: TrackCtx = { ...ctx, shape: trackRun(lineShape({ x: 10, y: 90 }, { x: 190, y: 30 })), along: true };
  const c = render(<svg>{paintGradientTrack({ gradient: () => '#888', samples: 2 })(line)}</svg>).container;
  expect(c.querySelectorAll('linearGradient')).toHaveLength(2);
});

it('draws a jump at a break as a hard edge, straight and along a shape', () => {
  const jump = (t: number) => (t < 0.3 ? '#f00' : '#00f');
  const renderTrack = paintGradientTrack({ gradient: jump, samples: 2, breaks: [0.3] });
  const bg = (renderTrack(ctx) as ReactElement<{ style: CSSProperties }>).props.style.background as string;
  expect(bg).toContain('#f00 30.0%, #00f 30.0%');
  const line: TrackCtx = { ...ctx, shape: trackRun(lineShape({ x: 0, y: 12 }, { x: 200, y: 12 })), along: true };
  const c = render(<svg>{renderTrack(line)}</svg>).container;
  const ramps = [...c.querySelectorAll('linearGradient')].map((g) => [...g.querySelectorAll('stop')].map((s) => s.getAttribute('stop-color')));
  expect(ramps).toContainEqual(['#f00', '#f00']);
  expect(ramps).toContainEqual(['#00f', '#00f']);
  expect(ramps).not.toContainEqual(['#f00', '#00f']);
});

it('carries the color at the very end over the band past the span, where it jumps there', () => {
  const ends = (t: number) => (t === 0 ? '#f00' : t === 1 ? '#00f' : '#888');
  const line: TrackCtx = { ...ctx, shape: trackRun(lineShape({ x: 0, y: 12 }, { x: 200, y: 12 }), 0.1, 0.9), along: true };
  const c = render(<svg>{paintGradientTrack({ gradient: ends, samples: 2, breaks: [0, 1] })(line)}</svg>).container;
  const flat = [...c.querySelectorAll('path')].map((p) => p.getAttribute('stroke')).filter((v) => v?.startsWith('#'));
  expect(flat).toEqual(['#f00', '#00f']);
});

describe('a curved gradient cut where one chord cannot stand for its stretch', () => {
  const gray = (t: number) => `rgb(${Math.round(t * 255)}, ${Math.round(t * 255)}, ${Math.round(t * 255)})`;
  const along = (shape: TrackRun): TrackCtx => ({ ...ctx, shape, trackWidth: shape.length, along: true });
  const ramps = (c: HTMLElement) => [...c.querySelectorAll('linearGradient')].map((g) => ({
    a: { x: Number(g.getAttribute('x1')), y: Number(g.getAttribute('y1')) },
    b: { x: Number(g.getAttribute('x2')), y: Number(g.getAttribute('y2')) },
    stops: [...g.querySelectorAll('stop')].map((s) => s.getAttribute('stop-color')),
  }));
  const split = trackRun(pathShape(pathFromD('M0 0 H50 M150 0 H200'))!);

  it.each([1, 2])('starts the ramp after a pen lift where its stroke starts, with %i samples', (samples) => {
    const c = render(<svg>{paintGradientTrack({ gradient: gray, samples })(along(split))}</svg>).container;
    // Cut at the lift whether or not a sample falls there, each piece's chord on its own subpath.
    expect(ramps(c).map(({ a, b }) => [a.x, b.x].map((x) => Math.round(x * 1e6) / 1e6))).toEqual([[0, 50], [150, 200]]);
    expect(ramps(c).map((r) => r.stops)).toEqual([[gray(0), gray(0.5)], [gray(0.5), gray(1)]]);
  });

  it.each([1, 2])('spreads a full ring\'s ramp round it in pieces of real chords, with %i samples', (samples) => {
    const ring = trackRun(arcShape({ center: { x: 100, y: 100 }, radius: 80, start: 0, end: 0 }));
    const c = render(<svg>{paintGradientTrack({ gradient: gray, samples })(along(ring))}</svg>).container;
    const r = ramps(c);
    expect(r.length).toBeGreaterThanOrEqual(8);
    // Each chord spans at most an eighth of the ring, and none collapses.
    for (const { a, b } of r) expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeGreaterThan(50);
    expect(r[0]!.stops[0]).toBe(gray(0));
    expect(r.at(-1)!.stops[1]).toBe(gray(1));
    r.slice(1).forEach((p, i) => expect(p.stops[0]).toBe(r[i]!.stops[1]));
  });
});

describe('a curved gradient on a path that turns a corner', () => {
  const elbow = (samples: number) => {
    const shape = trackRun(pathShape(pathFromD('M0 100 H100 V0'))!);
    const c = render(<svg>{paintGradientTrack({ gradient: () => '#00f', samples })({ ...ctx, shape, trackWidth: shape.length, along: true })}</svg>).container;
    return [...c.querySelectorAll('mask')];
  };

  it.each([2, 3])('draws a leg each side of the corner, masked to the band and parted at it, with %i samples', (samples) => {
    const masks = elbow(samples);
    const doc = masks[0]!.ownerDocument;
    const legs = masks.filter((m) => doc.querySelector(`g[mask="url(#${m.id})"]`)?.closest('mask') === null);
    expect(legs).toHaveLength(2);
    // Each leg gives up the far side of the bisector near the corner.
    for (const m of legs) expect(m.querySelectorAll('path[mask]')).toHaveLength(1);
    // Each fills its own side's wedge past its butt end, as far as the band's own stroke.
    const fills = [...doc.querySelectorAll('path[mask]')].filter((p) => !p.closest('mask'));
    expect(fills.map((f) => f.getAttribute('stroke'))).toEqual(['#00f', '#00f']);
    for (const f of fills) {
      const m = doc.getElementById(f.getAttribute('mask')!.slice(5, -1))!;
      expect(m.querySelector('g[mask] path')!.getAttribute('d')).toBe(trackShapeD(pathShape(pathFromD('M0 100 H100 V0'))!));
    }
  });

  it('draws no legs where no pieces meet at a corner', () => {
    const shape = trackRun(pathShape(pathFromD('M0 100 H100 V0'))!, 0.6, 1);
    const c = render(<svg>{paintGradientTrack({ gradient: () => '#00f' })({ ...ctx, shape, trackWidth: shape.length, along: true })}</svg>).container;
    expect(c.querySelector('mask')).toBeNull();
  });
});
