import { describe, expect, it } from 'vitest';
import type { PrefGroup, PrefLeaf, PrefValueBase } from '@weasel-js/prefs';
import { aggregateAttributes, setObjectField } from './attrAggregate';
import { nodeAt } from './schemaEdit';
import { attributeSchema } from './kindSchemas';

declare module '@weasel-js/prefs-kernel' {
  interface PrefHostKinds {
    boxed: PrefValueBase<'boxed', string> & { frame: object };
    nibbed: PrefValueBase<'nibbed', string> & { pen: unknown };
  }
}

const num = (over: Record<string, unknown> = {}): PrefLeaf =>
  ({ kind: 'number', name: 'N', description: 'd', default: 1, min: 0, ...over }) as PrefLeaf;
const bool: PrefLeaf = { kind: 'boolean', name: 'B', description: 'd', default: false };
const group: PrefGroup = { name: 'G', children: {} };

describe('aggregateAttributes', () => {
  it('is an empty form for no nodes, as after the selection is cleared', () => {
    const none = aggregateAttributes([]);
    expect(none.schema).toEqual({ shared: {}, own: {}, auto: {}, entry: {}, readOnly: [] });
    expect(none.values).toEqual({});
    expect(none.mixed.size).toBe(0);
  });

  it('is the node\'s own schema for one node', () => {
    const one = aggregateAttributes([num()]);
    expect(one.schema).toEqual(attributeSchema(num()));
    expect(one.mixed.size).toBe(0);
    expect(one.kind).toBe('number');
  });

  it('keeps an attribute the nodes agree on, and marks one they do not', () => {
    const both = aggregateAttributes([num(), num({ name: 'Other', min: 5 })]);
    expect(both.values.description).toBe('d');
    expect(both.mixed.has('name')).toBe(true);
    expect(both.mixed.has('min')).toBe(true);
    expect(both.mixed.has('description')).toBe(false);
    expect('name' in both.values).toBe(false);
  });

  it('keeps only the attributes every kind has when the kinds differ', () => {
    const both = aggregateAttributes([num(), bool]);
    expect(Object.keys(both.schema.shared)).toContain('name');
    expect(both.schema.own).not.toHaveProperty('min');
    expect(both.kind).toBeNull();
  });

  it('says there is no kind when a group is among them', () => {
    const both = aggregateAttributes([num(), group]);
    expect(both.kind).toBeUndefined();
    expect(Object.keys(both.schema.shared)).toContain('name');
    expect(both.schema.own).toEqual({});
  });

  const frame = (name: string, description: string) => ({ kind: 'string', name, description, default: '' }) as PrefLeaf;
  const KINDS = {
    boxed: {
      frame: { kind: 'object', name: 'Frame', description: '', default: {}, children: { edge: frame('Edge', ''), fill: frame('Fill', ''), tags: { kind: 'list', name: 'Tags', description: '', default: [], item: frame('', '') } } } as PrefLeaf,
    },
  };
  const boxed = (held: Record<string, unknown>): PrefLeaf => ({ kind: 'boxed', name: 'B', description: '', default: '', frame: held }) as PrefLeaf;

  it('keeps an object attribute whose values disagree, with the fields that agree and a mark on each that does not', () => {
    const both = aggregateAttributes([boxed({ edge: 'thin', fill: 'red' }), boxed({ edge: 'thick', fill: 'red' })], KINDS);
    expect(both.schema.own).toHaveProperty('frame');
    expect(both.values.frame).toEqual({ fill: 'red' });
    expect([...both.mixed]).toEqual(['frame.edge']);
    expect(both.apart).toEqual([]);
  });

  it('sets apart an attribute every node has under a different definition, such as actions firing different unregistered keys', () => {
    const fires = (action: string) => ({ kind: 'action', name: 'A', description: '', default: undefined, action }) as unknown as PrefLeaf;
    const both = aggregateAttributes([fires('old.gone'), fires('older.gone')], {}, undefined, [{ key: 'copy', label: 'Copy' }]);
    expect(both.schema.own).not.toHaveProperty('action');
    expect(both.apart).toContain('action');
  });

  const NIBBED = {
    nibbed: {
      pen: {
        kind: 'object', name: 'Pen', description: '', default: {},
        children: { 'nib.angle': { kind: 'number', name: 'Angle', description: '', default: 0 }, width: { kind: 'number', name: 'Width', description: '', default: 1 } },
      } as PrefLeaf,
    },
  };
  const nibbed = (pen: unknown): PrefLeaf => ({ kind: 'nibbed', name: 'P', description: '', default: '', pen }) as PrefLeaf;

  it('reads a dotted field of an object attribute as a field of a field, agreed or mixed', () => {
    const same = aggregateAttributes([nibbed({ nib: { angle: 30 }, width: 1 }), nibbed({ nib: { angle: 30 }, width: 2 })], NIBBED);
    expect(same.values.pen).toEqual({ nib: { angle: 30 } });
    expect([...same.mixed]).toEqual(['pen.width']);
    const apart = aggregateAttributes([nibbed({ nib: { angle: 30 }, width: 1 }), nibbed({ nib: { angle: 45 }, width: 1 })], NIBBED);
    expect([...apart.mixed]).toEqual(['pen.nib.angle']);
  });

  it('still sets an object attribute apart when a field that disagrees has no mixed state', () => {
    const both = aggregateAttributes([boxed({ tags: ['a'] }), boxed({ tags: ['b'] })], KINDS);
    expect(both.schema.own).not.toHaveProperty('frame');
    expect(both.apart).toEqual(['frame']);
  });
});

