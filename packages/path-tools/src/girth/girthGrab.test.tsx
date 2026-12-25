import { describe, expect, it } from 'vitest';
import { boundsOfPath, PathBuilder, polylineFromPoints, type Path } from '@weasel-js/geom';
import { nearestStrokeEdge } from '@weasel-js/stroke';
import { centerOf, setup } from './girthTool.fixture';
import { isWidthSet } from './widthEdit';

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

  it('adds a point on the leg of a hairpin it grabs, whatever anchor the other leg has beside it', () => {
    const path = polylineFromPoints([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 8 }, { x: 50, y: 5 }]);
    const t = setup(path, { paint: { color: '#000' }, width: 4 }, { x: 0, y: 0, width: 100, height: 8 });
    t.drag([[50, -2], [50, -10]]);
    expect(t.widths()).toEqual([NaN, 20, NaN, NaN, NaN]);
  });

  it('adds a point on the subpath it grabs where two cross', () => {
    // The second runs down across the first at (50, 0): its right edge there is at x 48, just off the first's centerline.
    const path = new PathBuilder().moveTo(0, 0).lineTo(100, 0).moveTo(50, -50).lineTo(50, 50).build();
    const t = setup(path, { paint: { color: '#000' }, width: 4 }, { x: 0, y: -50, width: 100, height: 100 });
    t.drag([[48, 0], [40, 0]]);
    expect(t.widths()).toEqual([NaN, NaN, NaN, 20, NaN]);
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

  it('takes a thick stroke on a rounded corner a trim leaves drawn, however far in the view is zoomed', () => {
    const box = new PathBuilder().moveTo(0, 0).lineTo(1000, 0).lineTo(1000, 1000).lineTo(0, 1000).close().build();
    const path = { ...box, corners: [null, { shape: 'round', radius: 30 }, null, null] } as Path;
    // Round the arc about (970, 30), on its outer edge.
    const out = (degrees: number, r: number): [number, number] =>
      [970 + r * Math.sin(degrees * Math.PI / 180), 30 - r * Math.cos(degrees * Math.PI / 180)];
    for (const degrees of [17, 29, 40, 51, 62]) {
      const t = setup(path, { paint: { color: '#000' }, width: 400, trim: { start: 0.05 } }, { x: 0, y: 0, width: 1000, height: 1000 });
      t.setScale({ x: 10, y: 10 });
      t.drag([out(degrees, 230), out(degrees, 250)]);
      expect(isWidthSet(t.widths()?.[1]), `${degrees} degrees`).toBe(true);
    }
  });

  it('passes over a press beyond a butt cap, where nothing is drawn', () => {
    const t = setup(undefined, { paint: { color: '#000' }, width: 40 });
    t.drag([[120, 0], [130, 0]]);
    expect(t.widths()).toBeUndefined();
  });

  it('passes over a press in a dash\'s gap, where nothing is drawn, and takes one on a dash', () => {
    const dashed = { paint: { color: '#000' }, width: 4, dash: [10, 30] };
    const gap = setup(undefined, dashed);
    gap.drag([[25, 2], [25, 10]]);
    expect(gap.widths()).toBeUndefined();
    const dash = setup(undefined, dashed);
    dash.drag([[45, 2], [45, 10]]);
    expect(dash.widths()![1]).toBe(20);
  });
});

describe('a width beside a closed curve, which stores its first anchor twice', () => {
  const K = 27.6;
  const circle = () => new PathBuilder().moveTo(100, 50).curveTo(100, 50 + K, 50 + K, 100, 50, 100).curveTo(50 - K, 100, 0, 50 + K, 0, 50)
    .curveTo(0, 50 - K, 50 - K, 0, 50, 0).curveTo(50 + K, 0, 100, 50 - K, 100, 50).close();
  const ink = { color: '#000' };
  const drawnAt = (t: ReturnType<typeof setup>, x: number, y: number) => nearestStrokeEdge(t.data().path!, t.data().stroke!, x, y)!;

  it('widens the anchor pulled on a later subpath, and an Alt-click there clears it', () => {
    const path = circle().moveTo(200, 0).lineTo(300, 0).lineTo(300, 40).build();
    const t = setup(path, { paint: ink, width: 4 }, { x: 0, y: 0, width: 300, height: 100 });
    t.drag([[200, -2], [200, -12]]);
    expect(t.widths()).toHaveLength(8);
    expect(drawnAt(t, 200.01, -13).left).toBeCloseTo(12, 1);
    expect(drawnAt(t, 101, 50).right + drawnAt(t, 101, 50).left).toBeCloseTo(4, 5);
    t.altClick(200, 9);
    expect(t.widths()).toBeUndefined();
  });

  it('widens both ends of the curve at the anchor it closes on', () => {
    const t = setup(circle().build(), { paint: ink, width: 4 }, { x: 0, y: 0, width: 100, height: 100 });
    t.drag([[102, 50], [112, 50]]);
    for (const y of [49, 51]) expect(drawnAt(t, 105, y).left).toBeGreaterThan(11);
    t.altClick(108, 50);
    expect(t.widths()).toBeUndefined();
  });

  it('keeps each anchor\'s width when it adds a point on the closing curve', () => {
    const path = circle().moveTo(200, 0).lineTo(300, 0).build();
    const t = setup(path, { paint: ink, width: 4, vertexWidths: [NaN, NaN, NaN, NaN, NaN, NaN, 20] }, { x: 0, y: 0, width: 300, height: 100 });
    // On the outer edge at 45 degrees, on the curve that closes the circle.
    const out = (r: number): [number, number] => [50 + r * Math.SQRT1_2, 50 - r * Math.SQRT1_2];
    t.drag([out(52), out(60)]);
    expect(t.widths()).toHaveLength(8);
    expect(drawnAt(t, 299.99, 12).right).toBeCloseTo(10, 1);
    expect(drawnAt(t, ...out(61)).left).toBeCloseTo(10, 0);
  });
});

