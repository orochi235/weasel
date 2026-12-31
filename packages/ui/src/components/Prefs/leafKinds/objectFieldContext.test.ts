import { prefValueOrDefault, type PrefLeaf, type PrefObject } from '@weasel-js/prefs';
import { describe, expect, it } from 'vitest';
import type { LeafContext } from '../../PrefsSource/types';
import { leafField } from '../leafDrawing/leafField';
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

it('draws an encoded field a values map marks mixed as mixed, not as the one object it holds reads', () => {
  const dash = {
    kind: 'enum', name: 'Dash', description: '', default: 'solid', control: 'select',
    options: [{ value: 'solid', label: 'Solid' }, { value: 'dashed', label: 'Dashed' }],
    encoding: { read: (stored: unknown) => (stored ? 'dashed' : 'solid'), write: (option: string) => option === 'dashed' },
  } as PrefLeaf;
  const dashed = { ...stroke, children: { dash } } as PrefObject;
  const ctx = {
    path: 'stroke', pref: dashed, value: { dash: true }, mixed: false, each: [{ dash: true }],
    mixedAt: (at: string) => at === 'stroke.dash', setValueAt: () => {}, update: () => {}, source: { valueAt: () => ({ value: undefined }) },
  } as unknown as LeafContext;
  const field = leafField(objectFieldContext(ctx, 'dash', dash, prefValueOrDefault), 'form');
  expect(field).toMatchObject({ mixed: true, value: undefined });
});
