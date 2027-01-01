import { describe, expect, it } from 'vitest';
import type { PrefGroup, PrefLeaf, PrefSection } from '@weasel-js/prefs';
import { moveNodes, nodeAt, removeNodes, renameKey } from './schemaEdit';
import { treePathOf, valuePathOf, valuePathsAt } from './valuePaths';

const num = (name: string, more: object = {}): PrefLeaf => ({ kind: 'number', name, description: '', default: 0, ...more });

const NODE: PrefSection = {
  name: 'Rect',
  members: {
    layout: { name: 'Layout', members: {
      'pose.x': num('X'),
      stroke: { kind: 'object', name: 'Stroke', description: '', default: {}, children: {
        width: num('Width'),
        ends: { name: 'Ends', members: { cap: num('Cap') } },
      } } as PrefLeaf,
    } },
    width: num('Width', { showIf: { path: 'stroke.width', above: 0 }, enableIf: { path: 'pose.x', above: 0 } }),
  },
};

describe('a section moved between object leaves', () => {
  const obj = (name: string, children: object): PrefLeaf => ({ kind: 'object', name, description: '', default: {}, children } as unknown as PrefLeaf);
  const root: PrefSection = { name: 'Rect', members: {
    a: obj('A', { s: { name: 'S', members: { x: num('X') } } }),
    b: obj('B', {}),
    shown: num('Shown', { showIf: { path: 'a.x', above: 0 } }),
  } };

  it('takes the conditions that read the leaves inside it along', () => {
    const into = moveNodes(root, ['a/s'], { parentPath: 'b', index: 0 }).root;
    expect(valuePathOf(into, 'b/s/x')).toBe('b.x');
    expect((nodeAt(into, 'shown') as { showIf: unknown }).showIf).toEqual({ path: 'b.x', above: 0 });
    const out = moveNodes(root, ['a/s'], { parentPath: null, index: 0 }).root;
    expect((nodeAt(out, 'shown') as { showIf: unknown }).showIf).toEqual({ path: 'x', above: 0 });
  });
});

describe('value paths under a section root', () => {
  it('are a leaf\'s own key, and for a field of an object leaf, the leaf\'s key then the field\'s', () => {
    expect(valuePathOf(NODE, 'layout/pose.x')).toBe('pose.x');
    expect(valuePathOf(NODE, 'layout/stroke/width')).toBe('stroke.width');
    expect(valuePathOf(NODE, 'layout/stroke/ends/cap')).toBe('stroke.cap');
  });

  it('follow a renamed field of an object leaf, and leave a leaf keyed like the field alone', () => {
    const next = renameKey(NODE, 'layout/stroke/width', 'weight');
    expect(nodeAt(next, 'width')).toMatchObject({ showIf: { path: 'stroke.weight', above: 0 }, enableIf: { path: 'pose.x', above: 0 } });
  });

  it("follow a renamed leaf into an action's activeIf, and not into an app-defined leaf's own field of that name", () => {
    const go = { kind: 'action', name: 'Go', description: '', default: undefined, activeIf: { path: 'pose.x', above: 0 } } as PrefLeaf;
    const gauge = { ...go, kind: 'gauge' } as unknown as PrefLeaf;
    const next = renameKey({ ...NODE, members: { ...NODE.members, go, gauge } }, 'layout/pose.x', 'pose.left');
    expect(nodeAt(next, 'go')).toMatchObject({ activeIf: { path: 'pose.left', above: 0 } });
    expect(nodeAt(next, 'gauge')).toBe(gauge);
  });
});

describe('valuePathsAt', () => {
  it('gives a leaf\'s path, each member\'s for a section, and each child\'s for the root', () => {
    expect(valuePathsAt(NODE, 'layout/stroke', nodeAt(NODE, 'layout/stroke')!)).toEqual(['stroke']);
    expect(valuePathsAt(NODE, 'layout', nodeAt(NODE, 'layout')!)).toEqual(['pose.x', 'stroke']);
    expect(valuePathsAt(NODE, null, NODE)).toEqual(['pose.x', 'stroke', 'width']);
  });
});

