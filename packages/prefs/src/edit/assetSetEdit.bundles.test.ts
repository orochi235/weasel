import { describe, expect, it } from 'vitest';
import type { PresetDescription } from '@weasel-js/prefs-schema';
import { assetOf, bundlesAsset, type AssetSet } from './assetSet';
import { renameInAsset } from './assetSetEdit';
import { bundleChanges } from './bundleExport';
import { readBundles } from './bundleTree';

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
