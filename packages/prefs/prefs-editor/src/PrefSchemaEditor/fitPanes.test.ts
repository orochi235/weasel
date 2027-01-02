import { describe, expect, it } from 'vitest';
import { fitPanes } from './fitPanes';

const panes = [{ want: 300, min: 180 }, { want: 320, min: 220 }, { want: 240, min: 120 }];

describe('fitPanes', () => {
  it('gives every pane what it wants where there is room', () => {
    expect(fitPanes(Infinity, panes)).toEqual([300, 320, 240]);
    expect(fitPanes(860, panes)).toEqual([300, 320, 240]);
  });

  it('shares what the minimums leave, past one that wants no more', () => {
    expect(fitPanes(520 + 30, panes)).toEqual([190, 230, 130]);
    expect(fitPanes(520 + 330, panes)).toEqual([295, 320, 235]);
  });

  it('gives the panes dragged last what they want first', () => {
    expect(fitPanes(520 + 130, panes, [1])).toEqual([195, 320, 135]);
    expect(fitPanes(520 + 130, panes, [1, 2])).toEqual([180, 320, 150]);
  });

  it('stops at the minimums', () => {
    expect(fitPanes(100, panes, [0])).toEqual([180, 220, 120]);
  });

  it('never passes the room, a minimum, or what a pane wants', () => {
    for (let room = 520; room <= 900; room++)
      for (const first of [[], [0], [2, 1], [1, 0, 2]]) {
        const widths = fitPanes(room, panes, first);
        const sum = widths.reduce((a, b) => a + b, 0);
        expect(sum).toBe(Math.min(room, 860));
        widths.forEach((w, i) => {
          expect(w).toBeGreaterThanOrEqual(panes[i]!.min);
          expect(w).toBeLessThanOrEqual(panes[i]!.want);
        });
      }
  });
});
