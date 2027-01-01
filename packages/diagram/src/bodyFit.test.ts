import { describe, expect, it } from 'vitest';
import { growToFit } from './bodyFit';
import { boundsOfPath, rectsOverlap } from '@weasel-js/geom';
import { contentBox, outlinePath } from './outline';
import type { BodySpec } from './body';

const measure = () => ({ width: 60, height: 20 });
const spec = (outline: string): BodySpec => ({ outline, rows: [{ kind: 'label', text: 'Label' }], padding: 0 });

describe('growToFit', () => {
  it.each(['roundRect', 'octagon', 'cube', 'subprocess', 'stadium'])(
    'grows a %s the author made taller until its rows still fit',
    (outline) => {
      const grown = growToFit({ x: 0, y: 0, width: 0, height: 80 }, spec(outline), measure);
      const c = contentBox(outline, grown);
      expect(grown.height).toBe(80);
      expect(c.width).toBeGreaterThanOrEqual(60 - 1e-6);
      expect(c.height).toBeGreaterThanOrEqual(20 - 1e-6);
    },
  );

  it('grows a stadium until its rows fit, whichever way it was authored', () => {
    for (const need of [{ width: 95, height: 5 }, { width: 60, height: 40 }, { width: 20, height: 60 }]) {
      for (let width = 10; width <= 200; width += 10) {
        for (let height = 10; height <= 200; height += 7) {
          const c = contentBox('stadium', growToFit({ x: 0, y: 0, width, height }, spec('stadium'), () => need));
          expect(c.width, `${need.width}x${need.height} in ${width}x${height}`).toBeGreaterThanOrEqual(need.width - 1e-5);
          expect(c.height, `${need.width}x${need.height} in ${width}x${height}`).toBeGreaterThanOrEqual(need.height - 1e-5);
        }
      }
    }
    const crossing = contentBox('stadium', growToFit({ x: 0, y: 0, width: 100, height: 101 }, spec('stadium'), () => ({ width: 95, height: 5 })));
    expect(crossing.width).toBeGreaterThanOrEqual(95 - 1e-5);
  });

  it.each([[10, 80], [32, 100], [64, 100], [10, 400], [120, 400]])('grows a labeled %ix%i state bar until its rows lie in the node, clear of the bar', (width, height) => {
    const grown = growToFit({ x: 0, y: 0, width, height }, spec('bar'), measure);
    const c = contentBox('bar', grown, { labeled: true });
    expect(c.width).toBeGreaterThanOrEqual(60 - 1e-5);
    expect(c.height).toBeGreaterThanOrEqual(20 - 1e-5);
    expect(c.x + c.width).toBeLessThanOrEqual(grown.width + 1e-9);
    expect(c.y + c.height).toBeLessThanOrEqual(grown.height + 1e-9);
    expect(rectsOverlap(c, boundsOfPath(outlinePath('bar', grown, { labeled: true })))).toBe(false);
  });

  it('returns the pose itself when the rows already fit', () => {
    const pose = { x: 0, y: 0, width: 200, height: 80 };
    expect(growToFit(pose, spec('roundRect'), measure)).toBe(pose);
  });
});
