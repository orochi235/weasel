import { describe, expect, it } from 'vitest';
import type { PresetDescription } from '@weasel-js/core';
import type { PrefGroup, PrefLeaf } from '@weasel-js/prefs';
import { aliasNodes, BUNDLE_LINKS, bundleParts, bundleTakes, bundleTree, nodeAt, VALUE_LINKS } from '@weasel-js/prefs/edit';
import type { PaletteDrag } from './Palette';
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
});
