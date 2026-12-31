import { describe, expect, it } from 'vitest';
import type { ScaleDef } from './definition';
import { scale, type ScaleParams } from '../engine/derivation/scales';

describe('ScaleDef', () => {
  it('takes exactly one of step, ratio, and factors', () => {
    const steps = ['sm', 'md'];
    const one: ScaleDef[] = [{ steps, base: 4, step: 2 }, { steps, base: 4, ratio: 1.2 }, { steps, base: 4, factors: [1, 2] }];
    // @ts-expect-error a scale needs a rule
    const none: ScaleDef = { steps, base: 4 };
    // @ts-expect-error a scale takes one rule
    const two: ScaleDef = { steps, base: 4, step: 2, ratio: 1.2 };
    for (const s of one) expect(() => scale(steps, s as ScaleParams)).not.toThrow();
    for (const s of [none, two]) expect(() => scale(steps, s as ScaleParams)).toThrow(/exactly one/);
  });
});
