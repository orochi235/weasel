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

  it('takes hideSources only when an effect is made, and foundHidden never', () => {
    expectTypeOf<ActionParamsOf<'textAlong'>>().toHaveProperty('hideSources');
    expectTypeOf<ActionParamsOf<'textAlong'>>().not.toHaveProperty('foundHidden');
    expectTypeOf<ActionParamsOf<'tween'>>().not.toHaveProperty('foundHidden');
    expectTypeOf<ActionParamsOf<'editPathEffect'>>().not.toHaveProperty('hideSources');
    expectTypeOf<ActionParamsOf<'editPathEffect'>>().not.toHaveProperty('foundHidden');
    expectTypeOf<Extract<ActionParamsOf<'editPathEffect'>, { kind?: undefined }>>().toHaveProperty('steps');
    expectTypeOf<Extract<ActionParamsOf<'editPathEffect'>, { kind: 'tween' }>>().toHaveProperty('steps');
  });

  it('takes, for Edit Path Effect naming a kind, that kind\'s settings only', () => {
    expectTypeOf<{ kind: 'tween'; steps: 5; reverse: 'auto' }>().toMatchTypeOf<ActionParamsOf<'editPathEffect'>>();
    expectTypeOf<{ kind: 'repeatAlong'; spacing: 10; ids: string[] }>().toMatchTypeOf<ActionParamsOf<'editPathEffect'>>();
    expectTypeOf<{ steps: 5; spacing: 10 }>().toMatchTypeOf<ActionParamsOf<'editPathEffect'>>();
    // @ts-expect-error -- steps belongs to a tween, not a repeat.
    const mismatched: ActionParamsOf<'editPathEffect'> = { kind: 'repeatAlong', steps: 8 };
    // @ts-expect-error -- size belongs to roughen and zigzag, not a tween.
    const other: ActionParamsOf<'editPathEffect'> = { kind: 'tween', size: 3 };
    void mismatched;
    void other;
  });
});
