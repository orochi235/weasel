import { describe, expect, it } from 'vitest';
import { PathBuilder, polylineFromPoints } from '@weasel-js/geom';
import type { OngoingHandle } from '@weasel-js/routing';
import { LINE, setup } from './girthTool.fixture';

const UPRIGHT = polylineFromPoints([{ x: 0, y: 0 }, { x: 0, y: 100 }]);
const uprightSetup = () => setup(UPRIGHT, { paint: { color: '#000' }, width: 4 }, { x: 0, y: 0, width: 0, height: 100 });

describe('the Girth tool\'s reach', () => {
  it('reaches as far on screen across each axis of a view zoomed unevenly', () => {
    const t = uprightSetup();
    t.setScale({ x: 4, y: 1 });
    // The right edge is at x 2; 5 world units past it is 20 px on screen, past the default 6.
    t.drag([[7, 50], [12, 50]]);
    expect(t.widths()).toBeUndefined();
    // 5 px on screen is 1.25 world units.
    t.drag([[3.25, 50], [6.25, 50]]);
    expect(t.widths()?.some((w) => !Number.isNaN(w))).toBe(true);
  });

  it('reaches as far on screen past each cap of a view zoomed unevenly', () => {
    const grabbed = (cap: 'butt' | 'round' | 'square', x: number, y: number) => {
      const t = setup(LINE, { paint: { color: '#000' }, width: 20, cap });
      t.setScale({ x: 4, y: 1 });
      const before = t.marks().length;
      t.hover(x, y);
      return t.marks().length > before;
    };
    // 1.25 past a cap is 5 px on screen across x, and 5 beside one is 5 px across y; 2 past is 8.
    for (const [cap, tip] of [['butt', 100], ['round', 110], ['square', 110]] as const) {
      const y = cap === 'round' ? 0 : 10;
      expect(grabbed(cap, tip + 1.25, y), cap).toBe(true);
      expect(grabbed(cap, tip + 2, y), cap).toBe(false);
    }
    expect(grabbed('square', 105, 15)).toBe(true);
  });

  it('clears a width point as far on screen from its slanted line in a view zoomed unevenly', () => {
    const slanted = polylineFromPoints([{ x: 0, y: 0 }, { x: 100, y: -100 }]);
    const cleared = (y: number) => {
      const t = setup(slanted, { paint: { color: '#000' }, width: 4, vertexWidths: [40, NaN] }, { x: 0, y: -100, width: 100, height: 100 });
      t.setScale({ x: 4, y: 1 });
      t.altClick(0, y);
      return t.widths() === undefined;
    };
    // The line runs down and right at 45 degrees, 4 across for each 1 down on screen: a point `y` below is 0.97 `y` px off.
    expect(cleared(5)).toBe(true);
    expect(cleared(-5)).toBe(true);
    expect(cleared(7)).toBe(false);
  });

  it('reaches a curve\'s drawn edge zoomed far in', () => {
    // A quarter circle of radius 30, its outer edge 50 farther out.
    const arc = new PathBuilder().moveTo(0, 0).curveTo(16.5686, 0, 30, 13.4315, 30, 30).build();
    const t = setup(arc, { paint: { color: '#000' }, width: 100 }, { x: 0, y: 0, width: 30, height: 30 });
    t.setScale({ x: 200, y: 200 });
    for (let degrees = 5; degrees <= 85; degrees += 5) {
      const a = degrees * Math.PI / 180;
      t.hover(80 * Math.sin(a), 30 - 80 * Math.cos(a));
      // Two anchors' dots, and the grab point's three marks.
      expect(t.marks(), `${degrees} degrees`).toHaveLength(5);
    }
  });

  it('replays a drag with the reach the tool fixes, whatever the panel sets', () => {
    const t = setup(LINE, undefined, undefined, { reachPx: 12 });
    let handle: OngoingHandle | null = null;
    // 8 from the anchor at the end: within 12, so the drag takes it.
    t.drag([[92, 2], [92, 10]], { peek: (h) => { handle = h; } });
    expect(t.widths()).toEqual([NaN, 20]);
    t.scene.undo();
    handle!.replay!({ reachPx: 3 });
    expect(t.widths()).toEqual([NaN, 20]);
  });
});
