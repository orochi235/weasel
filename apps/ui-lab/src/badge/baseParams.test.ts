import { f } from '@weasel-js/labkit';
import { describe, expect, it } from 'vitest';
import { baseParams } from './baseParams';

const BASES = baseParams(f.custom('badge-spline', {}));

const choices = (leaf: unknown): unknown[] =>
  ((leaf as { annotations: { options?: { value: unknown }[] } }).annotations.options ?? []).map((o) => o.value);

describe("the bases' params", () => {
  it("offer every edge powerline draws, the puzzle tab among them", () => {
    expect(choices(BASES.powerline.leftEdge)).toContain('puzzle');
    expect(choices(BASES.powerline.rightEdge)).toContain('puzzle');
  });
});
