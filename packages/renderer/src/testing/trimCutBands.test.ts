import { expect, it } from 'vitest';
import { pathFromD, type Affine, type Path } from '@weasel-js/geom';
import { clipRibbon, strokeMetricOf, tessellateStroke, type StrokeMetric } from '@weasel-js/stroke';
import type { Stroke, StrokeTrim } from '@weasel-js/paint';
import { trimCutBands } from './trimCutBands';

const STRETCH: Affine = [0.8, 0, 0.25, 0.95, 0, 0];
const LINE = pathFromD('M20 30 L120 70');

/** How far the farthest point of the cut's outline lies from any vertex the trimmed stroke's mesh puts on screen. */
function offMesh(path: Path, cap: 'butt' | 'round' | 'square', view: Affine, metric?: StrokeMetric): number {
  const stroke: Stroke = { width: 12, cap, paint: { color: '#fff' } };
  const trim = { end: 0.5 };
  const [a, b, c, d, e, f] = view;
  const { vertices, origin } = tessellateStroke(path, { ...stroke, trim }, { metric });
  const drawn = Array.from({ length: vertices.length / 2 }, (_, i) => {
    const x = vertices[i * 2] + (origin?.x ?? 0), y = vertices[i * 2 + 1] + (origin?.y ?? 0);
    return [a * x + c * y + e, b * x + d * y + f];
  });
  const [{ outlines }] = trimCutBands(path, trim, clipRibbon(path, stroke, { metric }), view);
  let worst = 0;
  for (let i = 0; i < outlines.length; i += 2) {
    worst = Math.max(worst, Math.min(...drawn.map(([x, y]) => Math.hypot(x - outlines[i], y - outlines[i + 1]))));
  }
  return worst;
}

it('outlines a world-width cap where a stretching view draws it', () => {
  for (const cap of ['butt', 'round', 'square'] as const) expect(offMesh(LINE, cap, STRETCH), cap).toBeLessThan(1e-3);
});

it('outlines a cap built in the view’s metric where the view draws it', () => {
  const { metric } = strokeMetricOf(...(STRETCH.slice(0, 4) as [number, number, number, number]));
  for (const cap of ['round', 'square'] as const) expect(offMesh(LINE, cap, STRETCH, metric!), cap).toBeLessThan(1e-3);
});

it('outlines a cut at the path’s stored origin', () => {
  expect(offMesh({ ...LINE, origin: { x: 1000, y: 400 } } as Path, 'round', [1, 0, 0, 1, -1000, -400])).toBeLessThan(1e-3);
});

/** How far the farthest point of the rebuilt end's outline, the first half of a band's outlines, lies from any
 *  vertex of the mesh `tessellateStroke` builds for the trimmed stroke, insets included. */
function rebuiltOffMesh(path: Path, trim: StrokeTrim, cap: 'butt' | 'square', insets: { startInset?: number; endInset?: number } = {}, dash?: number[]): number {
  const stroke: Stroke = { width: 12, cap, paint: { color: '#fff' }, dash };
  const { vertices, origin } = tessellateStroke(path, { ...stroke, trim }, insets);
  const drawn = Array.from({ length: vertices.length / 2 }, (_, i) => [vertices[i * 2] + (origin?.x ?? 0), vertices[i * 2 + 1] + (origin?.y ?? 0)]);
  const bands = trimCutBands(path, trim, clipRibbon(path, stroke, insets), [1, 0, 0, 1, 0, 0]);
  expect(bands).toHaveLength(1);
  const { outlines } = bands[0];
  let worst = 0;
  for (let i = 0; i < outlines.length / 2; i += 2) {
    worst = Math.max(worst, Math.min(...drawn.map(([x, y]) => Math.hypot(x - outlines[i], y - outlines[i + 1]))));
  }
  return worst;
}

it('outlines a curve’s rebuilt end along the chord it ends on, between flattening vertices', () => {
  const curve = pathFromD('M20 30 C60 -20 120 120 160 40');
  for (const end of [0.37, 0.52, 0.81]) expect(rebuiltOffMesh(curve, { end }, 'square'), String(end)).toBeLessThan(1e-3);
});

it('outlines a cut starting at a sharp anchor along the segment leaving it', () => {
  const elbow = pathFromD('M20 30 C50 30 80 30 110 30 C110 60 110 90 110 120');
  expect(rebuiltOffMesh(elbow, { start: 0.5, pace: 'anchor' }, 'square')).toBeLessThan(1e-3);
});

it('outlines a cut where the ribbon’s insets hold it back', () => {
  expect(rebuiltOffMesh(LINE, { end: 0.5 }, 'square', { endInset: 10 })).toBeLessThan(1e-3);
  expect(rebuiltOffMesh(LINE, { start: 0.5 }, 'butt', { startInset: 7 })).toBeLessThan(1e-3);
});

it('outlines a dashed curve’s cut inside a dash, and none in a gap', () => {
  const curve = pathFromD('M20 30 C60 -20 120 120 160 40');
  const dash = [20, 14];
  const { metric } = strokeMetricOf(...(STRETCH.slice(0, 4) as [number, number, number, number]));
  const bands = (trim: StrokeTrim, opts: { metric?: StrokeMetric; startInset?: number; endInset?: number } = {}) =>
    trimCutBands(curve, trim, clipRibbon(curve, { width: 12, paint: { color: '#fff' }, dash }, opts), [1, 0, 0, 1, 0, 0]).length;
  expect(rebuiltOffMesh(curve, { end: { length: 44 } }, 'square', {}, dash)).toBeLessThan(1e-3);
  expect(bands({ end: { length: 27 } })).toBe(0);
  expect(bands({ start: { length: 27 } })).toBe(0);
  expect(bands({ start: { length: 44 }, end: { length: 61 } })).toBe(1);
  expect(bands({ end: { length: 44 } }, { endInset: 14 })).toBe(0);
  const lengths = [27, 44].map((length) => {
    const { subpaths: [sub] } = clipRibbon(curve, { width: 12, paint: { color: '#fff' }, dash }, { metric: metric! });
    const { world, ribbon } = sub.measure!;
    const k = ribbon.findIndex((l) => l > length);
    return world[k - 1] + ((length - ribbon[k - 1]) / (ribbon[k] - ribbon[k - 1])) * (world[k] - world[k - 1]);
  });
  expect(lengths.map((length) => bands({ end: { length } }, { metric: metric! }))).toEqual([0, 1]);
});
