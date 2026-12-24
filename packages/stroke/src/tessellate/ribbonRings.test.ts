import { describe, expect, it } from 'vitest';
import { pathFromD, pathSignedArea, type Path } from '@weasel-js/geom';
import { pathExclude, ringsToPath, trianglesToPath } from '@weasel-js/geom/booleans';
import type { Stroke } from '@weasel-js/paint';
import { strokeOutlineRings, tessellateStroke } from './stroke';

const area = (p: Path): number => Math.abs(pathSignedArea(p));

const PATHS = {
  'tight zigzag': 'M0 0 L10 40 L20 0 L30 40 L40 0',
  'doubles back': 'M0 0 L50 0 L10 0',
  'loops over itself': 'M0 0 C80 80 80 -80 0 0 L60 30',
  'closed star': 'M50 0 L61 35 L98 35 L68 57 L79 91 L50 70 L21 91 L32 57 L2 35 L39 35 Z',
  'lone point': 'M5 5 L5 5',
  'narrow then wide, turning left': 'M0 -30 L0 0 L-30 0',
  'narrow then wide, turning right': 'M0 -30 L0 0 L30 0',
  'wide then narrow, turning left': 'M-30 0 L0 0 L0 30',
  'wide then narrow, turning right': 'M-30 0 L0 0 L0 -30',
};

const STYLES: Record<string, Partial<Stroke>> = {
  'round': { width: 12, join: 'round', cap: 'round' },
  'miter': { width: 12, join: 'miter', cap: 'square' },
  'bevel': { width: 12, join: 'bevel', cap: 'butt' },
  'dashed': { width: 6, join: 'round', cap: 'round', dash: [7, 3] },
  'tapered': { width: 8, join: 'miter', cap: 'round', vertexWidths: [2, 14, 4, 12, 3] },
  // A broad nib gives each side of a corner its own width, down to none at all.
  'round nib, ratio 0': { width: 20, join: 'round', cap: 'butt', nib: { angle: 0, ratio: 0 } },
  'round nib, ratio 0.05': { width: 20, join: 'round', cap: 'butt', nib: { angle: 0, ratio: 0.05 } },
};

// The outline must cover exactly what the drawn ribbon does: read off its pieces as rings, it may differ
// from the union of its triangles only by rounding.
describe('strokeOutlineRings', () => {
  for (const [shape, d] of Object.entries(PATHS)) {
    for (const [style, stroke] of Object.entries(STYLES)) {
      it(`covers what the ribbon's triangles do: ${shape}, ${style}`, () => {
        const path = pathFromD(d);
        const mesh = tessellateStroke(path, stroke as Stroke);
        const triangles = trianglesToPath(mesh.vertices, mesh.indices);
        const rings = ringsToPath(strokeOutlineRings(path, stroke as Stroke));
        const covered = area(triangles);
        expect(area(rings)).toBeCloseTo(covered, 1);
        expect(area(pathExclude(triangles, rings))).toBeLessThan(1e-4 * Math.max(1, covered));
      });
    }
  }
});
