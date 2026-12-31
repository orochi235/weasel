import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { AssetEditor, type AssetEditorProps } from './AssetEditor';
import { asset, ASSET_SET, assets, hasRow, pickRow, rekey } from './AssetEditor.fixture';
import { actionCatalog, type AssetSet, assetSetCodec } from '@weasel-js/prefs/edit';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

afterEach(cleanup);

const codec = assetSetCodec([]);
const NONE: AssetSet = { assets: [] };
const CATALOG: AssetSet = { assets: [{ id: 'actions', label: 'Actions', kind: 'actions', root: actionCatalog([]) }] };
const editor = (assetSet: AssetSet, more: Partial<AssetEditorProps> = {}) => <AssetEditor list codec={codec} assetSet={assetSet} onChange={() => {}} {...more} />;
const message = () => screen.queryByText('There is no asset to edit.');

function store() {
  const held = new Map<string, string>();
  return { held, storage: { getItem: (k: string) => held.get(k) ?? null, setItem: (k: string, v: string) => { held.set(k, v); }, removeItem: (k: string) => { held.delete(k); } } };
}

describe('AssetEditor over a set with no asset to show', () => {
  it.each([['empty', NONE], ['only a catalog of actions', CATALOG]])('says so when the last asset leaves the set %s, and shows one added back', (_name, left) => {
    const { rerender } = renderWithIcons(editor(ASSET_SET));
    rerender(editor(left));
    expect(message()).toBeInTheDocument();
    expect(screen.queryByRole('tree', { name: 'Schema structure' })).toBeNull();
    rerender(editor({ assets: [ASSET_SET.assets[0]!] }));
    expect(message()).toBeNull();
    expect(hasRow('grid')).toBe(true);
  });

  it('mounts with none, and measures changes from the first asset to arrive', () => {
    const onChangedAssets = vi.fn();
    const { rerender } = renderWithIcons(editor(NONE, { onChangedAssets }));
    expect(message()).toBeInTheDocument();
    rerender(editor(ASSET_SET, { onChangedAssets }));
    expect(asset('Settings')).toHaveAttribute('aria-selected', 'true');
    rerender(editor(NONE, { onChangedAssets }));
    rerender(editor({ assets: [{ ...ASSET_SET.assets[0]!, root: { name: 'Settings', children: {} } }] as AssetSet['assets'] }, { onChangedAssets }));
    expect(onChangedAssets).toHaveBeenLastCalledWith(new Set(['settings']));
  });

  it('still picks an asset another editor holds', () => {
    const onElsewhere = vi.fn();
    renderWithIcons(editor(NONE, { onElsewhere, elsewhere: [{ id: 'r', label: 'Reader', under: 'Dialogs' }] }));
    expect(assets()).toBeInTheDocument();
    fireEvent.click(asset('Reader'));
    expect(onElsewhere).toHaveBeenCalledWith('r');
  });

  it('opens a kept draft once an asset arrives, and none of the edits a departed one took with it', () => {
    const { held, storage } = store();
    const onChange = vi.fn();
    const drafted = { draftKey: 'k', draftStorage: storage, onChange };
    const first = renderWithIcons(editor(ASSET_SET, drafted));
    pickRow('grid');
    rekey('lines');
    const edited = onChange.mock.lastCall![0] as AssetSet;
    first.unmount();
    expect(held.size).toBe(1);

    onChange.mockClear();
    const { rerender } = renderWithIcons(editor(NONE, drafted));
    rerender(editor(ASSET_SET, drafted));
    expect(onChange).toHaveBeenCalledTimes(1);
    rerender(editor(edited, drafted));
    expect(hasRow('lines')).toBe(true);

    rerender(editor(NONE, drafted));
    onChange.mockClear();
    rerender(editor(ASSET_SET, drafted));
    expect(onChange).not.toHaveBeenCalled();
    expect(hasRow('grid')).toBe(true);
  });
});
