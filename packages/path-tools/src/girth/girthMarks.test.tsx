import { describe, expect, it } from 'vitest';
import { boundsOfPath, type Path } from '@weasel-js/geom';
import type { Stroke } from '@weasel-js/paint';
import { centerOf, LINE, setup } from './girthTool.fixture';

const ink = { color: '#000' };
const RECT: Path = { kind: 'rect', x: 0, y: 0, width: 100, height: 50 };

/** The vertical extent on screen of the first line across the stroke. */
const across = (t: ReturnType<typeof setup>) => {
  const b = boundsOfPath((t.marks()[0] as { path: Path }).path);
  return [b.y, b.y + b.height];
};
const restyle = (t: ReturnType<typeof setup>, stroke: Partial<Stroke>) => {
  const data = t.data();
  t.scene.update(t.line, { data: { ...data, stroke: { ...data.stroke!, ...stroke } } });
};

describe('the Girth tool\'s marks', () => {
  it('follow an edge the stroke moves under a still pointer, and go once it is out of reach', () => {
    const t = setup(LINE, { paint: ink, width: 4 });
    const grabY = () => centerOf(t.marks().at(-1)!).y;
    t.hover(50, 3);
    expect(grabY()).toBeCloseTo(2);
    restyle(t, { width: 10 });
    expect(grabY()).toBeCloseTo(5);
    restyle(t, { width: 40 });
    // Two anchor dots and no grab point.
    expect(t.marks()).toHaveLength(2);
  });

  it('keep an inherited edge of a width in pixels the same size on screen through a zoom', () => {
    const t = setup(LINE, { paint: ink, width: { px: 4 }, vertexWidths: [{ left: 5, right: NaN }, NaN] });
    t.hover(50, 2);
    t.run('girth.unhover', {});
    expect(across(t)).toEqual([-5, 2]);
    t.zoom(2);
    expect(across(t)).toEqual([-10, 2]);
  });

  it('do so on an inner stroke too', () => {
    const t = setup(RECT, { paint: ink, width: { px: 4 }, align: 'inner', vertexWidths: [NaN, { left: 5, right: NaN }, NaN, NaN] }, { x: 0, y: 0, width: 100, height: 50 });
    t.hover(50, 4);
    t.run('girth.unhover', {});
    expect(across(t)[1]).toBeCloseTo(4);
    t.zoom(2);
    expect(across(t)[1]).toBeCloseTo(4);
  });

  it('resolve the inherited edge of a drag in flight at the zoom it is drawn at', () => {
    const t = setup(LINE, { paint: ink, width: { px: 4 } });
    t.drag([[0, 2], [0, 10]], { alt: true, peek: () => {
      expect(across(t)).toEqual([-2, 10]);
      t.zoom(2);
      expect(across(t)).toEqual([-2, 20]);
    } });
  });
});
