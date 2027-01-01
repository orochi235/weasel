import { describe, expect, it } from 'vitest';
import type { PrefCondition, PrefLeaf, PrefSection } from '@weasel-js/prefs';
import { conditionedSections, selectionJudge } from './conditions';
import { panelRowsOf } from './model';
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

describe('conditions across several kinds', () => {
  const flag = (name: string, extra: Record<string, unknown> = {}): PrefLeaf =>
    ({ kind: 'boolean', name, description: '', default: false, ...extra }) as PrefLeaf;
  const act = (extra: Record<string, unknown>): PrefLeaf => ({ kind: 'action', name: 'Go', description: '', default: undefined, action: 'go', ...extra }) as unknown as PrefLeaf;
  const judge = (schemas: Record<string, PrefSection['members']>, data: Array<[kind: string, Record<string, unknown>]>, keepHidden = false) =>
    conditionedSections(
      data.map(([kind]) => kind),
      Object.entries(schemas).map(([name, members]) => ({ name, schema: { name, members } })),
      data.map(([, record]) => recordOf(record)),
      false,
      keepHidden,
    );
  const drawn = (sections: ReturnType<typeof judge>['sections']): string[] => sections.flatMap(panelRowsOf).flatMap((row) => row.leaves.map((l) => l.path));

  it('reads each record under its own kind\'s defaults', () => {
    const { disabled } = judge({
      a: { 'data.editable': flag('Editable', { default: true, absentIsDefault: true }), 'data.radius': num('Radius', { enableIf: { path: 'data.editable' } }) },
      b: { 'data.editable': flag('Editable', { default: false, absentIsDefault: true }), 'data.radius': num('Radius', { enableIf: { path: 'data.editable' } }) },
    }, [['a', {}], ['b', { editable: true }]]);
    expect(disabled.has('data.radius')).toBe(false);
  });

  it('judges each kind\'s condition over its own records only', () => {
    const { disabled } = judge({
      a: { 'data.on': flag('On'), 'data.size': num('Size', { enableIf: { path: 'data.on' } }) },
      b: { 'data.on': flag('On'), 'data.size': num('Size') },
    }, [['a', { on: true }], ['b', { on: false }]]);
    expect(disabled.has('data.size')).toBe(false);
  });

  it('disables a shared field where any kind disables it', () => {
    const { disabled } = judge({
      a: { 'data.on': flag('On'), 'data.size': num('Size', { enableIf: { path: 'data.on' } }) },
      b: { 'data.on': flag('On'), 'data.size': num('Size') },
    }, [['a', { on: false }], ['b', { on: true }]]);
    expect(disabled.has('data.size')).toBe(true);
  });

  it('hides a shared field only where every kind hides it, keeping hidden or not', () => {
    const schemas = {
      a: { 'data.x': flag('X'), 'data.y': flag('Y'), 'data.size': num('Size', { showIf: { path: 'data.x' } }) },
      b: { 'data.x': flag('X'), 'data.y': flag('Y'), 'data.size': num('Size', { showIf: { path: 'data.y' } }) },
    };
    const shownByOne = judge(schemas, [['a', { x: true }], ['b', { y: false }]], true);
    expect(shownByOne.hidden.has('data.size')).toBe(false);
    expect(drawn(judge(schemas, [['a', { x: true }], ['b', { y: false }]]).sections)).toContain('data.size');
    const hiddenByBoth = judge(schemas, [['a', { x: false }], ['b', { y: false }]], true);
    expect(hiddenByBoth.hidden.has('data.size')).toBe(true);
    expect(drawn(hiddenByBoth.sections)).toContain('data.size');
    expect(drawn(judge(schemas, [['a', { x: false }], ['b', { y: false }]]).sections)).not.toContain('data.size');
  });

  it('presses a shared action only where every kind has it active', () => {
    const schemas = {
      a: { 'data.armed': flag('Armed'), 'data.busy': flag('Busy'), go: act({ activeIf: { path: 'data.armed' } }) },
      b: { 'data.armed': flag('Armed'), 'data.busy': flag('Busy'), go: act({ activeIf: { path: 'data.busy' } }) },
    };
    expect(judge(schemas, [['a', { armed: true }], ['b', { armed: true, busy: false }]]).active.has('go')).toBe(false);
    expect(judge(schemas, [['a', { armed: true }], ['b', { busy: true }]]).active.has('go')).toBe(true);
  });

  it('keeps an object whose field one kind hides and another shows, the field marked by neither', () => {
    const box = (showIf: Record<string, unknown>) => ({ kind: 'object', name: 'Box', description: '', default: {},
      children: { gap: num('Gap', { showIf }), pad: num('Pad') } }) as unknown as PrefLeaf;
    const schemas = {
      a: { 'data.x': flag('X'), 'data.box': box({ path: 'data.x' }) },
      b: { 'data.x': flag('X'), 'data.box': box({ path: 'data.x' }) },
    };
    const both = judge(schemas, [['a', { x: true }], ['b', { x: false }]], true);
    expect(drawn(both.sections)).toContain('data.box');
    expect(both.hidden.has('data.box.gap')).toBe(false);
    const pruned = judge(schemas, [['a', { x: false }], ['b', { x: false }]]);
    const leaf = pruned.sections.flatMap(panelRowsOf).flatMap((row) => row.leaves).find((l) => l.path === 'data.box')!;
    expect(Object.keys((leaf.leaf as unknown as { children: object }).children)).toEqual(['pad']);
  });
});

it('compares an unset encoded field through its encoding', () => {
  const flag: PrefLeaf = {
    kind: 'boolean', name: '', description: '', default: true, absentIsDefault: true,
    encoding: { read: (stored: unknown) => stored === undefined, write: (on: boolean) => on },
  };
  const schema: PrefSection = { name: '', members: { 'data.flag': flag } };
  expect(holds(schema, {}, { path: 'data.flag', is: true })).toBe(true);
});
