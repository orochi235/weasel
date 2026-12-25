import { describe, expect, it } from 'vitest';
import type { PrefLeaf, PrefSection } from '@weasel-js/prefs';
import { effectiveSections, panelRowsOf } from './model';

const num = (name: string, extra: Record<string, unknown> = {}): PrefLeaf =>
  ({ kind: 'number', name, description: '', default: 0, ...extra }) as PrefLeaf;
const paths = (schemas: Record<string, PrefSection>): string[] =>
  effectiveSections(Object.keys(schemas), Object.entries(schemas).map(([name, schema]) => ({ name, schema })))
    .flatMap(panelRowsOf).flatMap((row) => row.leaves.map((l) => l.path));

describe('effectiveSections across kinds', () => {
  it('shares a leaf whose kinds differ only in how it is drawn', () => {
    expect(paths({
      rect: { name: 'Rect', members: { 'data.w': num('Width', { max: 9, icon: 'a', pair: { with: 'data.h' } }), 'data.h': num('Height') } },
      star: { name: 'Star', members: { 'data.w': num('Size', { max: 9, description: 'Across' }), 'data.h': num('Tall') } },
    })).toEqual(['data.w', 'data.h']);
  });

  it('leaves out a leaf whose kinds read, bound, or reset it differently', () => {
    const rect: PrefSection = { name: 'Rect', members: {
      'data.radius': num('Radius', { max: 50, absentIsDefault: true }),
      'data.mode': { kind: 'enum', name: 'Mode', description: '', default: 'a', options: [{ value: 'a', label: 'A' }] } as PrefLeaf,
      'data.style': { kind: 'object', name: 'Style', description: '', default: {}, children: { size: num('Size', { max: 5 }) } } as PrefLeaf,
      'data.keep': num('Keep'),
    } };
    const star: PrefSection = { name: 'Star', members: {
      'data.radius': num('Radius', { max: 500, default: 20 }),
      'data.mode': { kind: 'enum', name: 'Mode', description: '', default: 'a', options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] } as PrefLeaf,
      'data.style': { kind: 'object', name: 'Style', description: '', default: {}, children: { size: num('Size', { max: 6 }) } } as PrefLeaf,
      'data.keep': num('Keep'),
    } };
    expect(paths({ rect, star })).toEqual(['data.keep']);
  });

  it('leaves out a leaf one kind draws as a readout and another lets you edit', () => {
    expect(paths({
      rect: { name: 'Rect', members: { 'data.size': num('Size'), 'data.keep': num('Keep') } },
      star: { name: 'Star', members: { 'data.size': num('Size', { readout: true }), 'data.keep': num('Keep') } },
    })).toEqual(['data.keep']);
  });

  it('shares an enum whose kinds differ only in the words and swatches on its options', () => {
    const mode = (reason: string, ramp?: string[]): PrefLeaf => ({ kind: 'enum', name: 'Mode', description: '', default: 'a', options: [
      { value: 'a', label: 'A', ...(ramp ? { ramp } : {}) },
      { value: 'b', label: 'B', disabled: true, disabledReason: reason },
    ] }) as PrefLeaf;
    expect(paths({
      rect: { name: 'Rect', members: { 'data.mode': mode('Rects cannot') } },
      star: { name: 'Star', members: { 'data.mode': mode('Stars cannot', ['#000', '#fff']) } },
    })).toEqual(['data.mode']);
  });

  it('shares an object whose kinds lay its fields out under different sections', () => {
    const style = (children: Record<string, unknown>): PrefLeaf =>
      ({ kind: 'object', name: 'Style', description: '', default: {}, children }) as PrefLeaf;
    expect(paths({
      rect: { name: 'Rect', members: { 'data.style': style({ look: { name: 'Appearance', members: { size: num('Size') } } }) } },
      star: { name: 'Star', members: { 'data.style': style({ size: num('Size') }) } },
    })).toEqual(['data.style']);
  });

  it('shares a union whose kinds name its variants differently', () => {
    const settings = (name: string): PrefLeaf => ({ kind: 'union', name: 'Settings', description: '', tag: 'type', default: { type: 'a' }, variants: {
      a: { kind: 'object', name, description: '', default: {}, children: { size: num('Size') } },
    } }) as PrefLeaf;
    expect(paths({
      rect: { name: 'Rect', members: { 'data.settings': settings('Plain') } },
      star: { name: 'Star', members: { 'data.settings': settings('Simple') } },
    })).toEqual(['data.settings']);
  });

  describe('an alias in several kinds', () => {
    const alias = (of: string): PrefLeaf => ({ kind: 'alias', name: 'Size', description: '', default: undefined, of }) as unknown as PrefLeaf;
    const kind = (members: PrefSection['members']): PrefSection => ({ name: 'K', members });
    const rows = (schemas: Record<string, PrefSection>) =>
      effectiveSections(Object.keys(schemas), Object.entries(schemas).map(([name, schema]) => ({ name, schema })))
        .flatMap(panelRowsOf).flatMap((row) => row.leaves.map((l) => `${l.own ?? ''}>${l.path}`));

    it('leaves out an alias whose kinds point it at different paths, so no node is written at another kind\'s', () => {
      expect(rows({
        rect: kind({ 'data.width': num('Width'), size: alias('data.width'), 'data.keep': num('Keep') }),
        circle: kind({ 'data.radius': num('Radius'), size: alias('data.radius'), 'data.keep': num('Keep') }),
      })).toEqual(['>data.keep']);
    });

    it('keeps an alias whose kinds point it at the same path', () => {
      expect(rows({
        rect: kind({ 'data.width': num('Width'), size: alias('data.width') }),
        star: kind({ 'data.width': num('Width'), size: alias('data.width') }),
      })).toEqual(['>data.width', 'size>data.width']);
    });

    it('leaves out an alias in one kind against a plain leaf of its key in the other', () => {
      expect(rows({
        rect: kind({ 'data.width': num('Width'), size: alias('data.width') }),
        star: kind({ 'data.width': num('Width'), size: num('Size') }),
      })).toEqual(['>data.width']);
    });
  });

  describe('a pair at the top level', () => {
    const schema = (name: string): PrefSection => ({ name, members: {
      'data.w': num('Width', { pair: { with: 'data.h' } }),
      mid: { name: 'Middle', members: { 'data.z': num('Depth') } },
      'data.h': num('Height'),
    } });
    const rows = (kinds: string[]) =>
      effectiveSections(kinds, kinds.map((name) => ({ name, schema: schema(name) })))
        .map((section) => section.items.map((item) => ('leaves' in item ? item.leaves.map((l) => l.path).join('+') : item.key)));

    it('does not pair leaves a section stands between, as inside a section', () => {
      expect(rows(['rect'])).toEqual([['data.w', 'data.h'], ['data.z']]);
    });

    it('does not pair them across kinds either', () => {
      expect(rows(['rect', 'star'])).toEqual([['data.w', 'data.h'], ['data.z']]);
    });

    it('still pairs neighbors at the top level', () => {
      const pairs = effectiveSections(['k'], [{ name: 'k', schema: { name: 'K', members: {
        'data.w': num('Width', { pair: { with: 'data.h' } }), 'data.h': num('Height'),
      } } }]);
      expect(pairs[0]!.items.map((row) => ('leaves' in row ? row.leaves.length : 0))).toEqual([2]);
    });
  });
});
