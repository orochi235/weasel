import { describe, expect, it } from 'vitest';
import { PathBuilder, type Path } from '@weasel-js/geom';
import { setup } from './girthTool.fixture';

const RED_TO_BLUE = [1, 0, 0, 1, 0, 0, 1, 1];

describe('the width point a Girth press takes', () => {
  it('takes an anchor only on the subpath whose edge it grabs', () => {
    // The second subpath's end sits within reach of the first's lower edge.
    const path = new PathBuilder().moveTo(0, 0).lineTo(100, 0).moveTo(50, 4).lineTo(50, 40).build();
    const t = setup(path, { paint: { color: '#000' }, width: 2 }, { x: 0, y: 0, width: 100, height: 40 });
    t.drag([[50, -1], [50, -5]]);
    const widths = t.widths()!;
    expect(widths).toHaveLength(5);
    expect(widths[1]).toBe(10);
    expect([widths[0], widths[2], widths[3], widths[4]].every(Number.isNaN)).toBe(true);
  });

  it('takes a cut corner\'s own anchor on its outline, leaving the cut as it was', () => {
    const box = new PathBuilder().moveTo(0, 0).lineTo(100, 0).lineTo(100, 50).lineTo(0, 50).close().build();
    const path = { ...box, corners: [{ shape: 'bevel', radius: 30 }, null, null, null] } as Path;
    const t = setup(path, { paint: { color: '#000' }, width: 4 }, { x: 0, y: 0, width: 100, height: 50 });
    // The bevel runs from (30, 0) to (0, 30); its outer edge at the middle sits 2 out from (15, 15).
    t.drag([[13.6, 13.6], [10.6, 10.6]]);
    const widths = t.widths()!;
    expect(widths).toHaveLength(4);
    expect(widths[0]).toBeCloseTo(4 + 6 * Math.SQRT2, 1);
    expect((t.data().path as { corners?: unknown[] }).corners?.[0]).toEqual({ shape: 'bevel', radius: 30 });
  });

  it('passes over a press beside the stretch a trim leaves undrawn', () => {
    const t = setup(undefined, { paint: { color: '#000' }, width: 4, trim: { start: 0.5 } });
    t.drag([[25, 2], [25, 10]]);
    expect(t.widths()).toBeUndefined();
    t.drag([[75, 2], [75, 10]]);
    expect(t.widths()![1]).toBe(20);
  });

  it('passes over a press beyond a butt cap, where nothing is drawn', () => {
    const t = setup(undefined, { paint: { color: '#000' }, width: 40 });
    t.drag([[120, 0], [130, 0]]);
    expect(t.widths()).toBeUndefined();
  });

  it('takes a press over a dash\'s gap', () => {
    const t = setup(undefined, { paint: { color: '#000' }, width: 4, dash: [10, 30] });
    t.drag([[25, 2], [25, 10]]);
    expect(t.widths()![1]).toBe(20);
  });
});

describe('a Girth drag', () => {
  it('moves a thin nib\'s drawn edge with the pointer', () => {
    // Moving along a flat nib of ratio 0.04, a 100-wide stroke draws 4 wide: its edge sits 2 below the path.
    const t = setup(undefined, { paint: { color: '#000' }, width: 100, nib: { angle: 0, ratio: 0.04 } });
    t.drag([[50, 2], [50, 12]]);
    // Drawn 12 from the path at the nib's 0.04, the stored width is 600.
    expect(t.widths()![1]).toBeCloseTo(600);
  });

  it('keeps each anchor\'s colors when it adds a width point, blending them at the new one', () => {
    const t = setup(undefined, { paint: { color: '#000' }, width: 4, vertexColors: RED_TO_BLUE }, undefined, {}, { vertexColors: RED_TO_BLUE });
    t.drag([[50, 2], [50, 10]]);
    const data = t.data() as { vertexColors?: number[]; stroke?: { vertexColors?: number[] } };
    for (const colors of [data.vertexColors, data.stroke?.vertexColors]) {
      expect(colors).toHaveLength(12);
      expect(colors!.slice(0, 4)).toEqual([1, 0, 0, 1]);
      expect(colors!.slice(8)).toEqual([0, 0, 1, 1]);
      [0.5, 0, 0.5, 1].forEach((v, k) => {
        expect(colors![4 + k]).toBeCloseTo(v);
      });
    }
  });
});
