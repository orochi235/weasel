import { expect, it } from 'vitest';
import type { PrefGroup, PrefLeaf, PrefObject, PrefSection } from '../index';
import { aliasNodes, copyNodes, keyFromName, moveNodes, moveProblem, nodeAt, setAttribute } from './schemaEdit';
import { diffSchemas } from './schemaExport';
import { moveLayoutNodes, renameLayoutKey } from './layoutEdit';
import { afterTaken, packSent } from './sent';

import { aliasesTo } from './settingAliases';

const num: PrefLeaf = { kind: 'number', name: '', description: '', default: 0 };

it('makes a valid identifier from a name starting with a Unicode decimal digit', () => {
  expect(keyFromName('٢ خيارات')).toBe('_٢خيارات');
});

const objectSections: PrefGroup = { name: '', children: {
  source: { kind: 'object', name: '', description: '', default: {}, children: {
    x: { name: '', members: { 'x.y': num } },
    same: { name: '', members: { same: num } },
  } },
  dest: { kind: 'object', name: '', description: '', default: {}, children: {
    nested: { name: '', members: { x: num } },
  } },
} };

it('allows a moved object heading and its member to share a key', () => {
  const next = moveNodes(objectSections, ['source/same'], { parentPath: 'dest', index: 0 }).root;
  expect(nodeAt(next, 'dest/same/same')).toBe(num);
});

it('keeps existing stored paths claimed when copying an object heading', () => {
  const next = copyNodes(objectSections, ['source/x'], { parentPath: 'dest', index: 0 }).root;
  expect(nodeAt(next, 'dest/x/x2.y')).toBe(num);
});

it('keeps existing stored paths claimed when moving an object heading', () => {
  const next = moveNodes(objectSections, ['source/x'], { parentPath: 'dest', index: 0 }).root;
  expect(nodeAt(next, 'dest/x/x2.y')).toBe(num);
});

it('claims the members of a custom section link', () => {
  const root: PrefSection = { name: '', members: { width: num } };
  const links = { can: () => true, of: () => ({ name: '', members: { width: num } }), title: '', label: '' };
  const next = aliasNodes(root, ['width'], { parentPath: null, index: 0 }, links).root;
  expect(nodeAt(next, 'widthAlias/width2')).toBe(num);
});

const numericKeys: PrefGroup = { name: '', children: {
  source: { name: '', children: { 1: num, 2: num } },
  dest: { name: '', children: { 1: num, 2: num, 3: num, label: num } },
} };

it('rejects an order that disambiguated numeric keys cannot keep', () => {
  expect(moveProblem(numericKeys, ['source/2'], { parentPath: 'dest', index: 2 })).toMatch(/"3" cannot sit after "22"/);
});

it('allows an order that disambiguated numeric keys can keep', () => {
  const target = { parentPath: 'dest', index: 3 };
  expect(moveProblem(numericKeys, ['source/1'], target)).toBeNull();
  expect(moveNodes(numericKeys, ['source/1'], target).paths).toEqual(['dest/12']);
});

it('migrates a union default between flat and dotted discriminator paths', () => {
  const root: PrefGroup = { name: '', children: {
    paint: { kind: 'union', name: '', description: '', tag: 'type', variants: {}, default: { type: 'linear', angle: 90 } },
  } };
  const nested = setAttribute(root, 'paint', 'tag', 'paint.type');
  expect(nodeAt(nested, 'paint')).toHaveProperty('default', { paint: { type: 'linear' }, angle: 90 });
  expect(nodeAt(setAttribute(nested, 'paint', 'tag', 'type'), 'paint')).toHaveProperty('default', { type: 'linear', angle: 90 });
});

it('reports a reorder when a surviving sibling also changes key', () => {
  const width = { ...num, name: 'Width' };
  const before: PrefGroup = { name: '', children: { width, height: num } };
  const after: PrefGroup = { name: '', children: { height: num, lineWidth: width } };
  expect(diffSchemas(before, after)).toContainEqual({ op: 'reorder', path: '' });
});

