import { describe, expect, it } from 'vitest';
import { createAliasTargets, type PrefLeaf, type PrefSection } from '@weasel-js/prefs';
import { effectiveSections } from './model';
import { panelMarkedPaths, panelShownPath, sectionHolds } from './selection';

const num = (name: string, extra: Record<string, unknown> = {}): PrefLeaf =>
  ({ kind: 'number', name, description: '', default: 0, ...extra }) as PrefLeaf;
const flag = (name: string, extra: Record<string, unknown> = {}): PrefLeaf =>
  ({ kind: 'boolean', name, description: '', default: false, control: 'toggle', ...extra }) as PrefLeaf;
const object = (name: string, children: Record<string, unknown>): PrefLeaf =>
  ({ kind: 'object', name, description: '', default: {}, block: true, children }) as PrefLeaf;
const alias = (of: string, name: string): PrefLeaf => ({ kind: 'alias', name, description: '', default: undefined, of }) as PrefLeaf;

const marked = (schema: PrefSection, selected: string[], over?: PrefSection): string[] =>
  panelMarkedPaths(
    effectiveSections(['k'], [{ name: 'k', schema }], false, over && ((s) => ({ schema: s, targets: createAliasTargets(over, () => () => true, { showHidden: true }) }))),
    selected,
  );

describe("panelMarkedPaths over an object leaf's fields", () => {
  it('marks a field its own row where a section between it and the field naming it in a pair parts them', () => {
    const schema: PrefSection = { name: 'K', members: {
      'data.o': object('O', { a: num('A', { pair: { with: 'data.o.b' } }), sec: { name: 'Sec', members: { b: num('B') } } }),
    } };
    expect(marked(schema, ['data.o.b'])).toEqual(['data.o.b']);
  });

  it('still marks a pair of neighboring fields as the row of its first', () => {
    const schema: PrefSection = { name: 'K', members: { 'data.o': object('O', { a: num('A', { pair: { with: 'data.o.b' } }), b: num('B') }) } };
    expect(marked(schema, ['data.o.b'])).toEqual(['data.o.a']);
  });

  it('marks each cell of a bar under its own path, but a run of paired flags as its first', () => {
    const schema: PrefSection = { name: 'K', members: {
      'data.o': object('O', { tools: { name: 'Tools', as: 'bar', members: {
        n: num('N', { pair: { with: ['data.o.t', 'data.o.u'] } }), t: flag('T'), u: flag('U'),
      } } }),
    } };
    expect(marked(schema, ['data.o.n'])).toEqual(['data.o.n']);
    expect(marked(schema, ['data.o.t'])).toEqual(['data.o.t']);
    expect(marked(schema, ['data.o.u'])).toEqual(['data.o.t']);
  });

  it("marks a pair of an object leaf's fields drawn in a bar's popover as the row of its first", () => {
    const schema: PrefSection = { name: 'K', members: {
      tools: { name: 'Tools', as: 'bar', members: { 'data.o': object('O', { a: num('A', { pair: { with: 'data.o.b' } }), b: num('B') }) } },
    } };
    expect(marked(schema, ['data.o.b'])).toEqual(['data.o.a']);
  });
});

describe("panelMarkedPaths over an alias of an object leaf", () => {
  const style = object('Style', { size: num('Size', { pair: { with: 'data.style.weight' } }), weight: num('Weight') });

  it("marks a field under the alias's key, named under it or, where no row draws the target, the target's path", () => {
    const over: PrefSection = { name: 'Over', members: { 'data.style': style } };
    const schema: PrefSection = { name: 'K', members: { look: alias('data.style', 'Look') } };
    expect(marked(schema, ['look.size'], over)).toEqual(['look.size']);
    expect(marked(schema, ['data.style.size'], over)).toEqual(['look.size']);
    expect(marked(schema, ['look.weight'], over)).toEqual(['look.size']);
    expect(marked(schema, ['look'], over)).toEqual(['look']);
  });

  it('tells a field of the alias from the same field of its target drawn beside it', () => {
    const schema: PrefSection = { name: 'K', members: {
      one: { name: 'One', as: 'tab', members: { 'data.style': style } },
      two: { name: 'Two', as: 'tab', members: { look: alias('data.style', 'Look') } },
    } };
    expect(marked(schema, ['look.weight'])).toEqual(['look.size']);
    expect(marked(schema, ['data.style.weight'])).toEqual(['data.style.size']);
    const [one, two] = effectiveSections(['k'], [{ name: 'k', schema }]);
    expect([sectionHolds(one!, 'look.size'), sectionHolds(two!, 'look.size')]).toEqual([false, true]);
    expect([sectionHolds(one!, 'data.style.size'), sectionHolds(two!, 'data.style.size')]).toEqual([true, false]);
  });

  it("holds a field's mark in the section holding the alias", () => {
    const over: PrefSection = { name: 'Over', members: { 'data.style': style } };
    const schema: PrefSection = { name: 'K', members: { more: { name: 'More', as: 'tab', members: { look: alias('data.style', 'Look') } } } };
    const [tab] = effectiveSections(['k'], [{ name: 'k', schema }], false, (s) => ({ schema: s, targets: createAliasTargets(over, () => () => true) }));
    expect(sectionHolds(tab!, marked(schema, ['look.size'], over)[0])).toBe(true);
  });
});

describe('panelMarkedPaths over a union leaf', () => {
  const gradient = {
    kind: 'union', name: 'Gradient', description: '', default: { type: 'linear', angle: 0 }, tag: 'type',
    variants: { linear: object('Linear', { angle: num('Angle') }), radial: object('Radial', { radius: num('Radius') }) },
  } as unknown as PrefLeaf;
  const schema: PrefSection = { name: 'K', members: { 'data.gradient': gradient } };
  const sections = effectiveSections(['k'], [{ name: 'k', schema }]);

  it('marks a field of the variant the union draws, and the union where it draws none', () => {
    expect(panelMarkedPaths(sections, ['data.gradient.angle'], undefined, () => 'linear')).toEqual(['data.gradient.angle']);
    expect(panelMarkedPaths(sections, ['data.gradient.angle'], undefined, () => null)).toEqual(['data.gradient']);
    expect(panelMarkedPaths(sections, ['data.gradient.angle'])).toEqual(['data.gradient']);
  });
});

describe('panelMarkedPaths over a row marked twice', () => {
  it('keeps the row where its last mark puts it, so the last mark leads', () => {
    const schema: PrefSection = { name: 'K', members: {
      'pose.x': num('X', { pair: { with: 'pose.y' } }), 'pose.y': num('Y'),
      look: { name: 'Look', as: 'tab', members: { 'data.fill': num('Fill') } },
    } };
    expect(marked(schema, ['pose.x', 'look', 'pose.y'])).toEqual(['look', 'pose.x']);
  });
});

describe('panelShownPath through an alias whose target lies under its own path', () => {
  it("resolves a field through the target's longer path where its own path reaches no field", () => {
    const stroke = object('Stroke', { width: num('Width') });
    expect(panelShownPath([['data.style', stroke, 'data.style.stroke']], 'data.style.stroke.width')).toBe('data.style.width');
  });

  it('keeps its own path where that reaches a field of its own', () => {
    const style = object('Style', { stroke: object('Stroke', { width: num('Width') }) });
    expect(panelShownPath([['data.style', style, 'data.style.stroke']], 'data.style.stroke.width')).toBe('data.style.stroke.width');
  });
});
