import { describe, expectTypeOf, it } from 'vitest';
import { useState } from 'react';
import type { Tagged } from '@weasel-js/quantity';
import { Slider } from './Slider';
import type { RetaggedThumb, SliderProps, Thumb } from './types';

// An edit writes any number into a thumb's value, so what a slider hands back says so: a literal or branded value type
// comes back widened, and a plain or tagged thumb comes back as it went in.

type Brand = number & { readonly brand: 'ms' };

describe('the thumbs a Slider hands back', () => {
  it('widen a literal value type to number', () => {
    type Pinned = { id: string; value: 0 | 100 };
    expectTypeOf<Parameters<NonNullable<SliderProps<Pinned>['onChange']>>[0][number]['value']>().toEqualTypeOf<number>();
    expectTypeOf<RetaggedThumb<Pinned>['id']>().toEqualTypeOf<string>();
  });

  it('widen a branded value type to number', () => {
    expectTypeOf<RetaggedThumb<{ value: Brand }>['value']>().toEqualTypeOf<number>();
    expectTypeOf<Parameters<NonNullable<SliderProps<{ value: Brand }>['renderReadout']>>[0]['value']>().toEqualTypeOf<number>();
  });

  it('keep plain and tagged thumbs assignable to what went in, so a plain setState takes them', () => {
    expectTypeOf<RetaggedThumb<Thumb>>().toMatchTypeOf<Thumb>();
    expectTypeOf<RetaggedThumb<Thumb<Tagged>>>().toMatchTypeOf<Thumb<Tagged>>();
    function Plain() {
      const [thumbs, setThumbs] = useState<Thumb[]>([{ value: 1 }]);
      return <Slider min={0} max={10} thumbs={thumbs} onChange={setThumbs} />;
    }
    function Tagging() {
      const [thumbs, setThumbs] = useState<Thumb<Tagged>[]>([{ value: { value: 1 } }]);
      return <Slider<Thumb<Tagged>> min={0} max={10} thumbs={thumbs} onChange={setThumbs} />;
    }
    expectTypeOf(Plain).toBeFunction();
    expectTypeOf(Tagging).toBeFunction();
  });
});
