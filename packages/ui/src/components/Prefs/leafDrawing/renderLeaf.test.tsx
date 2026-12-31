import { render } from '@testing-library/react';
import type { PrefLeaf, PrefUnion } from '@weasel-js/prefs';
import type { PropertyControlProps } from '../../Properties/PropertyField';
import { expect, it } from 'vitest';
import type { LeafContext } from '../../PrefsSource/types';
import { entryContext, renderLeaf, renderNestedLeaf, type LeafParts } from './renderLeaf';

const union: PrefUnion = {
  kind: 'union', name: 'Shape', description: '', tag: 'type', default: { type: 'box', side: 1 },
  variants: { box: { kind: 'object', name: 'Box', description: '', default: { side: 1 }, children: { side: { kind: 'number', name: 'Side', description: '', default: 1 } } } },
};

it("keeps a union's tag on what its variant's fields write through drafts, as through update", () => {
  const written: unknown[] = [];
  const writer: LeafContext['update'] = (fn) => { written.push(fn(undefined, undefined)); };
  const ctx = {
    path: 'shape', pref: union, value: { type: 'box', side: 1 }, mixed: false, unset: false, each: [],
    update: writer, setValue: () => {}, drafts: { update: writer, setValue: () => {} },
  } as unknown as LeafContext;
  let inner: LeafContext | undefined;
  const parts = { surface: 'form', object: (c: LeafContext) => { inner = c; return null; }, control: () => null } as unknown as LeafParts;
  render(<>{renderLeaf(ctx, parts)}</>);
  inner!.update(() => ({ side: 2 }));
  inner!.drafts!.update(() => ({ side: 3 }));
  expect(written).toEqual([{ side: 2, type: 'box' }, { side: 3, type: 'box' }]);
});

it("drafts an entry of a list as the list with that entry replaced, and a map's through the writer handed in, cancel passing through", () => {
  const item = { kind: 'number', name: 'Gain', description: '', default: 0 } as PrefLeaf;
  const drafted: unknown[] = [];
  const cancel = (): void => {};
  const over = (value: unknown) => ({
    path: 'gains', pref: { kind: 'list', name: 'Gains', description: '', default: [], item }, value, mixed: false, unset: false, each: [value],
    update: () => {}, setValue: () => {}, drafts: { update: () => {}, setValue: (v: unknown) => drafted.push(v), cancel },
  }) as unknown as LeafContext;
  const listEntry = entryContext(over([1, 2, 3]), 1, item, 2, () => {});
  listEntry.drafts!.setValue(5);
  listEntry.drafts!.update((prev) => (prev as number) + 1);
  entryContext(over({ a: 1, b: 2 }), 'b', item, 2, () => {}, undefined, (v) => drafted.push({ map: v })).drafts!.setValue(5);
  // A map's editor builds an entry's draft from its rows; with none handed in there is no draft to write.
  expect(entryContext(over({ a: 1, b: 2 }), 'b', item, 2, () => {}).drafts).toBeUndefined();
  expect(drafted).toEqual([[1, 5, 3], [1, 3, 3], { map: 5 }]);
  expect(listEntry.drafts!.cancel).toBe(cancel);
});

it("keeps None, a null paint, on a paint entry of a list rather than reading it back as the default", () => {
  const paint = { kind: 'paint', name: 'Swatch', description: '', default: { kind: 'solid', color: '#ff0000ff' } } as PrefLeaf;
  const list = { kind: 'list', name: 'Swatches', description: '', default: [], item: paint } as PrefLeaf;
  const ctx = { path: 'swatches', pref: list, value: [null], mixed: false, unset: false, each: [[null]], source: { valueAt: () => ({ value: undefined }) }, update: () => {}, setValue: () => {} } as unknown as LeafContext;
  const set: unknown[] = [];
  let field: PropertyControlProps | undefined;
  const parts = { surface: 'panel', object: () => null, control: (f: PropertyControlProps) => { field = f; return null; } } as unknown as LeafParts;
  render(<>{renderNestedLeaf(entryContext(ctx, 0, paint, null, (v) => set.push(v)), parts)}</>);
  expect(field).toMatchObject({ value: null });
  (field as { onChange: (v: unknown) => void }).onChange(null);
  expect(set).toEqual([null]);
});

it("reads a union whose stored tag names no variant as the union's default, its fields and what they write included", () => {
  const written: unknown[] = [];
  const ctx = {
    path: 'shape', pref: union, value: { type: 'gone', radius: 4 }, mixed: false, unset: false, each: [{ type: 'gone', radius: 4 }],
    update: (fn: (prev: unknown) => unknown) => { written.push(fn({ type: 'gone', radius: 4 })); }, setValue: () => {},
  } as unknown as LeafContext;
  let inner: LeafContext | undefined;
  const parts = { surface: 'form', object: (c: LeafContext) => { inner = c; return null; }, control: () => null } as unknown as LeafParts;
  render(<>{renderLeaf(ctx, parts)}</>);
  expect(inner?.value).toEqual({ type: 'box', side: 1 });
  inner!.update((prev) => ({ ...(prev as object), side: 2 }));
  expect(written).toEqual([{ type: 'box', side: 2 }]);
});

it("reads every target of a selection whose tag names no variant as the union's default, as one target alone reads it", () => {
  const single = (held: unknown): unknown => {
    let out: unknown;
    const ctx = {
      path: 'shape', pref: union, value: held, mixed: false, unset: false, each: [held],
      update: (fn: (prev: unknown) => unknown) => { out = fn(held); }, setValue: () => {},
    } as unknown as LeafContext;
    let inner: LeafContext | undefined;
    const parts = { surface: 'form', object: (c: LeafContext) => { inner = c; return null; }, control: () => null } as unknown as LeafParts;
    render(<>{renderLeaf(ctx, parts)}</>);
    inner!.update((prev) => ({ ...(prev as object), side: ((prev as { side: number }).side) + 1 }));
    return out;
  };
  for (const targets of [[{ type: 'gone', radius: 4 }, { type: 'old', r: 2 }], [{ type: 'gone', radius: 4 }, { type: 'box', side: 3 }]]) {
    const written: unknown[] = [];
    const ctx = {
      path: 'shape', pref: union, value: targets[0], mixed: true, unset: false, each: targets,
      update: (fn: (prev: unknown) => unknown) => { written.push(...targets.map((t) => fn(t))); }, setValue: () => {},
    } as unknown as LeafContext;
    let inner: LeafContext | undefined;
    const parts = { surface: 'form', object: (c: LeafContext) => { inner = c; return null; }, control: () => null } as unknown as LeafParts;
    render(<>{renderLeaf(ctx, parts)}</>);
    expect(inner?.each).toEqual(targets.map((t) => (t.type === 'box' ? t : union.default)));
    inner!.update((prev) => ({ ...(prev as object), side: ((prev as { side: number }).side) + 1 }));
    expect(written).toEqual(targets.map(single));
  }
});

