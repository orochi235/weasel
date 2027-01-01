import { describe, expect, it } from 'vitest';
import { effectOf } from './sceneMetaEffect';

const read = (effect: Record<string, unknown>, sourceCount: number) => effectOf({
  effect: JSON.stringify(effect),
  'depends-on': JSON.stringify(Array.from({ length: sourceCount }, (_, i) => String(i))),
});

describe('saved path effect parameters', () => {
  it.each([
    ['roughen', 'size', 1],
    ['zigzag', 'size', 1],
    ['puckerBloat', 'amount', 1],
    ['tween', 'steps', 2],
  ] as const)('requires a numeric %s parameter named %s', (kind, key, sources) => {
    expect(read({ kind }, sources)).toBeNull();
    expect(read({ kind, [key]: '2' }, sources)).toBeNull();
    expect(read({ kind, [key]: 0 }, sources)?.effect).toEqual({ kind, [key]: 0 });
  });

  it.each([
    ['bendAlong', { fit: 'unknown' }],
    ['repeatAlong', { orient: 1 }],
    ['textAlong', { start: '2' }],
  ] as const)('accepts default %s options and checks any supplied options', (kind, invalid) => {
    expect(read({ kind }, 2)?.effect).toEqual({ kind });
    expect(read({ kind, ...invalid }, 2)).toBeNull();
  });

  it('checks options shared by every effect', () => {
    expect(read({ kind: 'zigzag', size: 1, foundHidden: [null] }, 1)).toBeNull();
    expect(read({ kind: 'zigzag', size: 1, hideSources: true, foundHidden: [0] }, 1)).not.toBeNull();
  });
});
