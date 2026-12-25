import { describe, expect, it } from 'vitest';
import type { PrefGroup } from '@weasel-js/prefs';
import { actionCatalog, dissolve, fileActions, keyTails } from './actionCatalog';
import { actionLeaf, type SchemaAction } from './actionLeaves';

const UNDO: SchemaAction = { key: 'edit.undo', label: 'Undo' };
const REDO: SchemaAction = { key: 'edit.redo', label: 'Redo' };
const SNAP: SchemaAction = { key: 'view.snap', label: 'Snap' };
const SAVE: SchemaAction = { key: 'save', label: 'Save' };
const LEFT: SchemaAction = { key: 'align:left', label: 'Align left' };
const DEEP: SchemaAction = { key: 'view.grid.show', label: 'Show grid' };
const ACTIONS = [UNDO, SAVE, SNAP, REDO];

const group = (name: string, children: PrefGroup['children']): PrefGroup => ({ name, description: '', children });

describe('actionCatalog', () => {
  it('files each action under a group for each part of its key but the last, and one-part keys after the groups', () => {
    const catalog = actionCatalog(ACTIONS);
    expect(catalog).toEqual(group('Actions', {
      edit: group('Edit', { editUndo: actionLeaf(UNDO), editRedo: actionLeaf(REDO) }),
      view: group('View', { viewSnap: actionLeaf(SNAP) }),
      save: actionLeaf(SAVE),
    }));
    expect(Object.keys(catalog.children)).toEqual(['edit', 'view', 'save']);
  });

  it('nests a group for each further part, and files a variant under its action', () => {
    const catalog = actionCatalog([DEEP, LEFT]);
    expect(((catalog.children.view as PrefGroup).children.grid as PrefGroup).children).toEqual({ viewGridShow: actionLeaf(DEEP) });
    expect((catalog.children.align as PrefGroup).children).toEqual({ alignLeft: actionLeaf(LEFT) });
  });

  it('files two namespaces whose parts key alike under a group each', () => {
    const catalog = actionCatalog([{ key: 'snap-grid.toggle', label: 'Toggle' }, { key: 'snapGrid.reset', label: 'Reset' }]);
    expect(Object.keys(catalog.children)).toEqual(['snapGrid', 'snapGrid2']);
    expect(keyTails(catalog).get('snapGrid')).toBe('snap-grid');
    expect(keyTails(catalog).get('snapGrid2')).toBe('snapGrid');
  });

  it('files namespaces that share a title but not a separator under a group each', () => {
    const catalog = actionCatalog([UNDO, { key: 'edit:compact', label: 'Compact' }]);
    expect(Object.keys(catalog.children)).toEqual(['edit', 'edit2']);
    expect(keyTails(catalog).get('edit')).toBe('edit');
    expect(keyTails(catalog).get('edit2')).toBe('edit');
    expect(Object.keys((catalog.children.edit2 as PrefGroup).children)).toEqual(['editCompact']);
  });

  it('lists an action given twice once', () => {
    expect(Object.keys(actionCatalog([SAVE, SAVE]).children)).toEqual(['save']);
  });
});

describe('fileActions', () => {
  it('is the catalog itself where a pref fires every action', () => {
    const catalog = actionCatalog(ACTIONS);
    expect(fileActions(catalog, ACTIONS)).toBe(catalog);
  });

  it('leaves an action where the reader put it, under whatever name', () => {
    const catalog = group('Actions', { history: group('History', { back: { ...actionLeaf(UNDO), name: 'Step back' } }) });
    expect(fileActions(catalog, [UNDO])).toBe(catalog);
  });

  it('adds an action no pref fires to the group its key names, after what the group holds', () => {
    const catalog = group('Actions', { edit: group('Editing', { editUndo: actionLeaf(UNDO) }) });
    const next = fileActions(catalog, [UNDO, REDO, SAVE]);
    expect(Object.keys((next.children.edit as PrefGroup).children)).toEqual(['editUndo', 'editRedo']);
    expect(Object.keys(next.children)).toEqual(['edit', 'save']);
  });

  it('gives a new group and a new pref keys nothing beside them has, and finds the group again', () => {
    const catalog = group('Actions', { edit: actionLeaf({ key: 'old', label: 'Edit' }), save: group('Saving', {}) });
    const next = fileActions(catalog, [UNDO, SAVE, REDO]);
    expect(Object.keys(next.children)).toEqual(['edit', 'save', 'edit2', 'save2']);
    expect(Object.keys((next.children.edit2 as PrefGroup).children)).toEqual(['editUndo', 'editRedo']);
  });
});

