import { describe, expect, it } from 'vitest';
import { PathBuilder } from '@weasel-js/geom';
import { setup } from './girthTool.fixture';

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
});

describe('a Girth drag', () => {
  it('moves a thin nib\'s drawn edge with the pointer', () => {
    // Moving along a flat nib of ratio 0.04, a 100-wide stroke draws 4 wide: its edge sits 2 below the path.
    const t = setup(undefined, { paint: { color: '#000' }, width: 100, nib: { angle: 0, ratio: 0.04 } });
    t.drag([[50, 2], [50, 12]]);
    // Drawn 12 from the path at the nib's 0.04, the stored width is 600.
    expect(t.widths()![1]).toBeCloseTo(600);
  });
});
