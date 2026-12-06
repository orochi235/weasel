import { prefValueOrDefault, type PrefLeaf, type PrefObject } from '@weasel-js/prefs';
import { describe, expect, it } from 'vitest';
import type { LeafContext } from '../PrefsSource/types';
import { objectFieldContext } from './objectFieldContext';

const width = { kind: 'number', name: 'Width', description: '', default: 1 } as PrefLeaf;
const stroke = { kind: 'object', name: 'Stroke', description: '', default: { width: 1 }, children: { width } } as PrefObject;

/** A selection of targets holding `held`, and what each holds after an edit. */
function selection(held: unknown[]): { ctx: LeafContext; held: unknown[] } {
  const ctx = {
    path: 'stroke', pref: stroke, value: held[0], mixed: false, each: held,
    update: (fn: (prev: unknown) => unknown) => held.forEach((prev, i) => { held[i] = fn(prev); }),
  } as unknown as LeafContext;
  return { ctx, held };
}

describe('objectFieldContext', () => {
  it('leaves a target holding no object alone under an edit relative to its field', () => {
    const { ctx, held } = selection([{ width: 2 }, undefined]);
    const field = objectFieldContext(ctx, 'width', width, prefValueOrDefault);
    field.update((prev) => (typeof prev === 'number' ? prev + 2 : prev));
    expect(held).toEqual([{ width: 4 }, undefined]);
  });

  it('still makes the object where a field is set outright', () => {
    const { ctx, held } = selection([{ width: 2 }, undefined]);
    objectFieldContext(ctx, 'width', width, prefValueOrDefault).setValue(5);
    expect(held).toEqual([{ width: 5 }, { width: 5 }]);
  });
});
