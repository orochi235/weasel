import { describe, expectTypeOf, it } from 'vitest';
import type { ActionParamsOf, AffordanceHit } from '@weasel-js/routing';
import type { AverageAxis } from '@weasel-js/geom';
import './actionParamSchema';

describe('path-tools action params', () => {
  it('types the params Average, Nudge Anchors, and Remove Pin read', () => {
    expectTypeOf<ActionParamsOf<'averageAnchors'>>().toEqualTypeOf<{ axis?: AverageAxis }>();
    expectTypeOf<ActionParamsOf<'nudgeAnchors.left'>>().toEqualTypeOf<{ magnitude?: 'small' | 'big' }>();
    expectTypeOf<ActionParamsOf<'nudgeAnchors.up'>>().toEqualTypeOf<{ magnitude?: 'small' | 'big' }>();
    expectTypeOf<ActionParamsOf<'pin.removePin'>>().toEqualTypeOf<{ affordance?: AffordanceHit }>();
  });
});
