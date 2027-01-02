import { describe, expect, it } from 'vitest';
import { describePresets } from '@weasel-js/core';
import type { PresetDescription } from '@weasel-js/prefs-schema';
import { FEATURE_PRESETS } from '@weasel-js/editing';
import {
  addNode, bundleChanges, bundlesDocument, bundleTree, copyNodes, moveNodes, nodeAt, presetsHash, removeNodes, renameBundle, type SchemaNode,
  setAttribute,
} from '@weasel-js/prefs/edit';

const CORE = describePresets({ '@weasel-js/core': Object.values(FEATURE_PRESETS) });
const BASE = bundleTree(CORE);

const d = (id: string, more: Partial<PresetDescription> = {}): PresetDescription =>
  ({ id, label: id, package: 'pkg', atom: false, actions: [], tools: [], includes: [], ...more });

describe('bundlesDocument', () => {
  it('has no changes and no bundles for a tree as it was made', () => {
    expect(bundlesDocument(CORE, BASE, BASE)).toEqual({ format: 'weasel-bundles/1', base: presetsHash(CORE), bundles: [], changes: [] });
  });

  it('makes one move of one action from one bundle to another, and lists the package it touched as edited', () => {
    const moved = moveNodes(BASE, ['core/delete/delete'], { parentPath: 'core/edit', index: 0 }).root;
    const doc = bundlesDocument(CORE, BASE, moved);
    expect(doc.changes.slice(0, 1)).toEqual([{ op: 'move', kind: 'action', id: 'delete', from: 'delete', to: 'edit' }]);
    expect(doc.changes.slice(1)).toEqual([{ op: 'order', kind: 'bundle', id: 'edit', members: doc.bundles.find((b) => b.id === 'edit')!.members.map((m) => `${m.kind}:${m.id}`) }]);
    expect(doc.bundles.find((b) => b.id === 'edit')!.members[0]).toEqual({ kind: 'action', id: 'delete' });
    expect(doc.bundles.every((b) => b.package === '@weasel-js/core')).toBe(true);
  });

  const two = [d('inc', { package: 'p', actions: ['x'] }), d('a1', { package: 'q', includes: ['inc'] }), d('a2', { package: 'q', actions: ['y'] })];

  it('moves an included bundle between bundles as a member, and lists the package of the bundles it moved between', () => {
    const tree = bundleTree(two);
    const moved = moveNodes(tree, ['q/a1/inc'], { parentPath: 'q/a2', index: 0 }).root;
    const doc = bundlesDocument(two, tree, moved);
    expect(doc.changes).toEqual([
      { op: 'move', kind: 'bundle', id: 'inc', from: 'a1', to: 'a2' },
      { op: 'order', kind: 'bundle', id: 'a2', members: ['bundle:inc', 'action:y'] },
    ]);
    expect(doc.bundles.map((b) => b.id)).toEqual(['a1', 'a2']);
  });

  it('says a bundle that went to another package was repackaged, and lists both packages', () => {
    const tree = bundleTree(two);
    const moved = moveNodes(tree, ['q/a2'], { parentPath: 'p', index: 1 }).root;
    const doc = bundlesDocument(two, tree, moved);
    expect(doc.changes).toEqual([{ op: 'repackage', kind: 'bundle', id: 'a2', from: 'q', to: 'p' }]);
    expect(doc.bundles.map((b) => b.id).sort()).toEqual(['a1', 'a2', 'inc']);
  });

  it('says a bundle whose members only changed order was reordered, and lists its package', () => {
    const all = [d('x'), d('y'), d('top', { includes: ['x', 'y'] })];
    const tree = bundleTree(all);
    const moved = moveNodes(tree, ['pkg/top/y'], { parentPath: 'pkg/top', index: 0 }).root;
    const doc = bundlesDocument(all, tree, moved);
    expect(doc.changes).toEqual([{ op: 'order', kind: 'bundle', id: 'top', members: ['bundle:y', 'bundle:x'] }]);
    expect(doc.bundles.map((b) => b.id)).toEqual(['x', 'y', 'top']);
  });

  it('hashes the descriptions it was made from, and another set to another hash', () => {
    expect(presetsHash(CORE)).toMatch(/^[0-9a-f]{16}$/);
    expect(presetsHash(CORE.slice(1))).not.toBe(presetsHash(CORE));
  });
});

