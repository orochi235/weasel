import { describe, expect, it } from 'vitest';
import type { PresetDescription } from '@weasel-js/prefs-schema';
import { assetOf, bundlesAsset, type AssetSet } from './assetSet';
import { copyInAsset, editAsset, moveInAsset, NO_MOVES, renameInAsset } from './assetSetEdit';
import { bundleChanges } from './bundleExport';
import { freeBundleKey } from './bundleEdit';
import { bundleParts, readBundles } from './bundleTree';
import type { PrefGroup, PrefLeaf } from '@weasel-js/prefs';
import { addNode, nodeAt } from './schemaEdit';

const d = (id: string, more: Partial<PresetDescription> = {}): PresetDescription =>
  ({ id, label: id, package: 'pkg', atom: false, actions: [], tools: [], includes: [], ...more });

const setOf = (presets: readonly PresetDescription[]): AssetSet => ({ assets: [bundlesAsset('bundles', 'Bundles', presets)] });
const rootOf = (assetSet: AssetSet) => assetOf(assetSet, 'bundles')!.root;

describe('renameInAsset on a Bundles asset', () => {
  it('gives a bundle keyed by hand the id its key reads as, a numbered one included', () => {
    const start = setOf([d('edit')]);
    const renamed = renameInAsset(start, 'bundles', 'pkg/edit', 'edit2');
    expect(readBundles(rootOf(renamed)).map((b) => b.id)).toEqual(['edit2']);
    expect(bundleChanges(rootOf(start), rootOf(renamed))).toEqual([{ op: 'rename', kind: 'bundle', id: 'edit', to: 'edit2' }]);
  });

  it('gives a bundle keyed back to its own id\'s key that id again', () => {
    const start = setOf([d('tools:select')]);
    const away = renameInAsset(start, 'bundles', 'pkg/toolsSelect', 'pick');
    const back = renameInAsset(away, 'bundles', 'pkg/pick', 'toolsSelect');
    expect(readBundles(rootOf(away)).map((b) => b.id)).toEqual(['pick']);
    expect(readBundles(rootOf(back)).map((b) => b.id)).toEqual(['tools:select']);
  });
});

describe('copyInAsset on a Bundles asset', () => {
  it('gives a bundle copied beside itself an id of its own, which the export reads as a new bundle', () => {
    const start = setOf([d('edit', { actions: ['x'] })]);
    const copied = copyInAsset(start, 'bundles', ['pkg/edit'], { parentPath: 'pkg', index: 1 });
    expect(copied.paths).toEqual(['pkg/edit2']);
    expect(readBundles(rootOf(copied.assetSet)).map((b) => b.id)).toEqual(['edit', 'edit2']);
    expect(bundleChanges(rootOf(start), rootOf(copied.assetSet))).toEqual([
      { op: 'create', kind: 'bundle', id: 'edit2', package: 'pkg', label: 'edit' },
      { op: 'include', kind: 'action', id: 'x', bundle: 'edit2' },
    ]);
  });

  it('gives each bundle of a copied package an id of its own', () => {
    const start = setOf([d('a', { package: 'p' }), d('b', { package: 'p' })]);
    const copied = copyInAsset(start, 'bundles', ['p'], { parentPath: null, index: 1 });
    expect(new Set(readBundles(rootOf(copied.assetSet)).map((b) => b.id)).size).toBe(4);
  });
});

describe('freeBundleKey and atoms', () => {
  it('takes no id an atom holds, placed or only recorded', () => {
    const root = rootOf(setOf([d('resize', { atom: true }), d('loose', { atom: true }), d('top', { includes: ['resize'] })]));
    expect(freeBundleKey(root, 'resize')).toBe('resize2');
    expect(freeBundleKey(root, 'loose')).toBe('loose2');
  });
});

describe('bundle ids across packages', () => {
  const start = setOf([d('edit', { package: 'p' }), d('other', { package: 'q' })]);

  it('numbers a key typed for a bundle where another package\'s bundle holds its id', () => {
    const renamed = renameInAsset(start, 'bundles', 'q/other', 'edit');
    expect(readBundles(rootOf(renamed)).map((b) => b.id)).toEqual(['edit', 'edit2']);
  });

  it('offers a new bundle a key whose id no package holds', () => {
    expect(freeBundleKey(rootOf(start), 'edit')).toBe('edit2');
    expect(freeBundleKey(rootOf(start), 'fresh')).toBe('fresh');
  });
});

describe('the shape a Bundles asset keeps', () => {
  const presets = [d('inner', { package: 'p', actions: ['x'] }), d('outer', { package: 'p', includes: ['inner'] }), d('tools', { package: 'q', tools: ['rect'] })];
  const start = setOf(presets);

  it('refuses a bundle moved to the root, where the export would read it as a package and lose it', () => {
    const refused = moveInAsset(start, 'bundles', ['p/inner'], { parentPath: null, index: 0 });
    expect(refused.assetSet).toBe(start);
    expect(refused.from).toEqual(['p/inner']);
    expect(refused.paths).toEqual(['p/inner']);
    const moved = moveInAsset(start, 'bundles', ['p/inner'], { parentPath: 'q', index: 0 }).assetSet;
    expect(readBundles(rootOf(moved)).map((b) => b.id)).toContain('inner');
  });

  it('refuses a tool or an action set down outside a bundle, and takes one in a bundle', () => {
    const rect = nodeAt(bundleParts(presets), 'tools/rect')!;
    expect(editAsset(start, 'bundles', addNode(rootOf(start), 'p', 'rect', rect), NO_MOVES)).toBe(start);
    expect(editAsset(start, 'bundles', addNode(rootOf(start), 'p/outer', 'rect', rect), NO_MOVES)).not.toBe(start);
  });

  it('refuses a section set down where a bundle goes, which no reader takes for one', () => {
    const root = rootOf(start) as PrefGroup;
    const pkg = root.children.p as PrefGroup;
    const section = { name: 'S', description: '', members: { x: nodeAt(root, 'p/inner/x')! } } as unknown as PrefGroup;
    const next: PrefGroup = { ...root, children: { ...root.children, p: { ...pkg, children: { ...pkg.children, sec: section } } } };
    expect(editAsset(start, 'bundles', next, NO_MOVES)).toBe(start);
    expect(readBundles(next).map((b) => b.id)).not.toContain('sec');
  });

  it('refuses a setting set down in a bundle, where no member is read from it', () => {
    const flag: PrefLeaf = { kind: 'boolean', name: 'Flag', description: '', default: false };
    expect(editAsset(start, 'bundles', addNode(rootOf(start), 'p/outer', 'flag', flag), NO_MOVES)).toBe(start);
  });

  it('still takes a link set down beside a bundle, to be dragged into one', () => {
    const link = nodeAt(rootOf(start), 'p/outer/inner')!;
    expect(editAsset(start, 'bundles', addNode(rootOf(start), 'p', 'link', link), NO_MOVES)).not.toBe(start);
  });
});
