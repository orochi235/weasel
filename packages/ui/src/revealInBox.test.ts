import { describe, expect, it } from 'vitest';
import { revealInBox } from './revealInBox';

/** A 50px box scrolled to `scrollTop`, and a row `height` tall whose top sits `at` px into the box's content. */
function place(scrollTop: number, at: number, height: number): { box: HTMLElement; row: HTMLElement } {
  const box = document.createElement('div');
  const row = document.createElement('div');
  box.append(row);
  for (const [k, v] of Object.entries({ offsetWidth: 100, offsetHeight: 50, clientWidth: 100, clientHeight: 50 })) {
    Object.defineProperty(box, k, { value: v });
  }
  box.scrollTop = scrollTop;
  box.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: 0, width: 100, height: 50 });
  Object.defineProperty(row, 'offsetHeight', { value: height });
  row.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: at - box.scrollTop, width: 100, height });
  return { box, row };
}

describe('revealInBox', () => {
  it('scrolls the least that shows a row that fits', () => {
    const below = place(0, 100, 20);
    revealInBox(below.row, below.box);
    expect(below.box.scrollTop).toBe(70);
    const above = place(200, 100, 20);
    revealInBox(above.row, above.box);
    expect(above.box.scrollTop).toBe(100);
  });

  it('brings the start of a row taller than the box to its top, from either side', () => {
    for (const scrollTop of [0, 400]) {
      const { box, row } = place(scrollTop, 100, 120);
      revealInBox(row, box);
      expect(box.scrollTop, `from ${scrollTop}`).toBe(100);
    }
  });
});
