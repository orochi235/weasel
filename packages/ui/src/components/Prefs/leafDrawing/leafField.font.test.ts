import type { PrefLeaf } from '@weasel-js/prefs';
import { describe, expect, it } from 'vitest';
import type { LeafContext } from '../../PrefsSource/types';
import { leafField } from './leafField';
import { prefFieldProps } from './prefField';

const family = { kind: 'font-family', name: 'Font', description: '', default: 'sans-serif' } as PrefLeaf;
const weight = { kind: 'font-weight', name: 'Weight', description: '', default: 400 } as PrefLeaf;

describe('font fields', () => {
  it('reads a field of an object\'s weight, slant, and family from its object, not the source', () => {
    const nothing = { valueAt: () => ({ value: undefined }) };
    const field = (pref: PrefLeaf, value: unknown) => leafField({
      path: 'label.font', pref, value, mixed: false, unset: false, each: [value], source: nothing,
      siblings: { fontFamily: 'Serif', fontWeight: 700, fontStyle: 'italic' },
      setValue: () => {}, update: () => {},
    } as unknown as LeafContext, 'form');
    expect(field(family, 'Serif')).toMatchObject({ weight: 700, fontStyle: 'italic' });
    expect(field(weight, 700)).toMatchObject({ family: 'Serif' });
  });

  it('previews a family at a weight stored as a CSS string', () => {
    const at = (fontWeight: unknown) => prefFieldProps(family, { value: 'Serif', siblings: { fontWeight }, setValue: () => {} });
    expect(at('bold')).toMatchObject({ weight: 700 });
    expect(at('700')).toMatchObject({ weight: 700 });
  });
});