describe('a width point added between two', () => {
  const ink = { color: '#000' };

  it('keeps the width of the side an inner stroke hides', () => {
    const box = new PathBuilder().moveTo(0, 0).lineTo(100, 0).lineTo(100, 100).lineTo(0, 100).close().build();
    const t = setup(box, { paint: ink, width: 4, align: 'inner', vertexWidths: [10, 20, 10, 10] }, { x: 0, y: 0, width: 100, height: 100 });
    // Halfway along the top it draws twice its right side's 7.5; pulled 2 in, that side is stored 1 wider.
    t.drag([[50, 15], [50, 17]], { alt: true });
    const made = t.widths()![1] as { left: number; right: number };
    expect(made.left).toBeCloseTo(7.5, 5);
    expect(made.right).toBeCloseTo(8.5, 5);
  });

  it('keeps a side neither neighbor sets following the stroke\'s width', () => {
    const t = setup(undefined, { paint: ink, width: 4, vertexWidths: [{ left: 6, right: NaN }, { left: 10, right: NaN }] });
    t.drag([[50, -8], [50, -9]], { alt: true });
    expect(t.widths()![1]).toEqual({ left: 9, right: NaN });
  });

  it('keeps the stored width under a nib edge-on to the path, which draws none of it', () => {
    const t = setup(undefined, { paint: ink, width: 4, nib: { angle: 0, ratio: 0 }, vertexWidths: [10, 20] });
    t.drag([[50, 0], [55, 0]]);
    expect(t.widths()).toEqual([10, 15, 20]);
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

describe('the marks at a corner', () => {
  const CORNER = new PathBuilder().moveTo(0, 0).lineTo(100, 0).lineTo(100, 100).build();
  const BOX = { x: 0, y: 0, width: 100, height: 100 };

  it('reach the tip of a miter, where an Alt-click clears the width and a drag marks its edge', () => {
    const t = setup(CORNER, { paint: { color: '#000' }, width: 4, vertexWidths: [NaN, 20, NaN], varyingWidthJoinThreshold: 100 }, BOX);
    // Pressed on the outer edge beside the corner, and held there.
    t.drag([[95, -9.7], [95, -9.7]], {
      peek: () => {
        const dot = centerOf(t.marks().at(-1)!);
        expect(dot.x - 100).toBeCloseTo(-dot.y);
        expect(dot.x).toBeGreaterThan(108);
      },
      reason: 'cancel',
    });
    const line = boundsOfPath((t.marks()[0] as { path: Path }).path);
    // The edges taper a little into the corner, so the tip is near (110, -10), not on it.
    expect(line.x + line.width).toBeGreaterThan(108);
    expect(line.y).toBeLessThan(-8);
    t.setScale({ x: 8, y: 8 });
    t.altClick(109, -9);
    expect(t.widths()).toBeUndefined();
  });

  it('sit on the edge a press beside the corner takes, which widens the stroke pulled outward', () => {
    const t = setup(CORNER, { paint: { color: '#000' }, width: 20 }, BOX);
    t.drag([[98, -9.6], [98, -19.6]]);
    expect(t.widths()![1]).toBeCloseTo(20 + 20 * Math.SQRT1_2, 4);
  });

  it('leave out a width point the trim leaves undrawn, which no click clears', () => {
    const t = setup(undefined, { paint: { color: '#000' }, width: 4, vertexWidths: [20, NaN], trim: { start: 0.5 } });
    t.hover(75, 6);
    const lines = t.marks().filter((m) => boundsOfPath((m as { path: Path }).path).width < 1);
    // Only the grab's own line, at x 75.
    expect(lines.map((m) => Math.round(centerOf(m).x))).toEqual([75]);
    t.altClick(50, 9);
    t.altClick(0, 5);
    expect(t.widths()).toEqual([20, NaN]);
  });
});
