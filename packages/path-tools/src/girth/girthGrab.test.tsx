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
