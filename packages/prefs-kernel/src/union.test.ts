import { describe, expect, it } from 'vitest';
import type { PrefGroup } from './groups';
import type { PrefLeaf, PrefObject } from './schema';
import { applyPrefConditions, prefJudge, prefReader } from './status';
import { prefTaggedAs, prefVariantDefault, prefVariantOf, type PrefUnion } from './union';

const num = (name: string, extra: Partial<PrefLeaf> = {}): PrefLeaf =>
  ({ kind: 'number', name, description: '', default: 0, ...extra }) as PrefLeaf;
const variant = (children: PrefObject['children']): PrefObject => ({ kind: 'object', name: 'V', description: '', default: {}, children });

describe('a union whose tag is dotted', () => {
  const fill: PrefUnion = {
    kind: 'union', name: 'Fill', description: '', tag: 'paint.type', default: { paint: { type: 'radial' } },
    variants: { linear: variant({ angle: num('Angle', { enableIf: { path: 'never' } }) }), radial: variant({ angle: num('Angle') }) },
  };

  it('reads and writes the tag as a field of a field', () => {
    expect(prefVariantOf(fill, { paint: { type: 'radial' } })?.[0]).toBe('radial');
    expect(prefVariantOf(fill, { 'paint.type': 'radial' })).toBeUndefined();
    expect(prefVariantDefault(fill, 'linear')).toEqual({ paint: { type: 'linear' } });
    expect(prefTaggedAs(fill, { angle: 3, paint: { gloss: 1 } }, 'radial')).toEqual({ angle: 3, paint: { gloss: 1, type: 'radial' } });
  });

  it('takes its status from the variant the nested tag names', () => {
    const schema: PrefGroup = { name: '', children: { fill } };
    const holds = prefJudge(schema, prefReader(schema, { fill: { paint: { type: 'radial' } } }));
    expect(applyPrefConditions(schema, holds).disabled.has('fill.angle')).toBe(false);
  });
});