describe('setObjectField', () => {
  it('removes an object attribute once its last field is cleared, and builds nothing to clear a field never set', () => {
    const root: PrefGroup = { name: 'R', children: { n: num() } };
    const set = setObjectField(root, ['n'], 'frame.edge', 1);
    expect(nodeAt(set, 'n')).toMatchObject({ frame: { edge: 1 } });
    expect(nodeAt(setObjectField(set, ['n'], 'frame.edge', undefined), 'n')).not.toHaveProperty('frame');
    expect(nodeAt(setObjectField(root, ['n'], 'frame.a.b', undefined), 'n')).not.toHaveProperty('frame');
  });

  it('starts a field edit on a node holding a scalar from what the attribute lifts it to', () => {
    const stroke = {
      kind: 'object', name: 'Stroke', description: '', default: {}, fromScalar: (v: unknown) => ({ paint: v }),
      children: { paint: { kind: 'string', name: 'Paint', description: '', default: '' }, width: { kind: 'number', name: 'Width', description: '', default: 1 } },
    } as unknown as PrefLeaf;
    const kinds = { stroked: { stroke } };
    const node = { kind: 'stroked', name: 'S', description: '', default: '', stroke: 'red' } as unknown as PrefLeaf;
    const root: PrefGroup = { name: 'R', children: { n: node } };
    const set = setObjectField(root, ['n'], 'stroke.width', 2, aggregateAttributes([node], kinds).schema);
    expect(nodeAt(set, 'n')).toMatchObject({ stroke: { paint: 'red', width: 2 } });
  });

  describe('inside a nested object field', () => {
    const field = (kind: string, over: Record<string, unknown> = {}) => ({ kind, name: kind, description: '', default: kind === 'number' ? 0 : '', ...over });
    const nib = { ...field('object'), default: {}, fromScalar: (v: unknown) => ({ angle: v }), children: { angle: field('number'), width: field('number') } };
    const stroke = { ...field('object'), default: {}, fromScalar: (v: unknown) => ({ paint: v }), children: { paint: field('string'), nib, width: field('number') } } as unknown as PrefLeaf;
    const kinds = { stroked: { stroke } };
    const node = (held: unknown) => ({ kind: 'stroked', name: 'S', description: '', default: '', stroke: held }) as unknown as PrefLeaf;

    it('starts from what the field lifts a scalar to, at each level', () => {
      const [a, b] = [node({ nib: 30 }), node({ nib: 45 })];
      const root: PrefGroup = { name: 'R', children: { a, b } };
      const set = setObjectField(root, ['a', 'b'], 'stroke.nib.width', 2, aggregateAttributes([a, b], kinds).schema);
      expect((nodeAt(set, 'a') as unknown as { stroke: unknown }).stroke).toEqual({ nib: { angle: 30, width: 2 } });
      expect((nodeAt(set, 'b') as unknown as { stroke: unknown }).stroke).toEqual({ nib: { angle: 45, width: 2 } });
    });

    it('keeps a scalar parent\'s lifted fields when a field it does not hold is cleared', () => {
      const scalar = { ...stroke, children: { paint: field('string'), nib: { ...nib, fromScalar: (v: unknown) => ({ paint: v }), children: { paint: field('string'), width: field('number') } } } } as unknown as PrefLeaf;
      const [a, b] = [node({ nib: 'red' }), node({ nib: { width: 3 } })];
      const root: PrefGroup = { name: 'R', children: { a, b } };
      const set = setObjectField(root, ['a', 'b'], 'stroke.nib.width', undefined, aggregateAttributes([a, b], { stroked: { stroke: scalar } }).schema);
      expect((nodeAt(set, 'a') as unknown as { stroke: unknown }).stroke).toEqual({ nib: { paint: 'red' } });
      expect(nodeAt(set, 'b')).not.toHaveProperty('stroke');
    });
  });
});