describe('a row that holds no value', () => {
  const root: PrefSection = { name: 'Rect', members: {
    data: { kind: 'label', name: 'Data', description: '', default: undefined } as PrefLeaf,
    'data.width': num('Width'),
    shown: { kind: 'alias', name: 'Shown', description: '', default: undefined, of: 'data.width' } as PrefLeaf,
  } };

  it('takes no alias of a value under its key along when it is removed or renamed', () => {
    expect(nodeAt(removeNodes(root, ['data']), 'shown')).toBe(root.members.shown);
    expect(nodeAt(renameKey(root, 'data', 'heading'), 'shown')).toBe(root.members.shown);
  });
});

describe('a field selector', () => {
  const mode = { kind: 'enum', name: 'Mode', description: '', default: 'a', options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] } as PrefLeaf;
  const target = {
    kind: 'field', name: 'Target', description: '', default: 'width',
    auto: { value: 'width' },
    scopes: [{ selector: 'mode', overrides: { b: 'width' } }],
    defaultScope: { $by: 'mode', $in: { b: 'width' }, $else: 'width' },
  } as unknown as PrefLeaf;
  const root: PrefSection = { name: 'R', members: { width: num('Width'), mode, target } };

  it('follows a renamed target in its auto value and the values it splits into, as in its default', () => {
    const t = nodeAt(renameKey(root, 'width', 'strokeWidth'), 'target') as unknown as Record<string, unknown>;
    expect(t.default).toBe('strokeWidth');
    expect(t.auto).toEqual({ value: 'strokeWidth' });
    expect(t.scopes).toEqual([{ selector: 'mode', overrides: { b: 'strokeWidth' } }]);
    expect(t.defaultScope).toEqual({ $by: 'mode', $in: { b: 'strokeWidth' }, $else: 'strokeWidth' });
  });
});

describe('a section moved where one of its integer-keyed fields is re-keyed', () => {
  it('rewrites each path to its own field, not the field that enumerates in its place', () => {
    const obj = (children: object): PrefLeaf => ({ kind: 'object', name: 'O', description: '', default: {}, children } as unknown as PrefLeaf);
    const root: PrefGroup = { name: 'R', children: {
      source: obj({ sec: { name: 'S', members: { 1: num('One'), 2: num('Two') } } }),
      target: obj({ 1: num('Other') }),
      one: num('W1', { showIf: { path: 'source.1', is: 1 } }),
      two: num('W2', { showIf: { path: 'source.2', is: 1 } }),
    } };
    const { root: next, paths } = moveNodes(root, ['source/sec'], { parentPath: 'target', index: 1 });
    expect(Object.keys((nodeAt(next, paths[0]!) as PrefSection).members).sort()).toEqual(['12', '2']);
    expect((nodeAt(next, 'one') as PrefLeaf).showIf).toEqual({ path: 'target.12', is: 1 });
    expect((nodeAt(next, 'two') as PrefLeaf).showIf).toEqual({ path: 'target.2', is: 1 });
  });
});

describe('treePathOf', () => {
  const obj = (children: object): PrefLeaf => ({ kind: 'object', name: 'O', description: '', default: {}, children } as unknown as PrefLeaf);
  const root: PrefGroup = { name: 'R', children: { page: { name: 'Page', children: {
    stroke: obj({ dash: num('Dash'), 'dash.length': num('Length'), caps: { name: 'Caps', members: { 'end.round': num('Round') } } }),
    phases: { kind: 'list', name: 'Phases', description: '', default: [], item: obj({ mode: num('Mode') }) } as unknown as PrefLeaf,
  } } } };

  it.each(['page', 'page/stroke', 'page/stroke/dash', 'page/stroke/dash.length', 'page/stroke/caps/end.round', 'page/phases/mode'])('finds %s by its value path', (path) => {
    expect(nodeAt(root, path)).toBeDefined();
    expect(treePathOf(root, valuePathOf(root, path))).toBe(path);
  });

  it('finds a leaf of a section root in whichever section holds it', () => {
    expect(treePathOf(NODE, 'pose.x')).toBe('layout/pose.x');
  });

  it('finds nothing for a path that names no node, or only a section', () => {
    expect(treePathOf(root, 'page.stroke.gone')).toBeUndefined();
    expect(treePathOf(root, 'page.stroke.caps')).toBeUndefined();
    expect(treePathOf(root, 'page.phases.mode')).toBeUndefined();
  });
});
