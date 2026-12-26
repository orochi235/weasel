import { describe, expect, it } from 'vitest';
import { createNodeShapes, type NodeShapeEntry, type RectPose } from '@weasel-js/core';
import { withGivenPainters } from './givenPainters';

const painter = (id: string, kind: string): NodeShapeEntry<unknown, RectPose> => ({
  id, matches: (n) => n.kind === kind, paint: () => [],
});

describe('withGivenPainters', () => {
  it('asks a second painter under a repeated id, for the nodes the first declines, in the order given', () => {
    const a = painter('test:note', 'a');
    const between = painter('test:other', 'b');
    const b = painter('test:note', 'b');
    const claims = withGivenPainters(createNodeShapes(), [a, between, b], (shapes) => {
      const first = (kind: string) => shapes.entries().find((e) => e.matches({ kind } as never));
      return [first('a'), first('b')];
    });
    expect(claims).toEqual([a, between]);
    const only = withGivenPainters(createNodeShapes(), [a, b], (shapes) => shapes.entries().find((e) => e.matches({ kind: 'b' } as never)));
    expect(only).toBe(b);
  });

  it('releases every painter it registered', () => {
    const shapes = createNodeShapes();
    const before = shapes.entries().length;
    withGivenPainters(shapes, [painter('test:x', 'a'), painter('test:x', 'b')], () => {});
    expect(shapes.entries()).toHaveLength(before);
  });
});
