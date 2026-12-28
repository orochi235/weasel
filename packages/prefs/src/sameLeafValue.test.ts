import type { PrefLeaf } from '@weasel-js/prefs-schema';
import { describe, expect, it } from 'vitest';
import { prefIsAtReset, readingIsAtReset } from './autoReset';
import { sameLeafValue } from './sameLeafValue';
import { createRecordSource } from './sources/valuesSource';

const leaf = (kind: string, rest: object = {}): PrefLeaf =>
  ({ kind, name: 'Leaf', description: '', default: undefined, ...rest }) as unknown as PrefLeaf;

describe('sameLeafValue', () => {
  const units = { base: 'px', units: { px: 1, in: 96 } };
  it.each<[string, PrefLeaf, unknown, unknown, boolean]>([
    ['a color in another spelling', leaf('color'), '#FFF', '#ffffff', true],
    ['another color', leaf('color'), '#fff', '#fffffe', false],
    ['a color and none', leaf('color'), '#fff', undefined, false],
    ['a paint with its defaults filled in', leaf('paint'), { color: '#f00' }, { kind: 'solid', color: '#ff0000', opacity: 1 }, true],
    ['no paint and a paint', leaf('paint'), null, { color: '#f00' }, false],
    ['a bare number and the base unit', leaf('quantity', { units }), 4, { value: 4, unit: 'px' }, true],
    ['one length in two units', leaf('quantity', { units }), 96, { value: 1, unit: 'in' }, false],
    ['an emptied field of an object', leaf('object', { children: {} }), { a: 1 }, { a: 1, b: undefined }, true],
    ['a color inside an object', leaf('object', { children: { ink: leaf('color') } }), { ink: '#fff' }, { ink: '#ffffff' }, true],
    ['another field inside an object', leaf('object', { children: { ink: leaf('color') } }), { ink: '#fff', w: 1 }, { ink: '#fff', w: 2 }, false],
    ['colors in a list', leaf('list', { item: leaf('color') }), ['#fff', '#000'], ['#ffffff', '#000000'], true],
    ['a longer list', leaf('list', { item: leaf('color') }), ['#fff'], ['#fff', '#000'], false],
    ['off and nothing', leaf('boolean'), false, undefined, false],
    ['empty text and nothing', leaf('string'), '', undefined, false],
  ])('%s', (_, of, a, b, same) => {
    expect(sameLeafValue(of, a, b)).toBe(same);
    expect(sameLeafValue(of, b, a)).toBe(same);
  });

  it('is what a reset is judged by, pinned or on a surface with no auto state, and in a record source', () => {
    const ink = leaf('color', { default: '#fff' });
    expect(prefIsAtReset(ink, { auto: undefined, value: '#ffffff' })).toBe(true);
    expect(prefIsAtReset(ink, { auto: false, value: '#ffffff' })).toBe(true);
    expect(readingIsAtReset(ink, { value: '#ffffff', mixed: false, each: ['#ffffff'] })).toBe(true);
    expect(createRecordSource({ ink }, { ink: '#ffffff' }, undefined).isAtReset?.('ink')).toBe(true);
  });
});
