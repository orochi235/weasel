import { describe, expect, it } from 'vitest';
import type { PrefCondition, PrefLeaf, PrefSection } from '@weasel-js/prefs';
import { selectionJudge } from './conditions';
import type { PanelRecord } from './model';

const num = (name: string, extra: Record<string, unknown> = {}): PrefLeaf =>
  ({ kind: 'number', name, description: '', default: 0, ...extra }) as PrefLeaf;
const BOX = {
  kind: 'object', name: 'Box', description: '', default: { weight: 1 },
  children: { gap: num('Gap'), weight: num('Weight', { default: 1, absentIsDefault: true }), pad: num('Pad', { default: 3 }) },
} as unknown as PrefLeaf;

const recordOf = (data: Record<string, unknown>): PanelRecord => ({
  valueAt: (path) => path.split('.').slice(1).reduce<unknown>((at, key) => (at !== null && typeof at === 'object' ? (at as Record<string, unknown>)[key] : undefined), data),
});
const holds = (schema: PrefSection, data: Record<string, unknown>, condition: PrefCondition, over?: PrefSection): boolean =>
  selectionJudge(schema, [recordOf(data)], undefined, over)(condition, 'showIf');

const withBox: PrefSection = { name: 'K', members: { 'data.box': BOX, 'data.size': num('Size', { showIf: { path: 'data.box.weight', atLeast: 1 } }) } };
const weighs = { path: 'data.box.weight', atLeast: 1 };

describe('a condition on a field of an object leaf', () => {
  it('reads a field the object omits as its default where the field says absence means that, as the panel shows it', () => {
    expect(holds(withBox, { box: {} }, weighs)).toBe(true);
    expect(holds(withBox, { box: { weight: 0 } }, weighs)).toBe(false);
  });

  it('reads a field the object omits as nothing where the field does not say so', () => {
    expect(holds(withBox, { box: {} }, { path: 'data.box.pad', atLeast: 1 })).toBe(false);
  });

  it('reads a field of an object the record holds none of as nothing', () => {
    expect(holds(withBox, {}, weighs)).toBe(false);
  });

  it('reads the field the same way through the schema the kind is drawn over', () => {
    const kind: PrefSection = { name: 'K', members: { 'data.size': num('Size') } };
    const over: PrefSection = { name: 'Over', members: { 'data.box': BOX } };
    expect(holds(kind, { box: {} }, weighs, over)).toBe(true);
    expect(holds(kind, {}, weighs, over)).toBe(false);
  });

  it('reads a field of the variant a union holds', () => {
    const union = { kind: 'union', name: 'Fill', description: '', tag: 'type', default: { type: 'a' }, variants: {
      a: { kind: 'object', name: 'A', description: '', default: {}, children: { weight: num('Weight', { default: 1, absentIsDefault: true }) } },
    } } as unknown as PrefLeaf;
    const schema: PrefSection = { name: 'K', members: { 'data.fill': union } };
    expect(holds(schema, { fill: { type: 'a' } }, { path: 'data.fill.weight', atLeast: 1 })).toBe(true);
    expect(holds(schema, { fill: { type: 'b' } }, { path: 'data.fill.weight', atLeast: 1 })).toBe(false);
  });
});
