import { describe, expect, it } from 'vitest';
import { pathContainsPoint } from '@weasel-js/geom';
import { outsideSlots } from './textSlots';

describe('outsideSlots', () => {
  const around = { x0: 0, y0: 0, x1: 100, y1: 40 };
  const inside = (path: ReturnType<typeof outsideSlots>, x: number, y: number) => pathContainsPoint(path, x, y);

  it('covers the text and past it, less each hole, overlapping holes included', () => {
    const clip = outsideSlots(around, [{ x0: 10, y0: 0, x1: 20, y1: 20 }, { x0: 15, y0: 10, x1: 30, y1: 30 }]);
    for (const [x, y] of [[5, 5], [50, 35], [-200, -200], [400, 300], [25, 5], [12, 25]]) expect(inside(clip, x!, y!), `${x},${y}`).toBe(true);
    for (const [x, y] of [[12, 5], [17, 15], [25, 25]]) expect(inside(clip, x!, y!), `${x},${y}`).toBe(false);
  });
});
