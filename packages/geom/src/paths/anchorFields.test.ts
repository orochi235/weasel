import { describe, expect, it } from 'vitest';
import { PathBuilder } from './builder';
import { pathToAnchors } from './anchors';
import { readAnchorFields, writeAnchorField, type NumberEntry } from './anchorFields';
import { anchorSymmetry } from './anchorSymmetry';

const path = () => new PathBuilder().moveTo(0, 0).curveTo(10, 0, 20, 10, 20, 20).lineTo(0, 20).build();

describe('readAnchorFields', () => {
  it('shows a shared value, null where the anchors differ, and no handles for several', () => {
    const set = pathToAnchors(path());
    expect(readAnchorFields(set, [1, 2])).toEqual({ x: null, y: 20 });
    expect(readAnchorFields(set, [])).toEqual({});
  });

  it("gives a lone anchor its handles' position, angle, and length", () => {
    const f = readAnchorFields(pathToAnchors(path()), [0]);
    expect(f).toMatchObject({ x: 0, y: 0, outX: 10, outY: 0, outAngle: 0, outLength: 10 });
    expect(f).not.toHaveProperty('inX');
    const g = readAnchorFields(pathToAnchors(path()), [1]);
    // The in handle at (20, 10) points straight up from (20, 20) as drawn.
    expect(g.inAngle).toBeCloseTo(90);
    expect(g.inLength).toBeCloseTo(10);
  });
});

describe('writeAnchorField', () => {
  it('sets every selected anchor to a value, carrying its handles', () => {
    const set = pathToAnchors(path());
    expect(writeAnchorField(set, [1, 2], 'x', { to: 5 })).toBe(true);
    expect(set.anchors[0].map((a) => a.x)).toEqual([0, 5, 5]);
    expect(set.anchors[0][1].inHandle).toEqual({ x: 5, y: 10 });
  });

  it('offsets each by its own amount', () => {
    const set = pathToAnchors(path());
    writeAnchorField(set, [0, 2], 'y', { by: -5 });
    expect(set.anchors[0].map((a) => a.y)).toEqual([-5, 20, 15]);
    expect(writeAnchorField(set, [0], 'y', { by: 0 })).toBe(false);
  });

  it('turns a handle about its anchor keeping its length, and stretches it keeping its angle', () => {
    const set = pathToAnchors(path());
    writeAnchorField(set, [0], 'outAngle', { to: 90 });
    expect(set.anchors[0][0].outHandle!.x).toBeCloseTo(0);
    expect(set.anchors[0][0].outHandle!.y).toBeCloseTo(-10);
    writeAnchorField(set, [0], 'outLength', { by: 5 });
    expect(set.anchors[0][0].outHandle!.y).toBeCloseTo(-15);
  });

  it('skips an anchor without the handle, and leaves the other handle alone', () => {
    const set = pathToAnchors(path());
    expect(writeAnchorField(set, [2], 'inX', { to: 3 })).toBe(false);
    writeAnchorField(set, [1], 'inX', { to: 3 });
    expect(set.anchors[0][1].inHandle).toEqual({ x: 3, y: 10 });
    expect(set.anchors[0][1].outHandle).toBeUndefined();
  });

  it("turns a smooth anchor's opposite handle with it, mirrored as a drag mirrors it", () => {
    // (50, 0) is smooth: in at (40, 0), out at (70, 0), on one line through it.
    const set = pathToAnchors(new PathBuilder().moveTo(0, 0).curveTo(10, 0, 40, 0, 50, 0).curveTo(70, 0, 90, 0, 100, 0).build());
    writeAnchorField(set, [1], 'outAngle', { to: 90 });
    const a = set.anchors[0][1];
    expect(a.outHandle!.x).toBeCloseTo(50);
    expect(a.outHandle!.y).toBeCloseTo(-20);
    expect(a.inHandle!.x).toBeCloseTo(50);
    expect(a.inHandle!.y).toBeCloseTo(20);
  });

  it('leaves both handles alone when a handle field is entered at the value it shows', () => {
    const set = { anchors: [[{ x: 0, y: 0, inHandle: { x: 0, y: 6 }, outHandle: { x: 0, y: -3 } }, { x: 10, y: 0 }]], closed: [false] };
    expect(writeAnchorField(set, [0], 'outLength', { to: 3 })).toBe(false);
    expect(writeAnchorField(set, [0], 'outAngle', { by: 0 })).toBe(false);
    expect(set.anchors[0][0]).toEqual({ x: 0, y: 0, inHandle: { x: 0, y: 6 }, outHandle: { x: 0, y: -3 } });
  });

  it("leaves a corner anchor's opposite handle where it is", () => {
    const set = pathToAnchors(new PathBuilder().moveTo(0, 0).curveTo(10, 0, 40, 10, 50, 0).curveTo(70, 0, 90, 0, 100, 0).build());
    writeAnchorField(set, [1], 'outAngle', { to: 90 });
    expect(set.anchors[0][1].inHandle).toEqual({ x: 40, y: 10 });
  });
});

