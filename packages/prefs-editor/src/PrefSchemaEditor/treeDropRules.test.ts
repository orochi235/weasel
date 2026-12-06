import { describe, expect, it } from 'vitest';
import type { PresetDescription } from '@weasel-js/core';
import { BUNDLE_LINKS, bundleParts, bundleTakes, bundleTree, nodeAt } from '@weasel-js/prefs/edit';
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
