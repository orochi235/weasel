import { describe, expect, it } from 'vitest';
import { transformSplit } from './transformTarget';

describe('transformSplit', () => {
  it('splits a CSS transform target at its type, past a .transform. in the id', () => {
    expect(transformSplit('label.transform.css:tr|M')).toEqual({ id: 'label', type: 'css:tr|M' });
    expect(transformSplit('label.transform.css:')).toEqual({ id: 'label', type: 'css:' });
    expect(transformSplit('a.transform.b.transform.css:tr|M')).toEqual({ id: 'a.transform.b', type: 'css:tr|M' });
  });

  it('leaves alone a property of an element whose id only looks like one', () => {
    expect(transformSplit('label.transform.css:accent.opacity')).toBeNull();
  });
});
