import { f } from '@weasel-js/labkit';
import { describe, expect, it } from 'vitest';
import { quatrefoilRadius } from '@weasel-js/ui/components/Badge/geometry';
import { baseParams, QUATREFOIL_PARAMS } from './baseParams';

const BASES = baseParams(f.custom('badge-spline', {}));

const choices = (leaf: unknown): unknown[] =>
  ((leaf as { annotations: { options?: { value: unknown }[] } }).annotations.options ?? []).map((o) => o.value);

describe("the bases' params", () => {
  it("offer every edge powerline draws, the puzzle tab among them", () => {
    expect(choices(BASES.powerline.leftEdge)).toContain('puzzle');
    expect(choices(BASES.powerline.rightEdge)).toContain('puzzle');
  });

  it("stop the quatrefoil's lobe radius where the base stops drawing it", () => {
    const radius = (lobeR: number) => quatrefoilRadius({ lobeR, valleyAt: 0.5 })(1);
    const max = (QUATREFOIL_PARAMS.lobeR as unknown as { annotations: { max: number } }).annotations.max;
    expect(radius(max)).toBeGreaterThan(radius(max - 0.5));
    expect(radius(max + 0.5)).toBeCloseTo(radius(50 * Math.SQRT2));
  });
});
