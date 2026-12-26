import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import {
  asset, attributes, Live, pickRow, row, SETTINGS, structure, tool, WITH_LOCKED, ASSET_SET,
} from './AssetEditor.fixture';
import { AssetEditor } from '@weasel-js/prefs-editor';
import { addNode, assetSetCodec, removeNode, type AssetSet, type SchemaRoot } from '@weasel-js/prefs/edit';
import { pointer } from '@weasel-js/prefs/testing/editAssetSet';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

afterEach(cleanup);

// jsdom lays nothing out, so the form cannot say what is under a point: the mark is given.
vi.mock('@weasel-js/ui', async (original) => ({
  ...(await original<typeof import('@weasel-js/ui')>()),
  prefDropTargetAt: () => ({ path: 'snap', where: 'after' }),
}));

const preview = () => screen.getByRole('region', { name: 'Live preview' });

describe('AssetEditor on a layout', () => {
  it('stands a shelf list at the width its handle is stepped to', () => {
    renderWithIcons(<Live />);
    fireEvent.click(asset('Code'));
    const handle = screen.getByRole('separator', { name: 'Resize settings' });
    const pane = handle.previousElementSibling as HTMLElement;
    expect(within(pane).getByRole('heading', { name: 'Settings' })).toBeInTheDocument();
    expect(pane.style.getPropertyValue('--shelf-pane-w')).toBe('240px');
    fireEvent.keyDown(handle, { key: 'ArrowRight', shiftKey: true });
    expect(pane.style.getPropertyValue('--shelf-pane-w')).toBe('250px');
  });

  it('previews a panel\'s pointers as the settings they name in its dialog', () => {
    renderWithIcons(<Live />);
    fireEvent.click(asset('Code'));
    expect(within(preview()).getByRole('checkbox', { name: 'Show grid' })).toBeChecked();
    expect(within(preview()).getByRole('checkbox', { name: 'Snap' })).not.toBeChecked();
  });

  it('draws, while a pointer is dragged with Alt and Cmd, the setting its copy will show', () => {
    const latest: AssetSet[] = [];
    const start: AssetSet = { assets: [ASSET_SET.assets[0]!, { ...ASSET_SET.assets[1]!, root: { name: 'Code', children: { gridControl: pointer('view.grid'), snap: pointer('view.snap') } } }] };
    renderWithIcons(<Live start={start} onChange={(next) => latest.push(next)} />);
    fireEvent.click(asset('Code'));
    const label = within(preview()).getByText('Show grid');
    const keys = { altKey: true, metaKey: true, ctrlKey: true };
    fireEvent.pointerDown(label, { button: 0, clientX: 5, clientY: 5, ...keys });
    fireEvent.pointerMove(label, { clientX: 60, clientY: 60, ...keys });
    fireEvent.pointerMove(label, { clientX: 61, clientY: 60, ...keys });
    // The one it was dragged from, and the one that would land.
    expect(within(preview()).getAllByText('Show grid')).toHaveLength(2);
    fireEvent.pointerUp(label, { clientX: 61, clientY: 60, ...keys });
    const root = latest.at(-1)!.assets[1]!.root as { children: Record<string, { of?: string }> };
    expect(Object.values(root.children).map((n) => n.of)).toEqual(['view.grid', 'view.snap', 'view.grid']);
  });

  it('ignores a value set in a panel\'s preview, where one set in a dialog\'s is its setting\'s default', () => {
    const onChange = vi.fn();
    renderWithIcons(<Live onChange={onChange} />);
    fireEvent.click(asset('Code'));
    fireEvent.click(within(preview()).getByRole('checkbox', { name: 'Show grid' }));
    expect(onChange).not.toHaveBeenCalled();
    expect(tool('Undo')).toBeDisabled();
    fireEvent.click(asset('Settings'));
    fireEvent.click(within(preview()).getByRole('checkbox', { name: 'Show grid' }));
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it.each<[string, SchemaRoot]>([
    ['a dialog', SETTINGS],
    ['a node\'s properties', { name: 'Rect', members: { 'data.grid': { kind: 'boolean', name: 'Show grid', description: '', default: true } } }],
    ['a menu', { name: 'View', as: 'menu', children: { grid: { kind: 'boolean', name: 'Show grid', description: '', default: true } } }],
  ])('holds the values of %s in the preview while its asset is read-only, from when it becomes so', (_name, root) => {
    const onChange = vi.fn();
    const set = (readOnly: boolean): AssetSet => ({ assets: [{ id: 'settings', label: 'Settings', kind: 'schema', root, readOnly }] });
    const ui = (readOnly: boolean) => <AssetEditor codec={assetSetCodec([])} assetSet={set(readOnly)} onChange={onChange} />;
    const view = renderWithIcons(ui(false));
    view.rerender(ui(true));
    const key = root.name === 'Rect' ? 'data.grid' : 'grid';
    const control = root.name === 'View'
      ? screen.getByRole('menuitemcheckbox', { name: 'Show grid' })
      : within(preview()).queryByRole('checkbox', { name: 'Show grid' }) ?? within(preview()).getByRole('switch', { name: 'Show grid' });
    fireEvent.click(control);
    expect(onChange).not.toHaveBeenCalled();
    if (root.name === 'View') expect(control).toHaveAttribute('aria-checked', 'true');
    else {
      expect(control).toHaveAttribute('aria-readonly', 'true');
      expect(control).toBeChecked();
      fireEvent.pointerDown(within(preview()).getByText('Show grid'));
      expect(row(key)).toHaveAttribute('aria-selected', 'true');
    }
  });

  it('offers a pointer where it points and nothing else, from the settings of its dialog', () => {
    renderWithIcons(<Live />);
    fireEvent.click(asset('Code'));
    pickRow('grid');
    expect(within(attributes()).getByText('Of')).toBeInTheDocument();
    // The setting it names, as the dialog names it.
    expect(within(attributes()).getAllByText('Show grid (view.grid)').length).toBeGreaterThan(0);
    for (const name of ['Name', 'Key', 'Description']) expect(within(attributes()).queryByRole('textbox', { name })).toBeNull();
    expect(within(attributes()).queryByText('Kind')).toBeNull();
  });

  it('goes on offering an alias in a dialog its name and its key', () => {
    const start: AssetSet = { assets: [{ ...ASSET_SET.assets[0]!, root: addNode(SETTINGS, 'view', 'again', pointer('view.grid')) }] };
    renderWithIcons(<Live start={start} />);
    pickRow('again');
    expect(within(attributes()).getByRole('textbox', { name: 'Name' })).toBeInTheDocument();
    expect(within(attributes()).getByRole('textbox', { name: 'Key' })).toBeInTheDocument();
  });

  it('asks the host for a pointer\'s mark by the setting it names, and for no other row of a layout', () => {
    const asked: string[] = [];
    const start: AssetSet = { assets: [ASSET_SET.assets[0]!, { ...ASSET_SET.assets[1]!, root: { name: 'Code', children: { shown: pointer('view.grid'), rows: { name: 'Rows', as: 'section', children: { snap: pointer('view.snap') } } } } }] };
    renderWithIcons(<Live start={start} rowMark={(path) => { asked.push(path); return <span>mark of {path}</span>; }} />);
    asked.length = 0;
    fireEvent.click(asset('Code'));
    expect(within(row('shown')).getByText('mark of view.grid')).toBeInTheDocument();
    expect(within(row('snap')).getByText('mark of view.snap')).toBeInTheDocument();
    expect(new Set(asked)).toEqual(new Set(['view.grid', 'view.snap']));
  });

  it('marks a pointer that names no setting in its dialog', () => {
    renderWithIcons(<Live start={WITH_LOCKED} />);
    fireEvent.click(asset('Layout'));
    expect(within(row('gone')).getByText('no setting')).toBeInTheDocument();
    expect(within(row('snap')).queryByText('no setting')).toBeNull();
    fireEvent.click(asset('Settings'));
    expect(within(structure()).queryByText('no setting')).toBeNull();
  });

  it('marks a pointer a draft reopens with after its setting left the source', () => {
    const held = new Map<string, string>();
    const storage = { getItem: (k: string) => held.get(k) ?? null, setItem: (k: string, v: string) => { held.set(k, v); }, removeItem: (k: string) => { held.delete(k); } };
    const first = renderWithIcons(<Live draftKey="ws" draftStorage={storage} />);
    fireEvent.click(asset('Code'));
    pickRow('snap');
    fireEvent.keyDown(structure(), { key: 'Delete' });
    first.unmount();
    // The source's dialog no longer holds the setting the draft's remaining pointer names.
    const source: AssetSet = { assets: [{ ...ASSET_SET.assets[0]!, root: removeNode(ASSET_SET.assets[0]!.root, 'view/grid') }, ASSET_SET.assets[1]!] };
    renderWithIcons(<Live start={source} draftKey="ws" draftStorage={storage} />);
    fireEvent.click(asset('Code'));
    expect(within(row('grid')).getByText('no setting')).toBeInTheDocument();
  });
});
