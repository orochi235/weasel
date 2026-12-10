import { describe, expect, it } from 'vitest';
import { growToFit } from './bodyFit';
import { contentBox } from './outline';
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

  it('returns the pose itself when the rows already fit', () => {
    const pose = { x: 0, y: 0, width: 200, height: 80 };
    expect(growToFit(pose, spec('roundRect'), measure)).toBe(pose);
  });
});