it('uses the closest independently moved ancestor for descendants', () => {
  const controls = { name: 'Controls', children: { zoom: num } };
  const before: PrefGroup = { name: '', children: { view: { name: 'View', children: { controls } } } };
  const after: PrefGroup = { name: '', children: { display: { name: 'View', children: {} }, controls } };
  expect(diffSchemas(before, after)).toEqual([
    { op: 'move', from: 'view', to: 'display' },
    { op: 'move', from: 'view/controls', to: 'controls' },
  ]);
});

it('normalizes layout keys while keeping original alias targets', () => {
  const root: PrefGroup = { name: '', children: { page: { name: '', children: { 'line-width': num } } } };
  expect(aliasesTo(root, 'page')?.node).toMatchObject({ children: { lineWidth: { of: 'page.line-width' } } });
});

it('follows separate value paths for two uses of the same section member', () => {
  const style = (children: PrefObject['children']) => ({ kind: 'object' as const, name: '', description: '', default: {}, children });
  const reader = { ...num, showIf: { path: 'view.style.vertical' } };
  const root: PrefGroup = { name: '', children: {
    view: { name: '', children: { style: style({ heading: { name: '', members: { horizontal: num, vertical: num } } }) } },
    print: { name: '', children: { style: style({}) } },
    reader,
  } };
  const next = moveNodes(root, ['view/style/heading'], { parentPath: 'print/style', index: 0 }).root;
  expect(nodeAt(next, 'reader')).toHaveProperty('showIf.path', 'print.style.vertical');
});

it('keeps a moved row reading its original group setting', () => {
  const enabled: PrefLeaf = { kind: 'boolean', name: '', description: '', default: true };
  const row = { ...num, showIf: { from: 'group' as const, path: 'enabled' } };
  const root: PrefGroup = { name: '', children: {
    view: { name: '', children: { enabled, row } },
    print: { name: '', children: { enabled } },
  } };
  const next = moveNodes(root, ['view/row'], { parentPath: 'print', index: 1 }).root;
  expect(nodeAt(next, 'print/row')).toHaveProperty('showIf', { path: 'view.enabled' });
});

it('follows a layout setting when it moves away from the group that reads it', () => {
  const enabled: PrefLeaf = { kind: 'boolean', name: '', description: '', default: true };
  const row = { ...num, showIf: { not: { from: 'group' as const, path: 'enabled' } } };
  const root: PrefGroup = { name: '', children: {
    view: { name: '', children: { enabled, row } },
    print: { name: '', children: {} },
  } };
  const next = moveLayoutNodes(root, ['view/enabled'], { parentPath: 'print', index: 0 }).root;
  expect(nodeAt(next, 'view/row')).toHaveProperty('showIf', { not: { path: 'print.enabled' } });
});

it('follows renamed fields in layout entry conditions', () => {
  const detail = { ...num, enableIf: { from: 'item' as const, path: 'mode' } };
  const root: PrefGroup = { name: '', children: {
    rows: { kind: 'list', name: '', description: '', default: [], item: {
      kind: 'object', name: '', description: '', default: {}, children: { mode: num, detail },
    } },
  } };
  const next = renameLayoutKey(root, 'rows/mode', 'kind');
  expect(nodeAt(next, 'rows/detail')).toHaveProperty('enableIf', { from: 'item', path: 'kind' });
});

it('keeps literal origin markers in local edits after a submission is taken', () => {
  const leaf = { kind: 'object' as const, name: '', description: '', default: { $from: 'left' }, children: {} };
  const source: PrefGroup = { name: '', children: { submitted: leaf, local: { ...leaf, default: {} } } };
  const taken = setAttribute(source, 'submitted', 'default', { $from: 'right' });
  const edited = setAttribute(source, 'local', 'default', { $from: 'left' });
  const next = afterTaken(edited, packSent(source, source), taken, undefined, source);
  expect(nodeAt(next, 'local')).toHaveProperty('default', { $from: 'left' });
});