describe('keyTails', () => {
  it('shows a group the part of the key its actions share, and each pref the rest', () => {
    const tails = keyTails(actionCatalog([UNDO, REDO, DEEP, SNAP, LEFT, SAVE]));
    expect(Object.fromEntries(tails)).toEqual({
      edit: 'edit', 'edit/editUndo': 'undo', 'edit/editRedo': 'redo',
      view: 'view', 'view/grid': 'grid', 'view/grid/viewGridShow': 'show', 'view/viewSnap': 'snap',
      align: 'align', 'align/alignLeft': 'left',
      save: 'save',
    });
  });

  it('shows a group of actions from all over nothing, and its prefs their whole keys', () => {
    const tails = keyTails(group('Actions', { mine: group('Mine', { a: actionLeaf(UNDO), b: actionLeaf(SNAP) }), empty: group('Empty', {}) }));
    expect(Object.fromEntries(tails)).toEqual({ mine: '', 'mine/a': 'edit.undo', 'mine/b': 'view.snap', empty: '' });
  });

  it('leaves a lone pref a part of its key to show', () => {
    const tails = keyTails(group('Actions', { history: group('History', { a: actionLeaf(UNDO) }) }));
    expect(Object.fromEntries(tails)).toEqual({ history: 'edit', 'history/a': 'undo' });
  });
});

describe('dissolve', () => {
  const catalog = group('Actions', {
    edit: group('Edit', { editUndo: actionLeaf(UNDO), gone: actionLeaf({ key: 'old.gone', label: 'Gone' }) }),
    viewSnap: actionLeaf(SNAP),
  });
  const live = [UNDO, SNAP];

  it('sets what a group holds where the group was', () => {
    const next = dissolve(catalog, ['edit'], live);
    expect(Object.keys(next.children)).toEqual(['editUndo', 'gone', 'viewSnap']);
  });

  it('removes a pref whose action is gone, and leaves one whose action is registered', () => {
    expect(Object.keys((dissolve(catalog, ['edit/gone'], live).children.edit as PrefGroup).children)).toEqual(['editUndo']);
    expect(dissolve(catalog, ['edit/editUndo', 'viewSnap'], live)).toBe(catalog);
  });

  it('leaves a pref firing a bare id that holds a colon, from a variant of it', () => {
    const catalog = group('Actions', { align: actionLeaf({ key: 'doc:align', label: 'Align' }) });
    expect(dissolve(catalog, ['align'], [{ key: 'doc:align:left', id: 'doc:align' }])).toBe(catalog);
  });

  it('leaves a pref firing a bare id whose variants are registered, as deadActionPaths keeps it live', () => {
    const align = group('Actions', { align: actionLeaf({ key: 'align', label: 'Align' }) });
    expect(dissolve(align, ['align'], [{ key: 'align:left', id: 'align' }, { key: 'align:right', id: 'align' }])).toBe(align);
  });

  it('removes a pref firing the part before a colon in a plain action\'s id, which no action has', () => {
    const stale = group('Actions', { editor: actionLeaf({ key: 'editor', label: 'Editor' }) });
    expect(Object.keys(dissolve(stale, ['editor'], [{ key: 'editor:save', label: 'Save' }]).children)).toEqual([]);
  });

  it('keeps a lifted pref’s key off the ones already there', () => {
    const clash = group('Actions', { editUndo: actionLeaf(SNAP), edit: group('Edit', { editUndo: actionLeaf(UNDO) }) });
    expect(Object.keys(dissolve(clash, ['edit'], live).children)).toEqual(['editUndo', 'editUndo2']);
  });
});