describe('bundleChanges', () => {
  const all = [d('a', { actions: ['x'] }), d('b', { includes: ['a'] }), d('c', { tools: ['rect'] })];
  const base = bundleTree(all);

  it('says a bundle was renamed, relabeled, made, and removed', () => {
    let tree = renameBundle(base, 'pkg/a', 'alpha');
    tree = setAttribute(tree, 'pkg/c', 'name', 'Sea');
    tree = addNode(tree, 'pkg', 'fresh', { name: 'Fresh', description: '', children: {} });
    tree = removeNodes(tree, ['pkg/b']);
    expect(bundleChanges(base, tree)).toEqual([
      { op: 'remove', kind: 'bundle', id: 'b' },
      { op: 'rename', kind: 'bundle', id: 'a', to: 'alpha' },
      { op: 'rename', kind: 'bundle', id: 'c', label: 'Sea' },
      { op: 'create', kind: 'bundle', id: 'fresh', package: 'pkg', label: 'Fresh' },
    ]);
  });

  it('says a bundle given both a new key and a new label was renamed, with no origins to go by', () => {
    const tree = setAttribute(renameBundle(base, 'pkg/a', 'alpha'), 'pkg/alpha', 'name', 'Alpha');
    expect(bundleChanges(base, tree)).toEqual([{ op: 'rename', kind: 'bundle', id: 'a', to: 'alpha', label: 'Alpha' }]);
  });

  it('says a member joined or left a bundle, and an include of a renamed bundle by its new id', () => {
    let tree = renameBundle(base, 'pkg/a', 'alpha');
    tree = removeNodes(tree, ['pkg/c/rect']);
    expect(bundleChanges(base, tree)).toEqual([
      { op: 'rename', kind: 'bundle', id: 'a', to: 'alpha' },
      { op: 'exclude', kind: 'tool', id: 'rect', bundle: 'c' },
    ]);
  });

  it('takes a bundle made at a renamed bundle\'s old key for a new one, where origins say which is which', () => {
    const renamed = renameBundle(base, 'pkg/a', 'b2');
    const tree = addNode(renamed, 'pkg', 'a', { name: 'a', description: '', children: {} });
    const moved = nodeAt(tree, 'pkg/b2');
    const originOf = (node: SchemaNode) => (node === moved ? 'pkg/a' : undefined);
    expect(bundleChanges(base, tree, originOf)).toEqual([
      { op: 'rename', kind: 'bundle', id: 'a', to: 'b2' },
      { op: 'create', kind: 'bundle', id: 'a', package: 'pkg', label: 'a' },
    ]);
  });

  it('includes a second copy of a member, which a set of members would drop', () => {
    const tree = copyNodes(base, ['pkg/a/x'], { parentPath: 'pkg/a', index: 1 }).root;
    expect(bundleChanges(base, tree)).toEqual([{ op: 'include', kind: 'action', id: 'x', bundle: 'a' }]);
  });

  it('orders a bundle whose new member does not go at its end', () => {
    const three = [d('a', { actions: ['p', 'q'] }), d('src', { actions: ['c'] })];
    const tree = bundleTree(three);
    const moved = moveNodes(tree, ['pkg/src/c'], { parentPath: 'pkg/a', index: 1 }).root;
    expect(bundleChanges(tree, moved)).toEqual([
      { op: 'move', kind: 'action', id: 'c', from: 'src', to: 'a' },
      { op: 'order', kind: 'bundle', id: 'a', members: ['action:p', 'action:c', 'action:q'] },
    ]);
  });

  it('keeps a removed bundle apart from the one renamed to its id, and removes it first', () => {
    const pair = [d('a', { actions: ['x'] }), d('b', { actions: ['y'] })];
    const tree = bundleTree(pair);
    const next = renameBundle(removeNodes(tree, ['pkg/a']), 'pkg/b', 'a');
    expect(bundleChanges(tree, next)).toEqual([
      { op: 'remove', kind: 'bundle', id: 'a' },
      { op: 'rename', kind: 'bundle', id: 'b', to: 'a' },
    ]);
  });

  it('lists the package of each renamed bundle, when another takes its old id', () => {
    const pair = [d('a', { package: 'p' }), d('b', { package: 'q' })];
    const tree = bundleTree(pair);
    const next = renameBundle(renameBundle(tree, 'p/a', 'c'), 'q/b', 'a');
    const doc = bundlesDocument(pair, tree, next);
    expect(doc.changes).toEqual([{ op: 'rename', kind: 'bundle', id: 'a', to: 'c' }, { op: 'rename', kind: 'bundle', id: 'b', to: 'a' }]);
    expect(doc.bundles.map((b) => b.id).sort()).toEqual(['a', 'c']);
  });
});
