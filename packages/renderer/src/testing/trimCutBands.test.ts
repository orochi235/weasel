import { expect, it } from 'vitest';
import { pathFromD, type Affine, type Path } from '@weasel-js/geom';
import { clipRibbon, strokeMetricOf, tessellateStroke, type StrokeMetric } from '@weasel-js/stroke';
import type { Stroke } from '@weasel-js/paint';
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
