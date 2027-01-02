import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useState } from 'react';
import { actionCatalog, type AssetSet } from '@weasel-js/prefs/edit';
import type { EditorAction } from './editorActions';
import { useActionCatalog } from './useActionCatalog';

const ACTIONS: readonly EditorAction[] = [{ key: 'edit.copy', label: 'Copy' }, { key: 'edit.paste', label: 'Paste' }, { key: 'save', label: 'Save' }];
const START: AssetSet = { assets: [{ id: 'actions', label: 'Actions', kind: 'actions', root: actionCatalog(ACTIONS) }] };

function setup() {
  const { result } = renderHook(() => {
    const [assetSet, write] = useState(START);
    return { write, catalog: useActionCatalog({ assetSet, current: () => assetSet, actions: ACTIONS, write, onPick: vi.fn() })! };
  });
  return {
    catalog: () => result.current.catalog,
    write: (next: AssetSet) => result.current.write(next),
    fold: (path: string) => act(() => result.current.catalog.folds[1](new Set([path]))),
    folded: () => [...result.current.catalog.folds[0]],
  };
}

describe('useActionCatalog folds', () => {
  it('opens a folded group a row is moved into, and again on the step that puts the row back', () => {
    const { catalog, write, fold, folded } = setup();
    act(() => catalog().pick(['edit/editCopy']));
    const before = catalog().recorded();
    act(() => catalog().move(['edit/editCopy'], { parentPath: null, index: 0 }));
    expect(catalog().selected).toEqual(['editCopy']);
    fold('edit');
    act(() => { write(START); catalog().restore(before); });
    expect(catalog().selected).toEqual(['edit/editCopy']);
    expect(folded()).toEqual([]);
    act(() => catalog().pick(['save']));
    fold('edit');
    act(() => catalog().move(['save'], { parentPath: 'edit', index: 0 }));
    expect(catalog().selected).toEqual(['edit/save']);
    expect(folded()).toEqual([]);
  });

  it('leaves a group folded over the row selected in it when a step restores that same row', () => {
    const { catalog, fold, folded } = setup();
    act(() => catalog().pick(['edit/editCopy']));
    fold('edit');
    act(() => catalog().restore(catalog().recorded()));
    expect(catalog().selected).toEqual(['edit/editCopy']);
    expect(folded()).toEqual(['edit']);
  });
});
