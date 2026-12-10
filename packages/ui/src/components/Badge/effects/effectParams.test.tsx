import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { polygonSampler } from '../bases/polygonSampler';
import type { EffectModule } from '../bases/types';
import type { BadgeEffectSpec } from './index';
import Bevel2 from './Bevel2';
import Shadow from './Shadow';
import Sunbeams from './Sunbeams';

const square: [number, number][] = [[0, 0], [100, 0], [100, 100], [0, 100]];

function markup<P>(effect: EffectModule<P>, params: P): string {
  const Component = effect.Component!;
  const { container } = render(
    <svg>
      <Component sampler={polygonSampler(square, 200, 30)} boxW={200} boxH={30} variant="solid" params={params} phase={0} />
    </svg>,
  );
  return container.innerHTML;
}

describe('a bevel2 lightFrom', () => {
  it('throws a RangeError naming the effect for one that is not a number', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => markup(Bevel2 as EffectModule<object>, { lightFrom: 'tl' })).toThrow(/bevel2/);
    vi.restoreAllMocks();
  });

  it('gives every band a shade', () => {
    const c = document.createElement('div');
    c.innerHTML = markup(Bevel2, { lightFrom: 45 });
    for (const band of c.querySelectorAll('g path')) expect(band.getAttribute('class')).toMatch(/^badge-bevel-/);
  });
});

describe('an effect drawn on a badge with no fill', () => {
  for (const [name, effect] of [['shadow', Shadow], ['sunbeams', Sunbeams]] as const) {
    it(`${name} draws nothing on an outline badge`, () => {
      const Component = (effect as EffectModule<object>).Component!;
      const { container } = render(
        <svg>
          <Component sampler={polygonSampler(square, 200, 30)} boxW={200} boxH={30} variant="outline" params={{}} phase={0} />
        </svg>,
      );
      expect(container.querySelector('svg')!.children).toHaveLength(0);
    });
  }
});

describe('an effect spec', () => {
  it("takes only the params of the effect its type names", () => {
    const sheen: BadgeEffectSpec = { type: 'sheen', params: { lightFrom: 'tl' } };
    // @ts-expect-error a number is bevel2's lightFrom, not sheen's
    const crossed: BadgeEffectSpec = { type: 'sheen', params: { lightFrom: 90 } };
    expect([sheen, crossed]).toHaveLength(2);
  });
});
