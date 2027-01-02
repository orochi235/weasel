import { describe, expect, it } from 'vitest';
import type { PrefGroup, PrefLeaf, PrefList, PrefSection } from '@weasel-js/prefs';
import { conditionLeaves, leafKey, conditionLeafOf } from './conditionLeaves';

const flag: PrefLeaf = { kind: 'boolean', name: 'On', description: '', default: false };
const count: PrefLeaf = { kind: 'number', name: 'Count', description: '', default: 0 };
const mode = { kind: 'enum', name: 'Mode', description: '', default: 'a', options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] } as PrefLeaf;

describe('the leaves a condition may read', () => {
  it('lists each leaf holding a value by the path it is read at, a field of an object leaf among them', () => {
    const root: PrefGroup = { name: 'Root', children: {
      view: { name: 'View', children: {
        on: flag,
        rule: { kind: 'separator', name: '', description: '', default: undefined },
        stroke: { kind: 'object', name: 'Stroke', description: '', default: {}, children: { width: count } } as PrefLeaf,
      } },
    } };
    expect(conditionLeaves(root).map((l) => l.path)).toEqual(['view.on', 'view.stroke', 'view.stroke.width']);
  });

  it('names a section root\'s leaf by its own key', () => {
    const node: PrefSection = { name: 'Properties', members: { pose: { name: 'Pose', members: { 'pose.x': count } }, 'data.on': flag } };
    expect(conditionLeaves(node).map((l) => l.path)).toEqual(['pose.x', 'data.on']);
  });
});

describe('the entry a condition\'s node is drawn in', () => {
  const phase = { kind: 'object', name: 'Phase', description: '', default: {}, children: { mode, count } } as PrefLeaf;
  const phases = { kind: 'list', name: 'Phases', description: '', default: [], item: phase } as PrefList;
  const root: PrefGroup = { name: 'Root', children: { mode, phases } };

  it('offers its own fields first, read from the entry, and then the schema\'s leaves', () => {
    expect(conditionLeaves(root, phases).map(({ path, from }) => [path, from])).toEqual([
      ['mode', 'item'], ['count', 'item'], ['mode', undefined], ['phases', undefined],
    ]);
    expect(conditionLeaves(root).map(({ path, from }) => [path, from])).toEqual([['mode', undefined], ['phases', undefined]]);
  });

  it('tells a field of the entry from a root pref at the same path', () => {
    const leaves = conditionLeaves(root, phases);
    const [inEntry, , atRoot] = leaves;
    expect(leafKey(inEntry!)).not.toBe(leafKey(atRoot!));
    expect(conditionLeafOf(leaves, { from: 'item', path: 'mode', is: 'a' })).toBe(inEntry);
    expect(conditionLeafOf(leaves, { path: 'mode', is: 'a' })).toBe(atRoot);
  });
});

describe('the group a condition\'s node is declared in', () => {
  const root: PrefGroup = { name: 'Root', children: { grid: { name: 'Grid', children: { visible: flag, count } }, mode } };

  it('offers the leaves inside the group, read from the group, before the schema\'s', () => {
    const leaves = conditionLeaves(root, undefined, undefined, 'grid');
    expect(leaves.map(({ path, from }) => [path, from])).toEqual([
      ['visible', 'group'], ['count', 'group'], ['grid.visible', undefined], ['grid.count', undefined], ['mode', undefined],
    ]);
    expect(conditionLeafOf(leaves, { from: 'group', path: 'visible', is: true })?.leaf).toBe(flag);
  });
});

describe('a union\'s fields', () => {
  const variant = (name: string, children: Record<string, PrefLeaf>) => ({ kind: 'object', name, description: '', default: {}, children });
  const shape = {
    kind: 'union', name: 'Shape', description: '', default: { type: 'circle' }, tag: 'type',
    variants: { circle: variant('Circle', { locked: flag, r: count }), square: variant('Square', { locked: flag, side: count, r: mode }) },
  } as unknown as PrefLeaf;
  const leaves = conditionLeaves({ name: 'Root', children: { shape } });

  it('offers its tag as a choice of its variants', () => {
    expect(conditionLeafOf(leaves, { path: 'shape.type', is: 'circle' })?.leaf).toMatchObject({
      kind: 'enum', options: [{ value: 'circle', label: 'Circle' }, { value: 'square', label: 'Square' }],
    });
  });

  it('offers a field every variant declares with the same kind, and none other', () => {
    expect(leaves.map((l) => l.path)).toEqual(['shape', 'shape.type', 'shape.locked']);
  });
});

describe('a layout\'s group', () => {
  it('offers the dialog\'s settings beneath the group\'s path, read from the group', () => {
    const dialog: PrefGroup = { name: 'Dialog', children: { canvas: { name: 'Canvas', children: { grid: flag } }, mode } };
    const layout: PrefGroup = { name: 'Layout', children: { canvas: { name: 'Canvas', children: {} } } };
    const leaves = conditionLeaves(layout, undefined, dialog, 'canvas');
    expect(leaves.map(({ path, from }) => [path, from])).toEqual([['grid', 'group'], ['canvas.grid', undefined], ['mode', undefined]]);
    expect(conditionLeafOf(leaves, { from: 'group', path: 'grid', is: true })?.leaf).toBe(flag);
  });
});
