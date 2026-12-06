import { describe, expect, it } from 'vitest';
import { polylineFromPoints } from '@weasel-js/geom';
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
