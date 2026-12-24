import type { GlMat3 } from '@weasel-js/geom';
import { describe, expect, expectTypeOf, it } from 'vitest';
import type { StrokeCommand, StrokedPathCommand } from './strokeLengths';
import { resolveStrokeLengths } from './strokeLengths';

const scale075: GlMat3 = Float64Array.from([0.75, 0, 0, 0, 0.75, 0, 0, 0, 1]);
const cmd: StrokedPathCommand = {
  kind: 'path',
  path: { kind: 'rect', x: 0, y: 0, width: 1, height: 1 },
  stroke: { paint: { color: '#000' }, width: { px: 2 }, dash: [3, 3] },
};

describe('resolveStrokeLengths', () => {
  it('snaps a { px } width to the quantized scale by default', () => {
    expect(resolveStrokeLengths(scale075, cmd).cmd.stroke.width).not.toBe(2 / 0.75);
  });

  it('resolves a { px } dash against the exact scale while snapping the width', () => {
    const { stroke } = resolveStrokeLengths(scale075, cmd).cmd;
    expect(stroke.dash?.[0]).toBeCloseTo(3 / 0.75, 12);
  });

  it('resolves against the exact scale with quantize: false', () => {
    const { stroke } = resolveStrokeLengths(scale075, cmd, { quantize: false }).cmd;
    expect(stroke.width).toBeCloseTo(2 / 0.75, 12);
    expect(stroke.dash?.[0]).toBeCloseTo(3 / 0.75, 12);
  });

  it("resolves a { px } stroke's dash offset with its dash", () => {
    const offset = { ...cmd, stroke: { ...cmd.stroke, dashOffset: 1.5 } };
    expect(resolveStrokeLengths(scale075, offset, { quantize: false }).cmd.stroke.dashOffset).toBeCloseTo(1.5 / 0.75, 12);
  });

  it('types each length it rewrote as a number, whatever narrower type it was given', () => {
    const narrow = {
      ...cmd,
      stroke: { paint: { color: '#000' }, width: { px: 2 }, dash: [3, 3] as [3, 3], markerStart: 'arrow', markerEnd: { key: 'arrow', size: { px: 6 } } },
    } as const satisfies StrokeCommand;
    const { cmd: got } = resolveStrokeLengths(scale075, narrow, { quantize: false });
    expectTypeOf(got.stroke.width).toEqualTypeOf<number>();
    expectTypeOf(got.stroke.markerEnd.size).toEqualTypeOf<number>();
    expectTypeOf(got.stroke.markerStart).toEqualTypeOf<'arrow'>();
    expectTypeOf(got.stroke.dash).toEqualTypeOf<number[]>();
    expectTypeOf(got).toExtend<StrokedPathCommand>();
    expectTypeOf(resolveStrokeLengths(scale075, cmd).cmd).toExtend<StrokedPathCommand>();
    expectTypeOf(resolveStrokeLengths(scale075, cmd).cmd.stroke.width).toEqualTypeOf<number | undefined>();
    expect(got.stroke.markerEnd.size).toBeCloseTo(6 / 0.75, 12);
  });
});
