import { afterEach, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { Live } from './AssetEditor.fixture';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

afterEach(cleanup);

it('reports the assets that differ from the baseline when it mounts, and again when the set changes', () => {
  const onChangedAssets = vi.fn<(ids: ReadonlySet<string>) => void>();
  renderWithIcons(<Live onChangedAssets={onChangedAssets} />);
  expect(onChangedAssets).toHaveBeenCalledTimes(1);
  expect([...onChangedAssets.mock.lastCall![0]]).toEqual([]);

  const structure = screen.getByRole('tree', { name: 'Schema structure' });
  fireEvent.click(within(structure).getByText('Snap'));
  fireEvent.keyDown(structure, { key: 'Delete' });
  // The panel that pointed at the setting follows the dialog it was removed from.
  expect([...onChangedAssets.mock.lastCall![0]]).toEqual(['settings', 'code']);

  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect([...onChangedAssets.mock.lastCall![0]]).toEqual([]);
});

it('treats what the host returns from onChangedAssets as nothing, not as an effect cleanup', () => {
  const cleanupCalled = vi.fn();
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const { unmount } = renderWithIcons(<Live onChangedAssets={() => cleanupCalled} />);
  unmount();
  expect(cleanupCalled).not.toHaveBeenCalled();
  error.mockRestore();
});

it('reports once under a host that passes sends inline and keeps the reported set in state', () => {
  const onChangedAssets = vi.fn<(ids: ReadonlySet<string>) => void>();
  function Host() {
    const [, setChanged] = useState<ReadonlySet<string>>(new Set());
    return <Live sends={(a) => a.kind !== 'layout'} onChangedAssets={(ids) => { onChangedAssets(ids); setChanged(ids); }} />;
  }
  renderWithIcons(<Host />);
  expect(onChangedAssets).toHaveBeenCalledTimes(1);
});
