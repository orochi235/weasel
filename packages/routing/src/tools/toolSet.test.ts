import { describe, expect, it } from 'vitest';
import { isToolSet, toolIdsOf, toolSet, toolSetHas, toolStacksOf, withoutTools } from './toolSet';

const shapes = toolSet('shape', ['rect', 'ellipse']);
const draw = toolSet('draw', ['pen', 'pencil']);
const all = toolSet('all', ['select', shapes, draw, 'rect']);

describe('tool sets', () => {
  it('opens nested sets in place, keeping each id once at its first place', () => {
    expect(toolIdsOf([all])).toEqual(['select', 'rect', 'ellipse', 'pen', 'pencil']);
    expect(toolIdsOf(['hand', shapes, 'hand'])).toEqual(['hand', 'rect', 'ellipse']);
  });

  it('leaves out ids and whole sets', () => {
    const cut = withoutTools(all, draw, 'select');
    expect(toolIdsOf([cut])).toEqual(['rect', 'ellipse']);
    expect(toolIdsOf([all])).toContain('pen');
  });

  it('keeps the heading an unlabeled set had through withoutTools, at any depth', () => {
    const cut = withoutTools(toolSet('path-edit', ['knife', toolSet('pen-tools', ['pen', 'pencil'])]), 'pencil');
    expect(cut.label).toBe('Path edit');
    expect((cut.members[1] as typeof cut).label).toBe('Pen tools');
    expect(withoutTools(toolSet('x', ['a', 'b'], { label: 'Mine' }), 'a').label).toBe('Mine');
  });

  it('answers membership through nested sets', () => {
    expect(toolSetHas(all, 'pencil')).toBe(true);
    expect(toolSetHas(all, 'hand')).toBe(false);
  });

  it('tells a set from an id', () => {
    expect(isToolSet(shapes)).toBe(true);
    expect(isToolSet('rect')).toBe(false);
  });

  it('lists the stacked sets at any depth, opened, and keeps the mark through withoutTools', () => {
    const warps = toolSet('warp', ['plane', toolSet('bend', ['cloth'])], { stack: true });
    const reshape = toolSet('reshape', ['snip', toolSet('outer', [warps])]);
    expect(toolStacksOf([reshape, toolSet('pens', ['pen', 'pencil'], { stack: true })]))
      .toEqual([['plane', 'cloth'], ['pen', 'pencil']]);
    expect(toolStacksOf([shapes])).toEqual([]);
    expect(withoutTools(warps, 'cloth').stack).toBe(true);
    expect('stack' in withoutTools(shapes, 'rect')).toBe(false);
  });

  it('keeps a stack nested in the set withoutTools cuts from, and drops a nested set it empties', () => {
    const warps = toolSet('warp', ['plane', 'cloth'], { stack: true });
    const reshape = toolSet('reshape', ['girth', 'snip', warps]);
    const cut = withoutTools(reshape, 'girth');
    expect(toolStacksOf([cut])).toEqual([['plane', 'cloth']]);
    expect(toolIdsOf([cut])).toEqual(['snip', 'plane', 'cloth']);
    expect(toolStacksOf([withoutTools(reshape, 'cloth')])).toEqual([['plane']]);
    const emptied = withoutTools(reshape, warps);
    expect(toolStacksOf([emptied])).toEqual([]);
    expect(emptied.members).toEqual(['girth', 'snip']);
  });

  it('draws no stack for a stacked set cut down to nothing', () => {
    // Shrunk by path-tools' tool-set property: the warp stack less all three warps.
    const warps = toolSet('warp', ['plane', 'cloth', 'pin'], { stack: true });
    expect(toolStacksOf([withoutTools(warps, 'plane', 'cloth', 'pin')])).toEqual([]);
    expect(toolStacksOf([toolSet('empty', [], { stack: true })])).toEqual([]);
  });

  it('throws, naming the sets, for a set that holds itself through another', () => {
    const a = toolSet<string>('a', ['x']);
    const b = toolSet<string>('b', ['y', a]);
    (a.members as (string | typeof a)[]).push(b);
    expect(() => toolIdsOf([a])).toThrow('"a" → "b" → "a"');
    expect(() => toolStacksOf([a])).toThrow('"a" → "b" → "a"');
    expect(() => withoutTools(a, 'x')).toThrow('"a" → "b" → "a"');
  });

  it('takes a set reached twice by separate branches', () => {
    const shared = toolSet('shared', ['x']);
    expect(toolIdsOf([toolSet('top', [shared, toolSet('other', [shared, 'y'])])])).toEqual(['x', 'y']);
  });
});