describe('writeAnchorField under a symmetry', () => {
  it('adds a `by` once to handles of an anchor and its image when both are selected', () => {
    // A two-anchor closed curve, its own image under a half turn about (10, 0).
    const set = {
      anchors: [[
        { x: 0, y: 0, inHandle: { x: 0, y: 5 }, outHandle: { x: 0, y: -5 } },
        { x: 20, y: 0, inHandle: { x: 20, y: -5 }, outHandle: { x: 20, y: 5 } },
      ]],
      closed: [true],
    };
    const halfTurn = anchorSymmetry(set, [-1, 0, 0, -1, 20, 0])!;
    expect(halfTurn).not.toBeNull();
    expect(writeAnchorField(set, [0, 1], 'outLength', { by: 5 }, [halfTurn])).toBe(true);
    expect(set.anchors[0][0].outHandle).toEqual({ x: 0, y: -10 });
    expect(set.anchors[0][1].outHandle).toEqual({ x: 20, y: 10 });
  });

  it('reports no change when the symmetry holds a typed position where it is', () => {
    const set = { anchors: [[{ x: -10, y: 5 }, { x: 0, y: 0 }, { x: 10, y: 5 }]], closed: [false] };
    const mirror = anchorSymmetry(set, [-1, 0, 0, 1, 0, 0])!;
    expect(writeAnchorField(set, [1], 'x', { to: 5 }, [mirror])).toBe(false);
    expect(set.anchors[0][1]).toEqual({ x: 0, y: 0 });
  });

  it('sets every selected anchor to a typed position, one already there included', () => {
    const set = { anchors: [[{ x: -10, y: 0 }, { x: 0, y: 10 }, { x: 10, y: 0 }]], closed: [false] };
    const mirror = anchorSymmetry(set, [-1, 0, 0, 1, 0, 0])!;
    expect(writeAnchorField(set, [0, 2], 'x', { to: 10 }, [mirror])).toBe(true);
    expect(set.anchors[0].map((a) => a.x)).toEqual([10, 0, 10]);
  });

  it('moves each selected handle by its own entry, whatever order the selection lists them in', () => {
    const strokes = () => ({
      anchors: [
        [{ x: -10, y: 10, outHandle: { x: -10, y: 5 } }, { x: -10, y: -10, inHandle: { x: -10, y: -5 } }],
        [{ x: 10, y: 10, outHandle: { x: 10, y: 5 } }, { x: 10, y: -10, inHandle: { x: 10, y: -5 } }],
      ],
      closed: [false, false],
    });
    for (const order of [[0, 2], [2, 0]]) {
      const set = strokes();
      writeAnchorField(set, order, 'outX', { by: 2 }, [anchorSymmetry(set, [-1, 0, 0, 1, 0, 0])!]);
      expect([set.anchors[0][0].outHandle, set.anchors[1][0].outHandle]).toEqual([{ x: -8, y: 5 }, { x: 12, y: 5 }]);
    }
  });

  it('sets every selected handle to a typed position, one already there included', () => {
    // Two strokes, each the other's mirror image about x = 0, walked the same way.
    const set = {
      anchors: [
        [{ x: -10, y: 0, outHandle: { x: -4, y: 0 } }, { x: -10, y: 20, inHandle: { x: -4, y: 20 } }],
        [{ x: 10, y: 0, outHandle: { x: 4, y: 0 } }, { x: 10, y: 20, inHandle: { x: 4, y: 20 } }],
      ],
      closed: [false, false],
    };
    const mirror = anchorSymmetry(set, [-1, 0, 0, 1, 0, 0])!;
    expect(writeAnchorField(set, [0, 2], 'outX', { to: 4 }, [mirror])).toBe(true);
    expect([set.anchors[0][0].outHandle, set.anchors[1][0].outHandle]).toEqual([{ x: 4, y: 0 }, { x: 4, y: 0 }]);
  });

  it('leaves every handle alone when a length is entered at the value it shows', () => {
    const smooth = () => [{ x: 0, y: 0, inHandle: { x: 0, y: 6 }, outHandle: { x: 0, y: -3 } }, { x: 10, y: 0 }];
    const set = { anchors: [smooth()], closed: [false] };
    const identity = anchorSymmetry(set, [1, 0, 0, 1, 0, 0])!;
    expect(writeAnchorField(set, [0], 'outLength', { to: 3 }, [identity])).toBe(false);
    expect(set.anchors).toEqual([smooth()]);
  });
});

describe('NumberEntry', () => {
  it('takes exactly one of `to` and `by`', () => {
    const one: NumberEntry[] = [{ to: 1 }, { by: 2 }, { to: 1, by: undefined }];
    // @ts-expect-error -- an entry naming both is ambiguous, and the action would discard it.
    const both: NumberEntry = { to: 1, by: 2 };
    expect(one).toHaveLength(3);
    expect(both).toBeDefined();
    const set = pathToAnchors(path());
    expect(writeAnchorField(set, [1], 'x', { to: 5, by: undefined })).toBe(true);
    expect(set.anchors[0][1].x).toBe(5);
  });
});
