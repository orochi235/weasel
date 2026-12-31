import { describe, expect, it } from 'vitest';
import type { PresetDescription } from '@weasel-js/prefs-schema';
import type { PrefGroup, PrefLeaf } from '@weasel-js/prefs';
import { aliasNodes, BUNDLE_LINKS, bundleParts, bundleTakes, bundleTree, LAYOUT_LINKS, nodeAt, VALUE_LINKS } from '@weasel-js/prefs/edit';
import type { PaletteDrag } from '../palette/Palette';
import { treeDropRulesFor } from './treeDropRules';

const d = (id: string, more: Partial<PresetDescription> = {}): PresetDescription =>
  ({ id, label: id, package: 'p', atom: false, actions: [], tools: [], includes: [], ...more });

describe('treeDropRulesFor a Bundles tree', () => {
  const presets = [d('inner', { actions: ['x'] }), d('outer', { includes: ['inner'] }), d('tools', { package: 'q', tools: ['rect'] })];
  const tree = bundleTree(presets);
  const rules = treeDropRulesFor(tree, BUNDLE_LINKS, 2, true, bundleTakes);
  const held = (node = nodeAt(bundleParts(presets), 'tools/rect')!): PaletteDrag => ({ item: { id: 'part', label: '', icon: '', key: 'rect', make: () => node }, node, x: 0, y: 0 } as unknown as PaletteDrag);

  it('refuses a bundle dropped at the root, and takes it in another package', () => {
    expect(rules.takesDrag(['p/inner'], null, 'move', null)).toBe(false);
    expect(rules.takesDrag(['p/inner'], 'q', 'move', null)).toBe(true);
  });

  it('refuses a tool from Parts dropped in a package, and takes it in a bundle', () => {
    expect(rules.takesDrag([], 'p', 'copy', held())).toBe(false);
    expect(rules.takesDrag([], 'p/outer', 'copy', held())).toBe(true);
  });
});

describe('treeDropRulesFor a paged dialog', () => {
  const on: PrefLeaf = { kind: 'boolean', name: 'On', description: '', default: false };
  const caps = { name: 'Caps', members: { on } };
  const schema: PrefGroup = { name: 'R', children: {
    a: { name: 'A', children: { stroke: { kind: 'object', name: 'Stroke', description: '', default: {}, children: { caps } } as PrefLeaf } },
    b: { name: 'B', children: {} },
  } };
  const rules = treeDropRulesFor(schema, VALUE_LINKS, undefined, false);

  it.each(['move', 'copy'] as const)('refuses to %s a section of an object to the gap between two pages', (effect) => {
    expect(rules.takesDrag(['a/stroke/caps'], null, effect, null, 1)).toBe(false);
    expect(rules.takesDrag(['b'], null, effect, null, 0)).toBe(true);
  });

  it('refuses a new section there too', () => {
    expect(rules.takesNew(caps, null)).toBe(false);
    expect(rules.takesNew(caps, 'a/stroke')).toBe(true);
  });
});

describe('treeDropRulesFor a layout', () => {
  const pointer = { kind: 'alias', name: '', description: '', default: undefined, of: 'view.grid' } as PrefLeaf;
  const layout: PrefGroup = { name: 'L', children: { gridControl: pointer, more: { name: 'More', as: 'section', children: {} } } };
  const rules = treeDropRulesFor(layout, LAYOUT_LINKS, undefined, true);

  it('links a pointer by a second one to the same setting, and nothing else', () => {
    expect(rules.landing(['gridControl'], 'link')).toEqual([pointer]);
    expect(rules.landing(['more'], 'link')).toBeNull();
    const made = aliasNodes(layout, ['gridControl'], { parentPath: 'more', index: 0 }, LAYOUT_LINKS);
    expect(nodeAt(made.root, made.paths[0]!)).toMatchObject({ kind: 'alias', of: 'view.grid' });
  });
});

describe('treeDropRulesFor a schema replaced under a drag', () => {
  const on: PrefLeaf = { kind: 'boolean', name: 'On', description: '', default: false };
  const now: PrefGroup = { name: 'R', children: {
    a: { name: 'A', children: { turned: { name: 'Turned', children: {} } } },
    b: { name: 'B', children: { stroke: { kind: 'object', name: 'Stroke', description: '', default: {}, children: {} } as PrefLeaf } },
  } };
  const rules = treeDropRulesFor(now, VALUE_LINKS, undefined, false);
  const held = (from: string[]): PaletteDrag => ({ item: { id: 'x', label: '', icon: '' as never, key: 'x', make: () => on }, node: on, from, x: 0, y: 0 });

  it.each(['move', 'copy', 'link'] as const)('takes no %s of a node that is gone', (effect) => {
    expect(rules.takesDrag(['a/gone'], 'b', effect, null)).toBe(false);
    expect(rules.landing(['a/turned', 'a/gone'], effect)).toBeNull();
  });

  it('takes no drag from the unplaced list of a node that is gone', () => {
    expect(rules.takesDrag([], 'b', 'move', held(['a/gone']))).toBe(false);
  });

  it('judges a node replaced by another kind as what it is now', () => {
    expect(rules.takesDrag([], 'b', 'move', held(['a/turned']))).toBe(true);
    expect(rules.takesDrag([], 'b/stroke', 'move', held(['a/turned']))).toBe(false);
  });
});

describe('treeDropRulesFor a schema with an alias', () => {
  const num = (name: string): PrefLeaf => ({ kind: 'number', name, description: '', default: 0 });
  const schema = aliasNodes({ name: 'R', children: {
    speed: num('Speed'),
    options: { kind: 'object', name: 'Options', description: '', default: {}, children: {} } as unknown as PrefLeaf,
    g: { name: 'G', children: {} },
  } } as PrefGroup, ['speed'], { parentPath: 'g', index: 0 }).root;
  const rules = treeDropRulesFor(schema, VALUE_LINKS, undefined, true);

  it('offers an aliased setting no place inside an object', () => {
    expect(rules.takesDrag(['speed'], 'options', 'move', null, 0)).toBe(false);
    expect(rules.takesDrag(['speed'], 'g', 'move', null, 1)).toBe(true);
  });

  it('offers no place that would list a number key after a named one', () => {
    const years = { name: 'R', children: { g: { name: 'G', children: { 2025: num('Then'), current: num('Now') } } } } as PrefGroup;
    const yearRules = treeDropRulesFor(years, VALUE_LINKS, undefined, true);
    expect(yearRules.takesDrag(['g/2025'], 'g', 'move', null, 2)).toBe(false);
    expect(yearRules.takesDrag(['g/current'], 'g', 'move', null, 2)).toBe(true);
  });
});
