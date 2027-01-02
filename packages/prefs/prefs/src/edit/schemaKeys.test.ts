import { describe, expect, it } from 'vitest';
import type { PrefGroup, PrefLeaf, PrefSection } from '@weasel-js/prefs';
import { addNode, copyNodes, moveNodes, nodeAt, renameKey } from './schemaEdit';
import { keyClashes, keyFromName, keyProblem, keysTakenAt, uniqueKey } from './schemaKeys';

const num = (name: string): PrefLeaf => ({ kind: 'number', name, description: '', default: 0 });

const NODE: PrefSection = {
  name: 'Rect',
  members: {
    layout: { name: 'Layout', members: { 'pose.x': num('X'), inner: { name: 'Inner', members: { 'pose.y': num('Y') } } } },
    look: { name: 'Look', members: { opacity: num('Opacity') } },
    'data.text': num('Text'),
  },
};

const PREFS: PrefGroup = {
  name: 'Prefs',
  children: {
    view: { name: 'View', children: { zoom: num('Zoom') } },
    panels: { name: 'Panels', children: {
      stroke: { kind: 'object', name: 'Stroke', description: '', default: {}, children: {
        width: num('Width'),
        ends: { name: 'Ends', members: { cap: num('Cap') } },
        joins: { name: 'Joins', members: {} },
      } } as PrefLeaf,
    } },
  },
};

describe('the keys a new node may not take', () => {
  it('are, for a leaf under a section root, every leaf\'s under the root', () => {
    const taken = keysTakenAt(NODE, 'look', true);
    expect(Object.keys(taken)).toEqual(expect.arrayContaining(['data.text', 'opacity', 'pose.x', 'pose.y']));
    expect(keyProblem(taken, 'pose.x', true)).toMatch(/"pose\.x" is taken here/);
    expect(keyProblem(taken, 'pose.y', true)).toMatch(/taken here/);
    expect(keyProblem(taken, 'pose.z', true)).toBeNull();
    expect(uniqueKey(taken, 'opacity')).toBe('opacity2');
  });

  it('are, for a leaf under a section root, every section\'s under the root too: a panel names both in one list', () => {
    expect(Object.keys(keysTakenAt(NODE, 'look', true)).sort()).toEqual(['data.text', 'inner', 'layout', 'look', 'opacity', 'pose.x', 'pose.y']);
    expect(Object.keys(keysTakenAt(NODE, null, true)).sort()).toEqual(['data.text', 'inner', 'layout', 'look', 'opacity', 'pose.x', 'pose.y']);
    expect(keyProblem(keysTakenAt(NODE, 'look', true), 'inner', true)).toMatch(/"inner" is taken here/);
  });

  it('are, for a section under a section root, its siblings\' and every leaf\'s under the root', () => {
    expect(Object.keys(keysTakenAt(NODE, 'look', false)).sort()).toEqual(['data.text', 'opacity', 'pose.x', 'pose.y']);
    expect(Object.keys(keysTakenAt(NODE, null, false)).sort()).toEqual(['data.text', 'layout', 'look', 'opacity', 'pose.x', 'pose.y']);
    expect(keyProblem(keysTakenAt(NODE, 'layout', false), 'opacity')).toMatch(/"opacity" is taken here/);
    // Two sections apart may share a key: neither is a value path, and only a top-level one is ever named.
    expect(keyProblem(keysTakenAt(NODE, 'look', false), 'inner')).toBeNull();
  });

  it('are its siblings\' for a section inside an object leaf, which no panel names', () => {
    expect(Object.keys(keysTakenAt(PREFS, 'panels/stroke', false)).sort()).toEqual(['ends', 'joins', 'width']);
    expect(Object.keys(keysTakenAt(PREFS, 'panels/stroke/joins', false))).toEqual([]);
  });

  it('are its siblings\' under a group, where keys nest', () => {
    expect(Object.keys(keysTakenAt(PREFS, 'panels', true))).toEqual(['stroke']);
    expect(keyProblem(keysTakenAt(PREFS, 'panels', true), 'zoom')).toBeNull();
  });

  it('hold the stored version record\'s key at a preferences root, and nowhere else', () => {
    expect(keyProblem(keysTakenAt(PREFS, null, true), '$version')).toBe('"$version" is reserved.');
    expect(() => addNode(PREFS, null, '$version', num('V'))).toThrow(/reserved/);
    expect(uniqueKey(keysTakenAt(PREFS, null, true), '$version')).toBe('$version2');
    expect(keyProblem(keysTakenAt(PREFS, 'panels', true), '$version')).toBeNull();
  });

  it('are, for a field of an object leaf, every field\'s in whichever of its sections', () => {
    expect(Object.keys(keysTakenAt(PREFS, 'panels/stroke/joins', true)).sort()).toEqual(['cap', 'width']);
  });
});

describe('an edit that would give two leaves one value path', () => {
  it('is refused by addNode and renameKey', () => {
    expect(() => addNode(NODE, 'look', 'pose.x', num('Again'))).toThrow(/"pose\.x" is taken here/);
    expect(() => renameKey(NODE, 'look/opacity', 'pose.y')).toThrow(/"pose\.y" is taken here/);
    expect(() => addNode(PREFS, 'panels/stroke/joins', 'cap', num('Again'))).toThrow(/"cap" is taken here/);
    expect(nodeAt(addNode(NODE, 'look', 'pose', { name: 'Pose', members: {} }), 'look/pose')).toBeDefined();
  });

  it('is refused where one leaf would hold its value inside another\'s under a section root', () => {
    const grid: PrefSection = { name: 'Rect', members: { look: { name: 'Look', members: { grid: num('Grid') } }, size: num('Size') } };
    expect(() => addNode(grid, null, 'grid.size', num('Grid size'))).toThrow(/"grid\.size" would hold its value inside "grid"'s/);
    expect(() => renameKey(grid, 'size', 'grid.size')).toThrow(/inside "grid"'s/);
    const dotted = addNode(grid, null, 'grid2.size', num('Other'));
    expect(() => renameKey(dotted, 'look/grid', 'grid2')).toThrow(/"grid2\.size" would hold its value inside "grid2"'s/);
    expect(nodeAt(renameKey(grid, 'look/grid', 'grid.on'), 'look/grid.on')).toBeDefined();
     const shared = num('Side');
    const twice: PrefSection = { name: 'Rect', members: { width: shared, height: shared } };
    expect(() => renameKey(twice, 'width', 'height.min')).toThrow(/"height\.min" would hold its value inside "height"'s/);
  });

  it('is refused where it would give a section and a leaf one name under a section root', () => {
    expect(() => addNode(NODE, null, 'opacity', { name: 'Opacity', members: {} })).toThrow(/"opacity" is taken here/);
    expect(() => renameKey(NODE, 'layout', 'opacity')).toThrow(/"opacity" is taken here/);
    expect(() => addNode(NODE, 'look', 'inner', num('Inner'))).toThrow(/"inner" is taken here/);
    expect(() => renameKey(NODE, 'look/opacity', 'layout')).toThrow(/"layout" is taken here/);
    expect(nodeAt(addNode(PREFS, 'panels/stroke/joins', 'ends', num('Ends')), 'panels/stroke/joins/ends')).toBeDefined();
  });

  it('numbers a moved or copied node that would take the name of a leaf or a section where it lands', () => {
    const root: PrefSection = { name: 'Rect', members: {
      a: { name: 'A', members: { opacity: { name: 'Opacity', members: {} }, b: num('B') } },
      opacity: num('Opacity'),
      b: { name: 'B', members: {} },
    } };
    expect(moveNodes(root, ['a/opacity'], { parentPath: null, index: 0 }).paths).toEqual(['opacity2']);
    expect(moveNodes(root, ['a/b'], { parentPath: 'b', index: 0 }).paths).toEqual(['b/b2']);
    expect(copyNodes(root, ['b'], { parentPath: 'a', index: 0 }).paths).toEqual(['a/b2']);
  });

  it('numbers a section inside a moved or copied one that would take a leaf\'s name in the panel it lands in', () => {
    const style: PrefSection = { name: 'Style', members: { width: { name: 'Width', members: { w: num('W') } } } };
    const root: PrefSection = { name: 'Rect', members: {
      width: num('Width'),
      o: { kind: 'object', name: 'O', description: '', default: {}, children: { style } } as PrefLeaf,
    } };
    for (const { root: next, paths } of [moveNodes(root, ['o/style'], { parentPath: null, index: 0 }), copyNodes(root, ['o/style'], { parentPath: null, index: 0 })]) {
      expect(Object.keys((nodeAt(next, paths[0]!) as PrefSection).members)).toEqual(['width2']);
      expect([...keyClashes(next)]).toEqual([]);
    }
  });

  it('numbers a moved leaf that would hold its value inside another leaf\'s where it lands', () => {
    const root: PrefSection = { name: 'Rect', members: { a: { name: 'A', members: { 'grid.size': num('Size') } }, grid: num('Grid') } };
    expect(moveNodes(root, ['a/grid.size'], { parentPath: null, index: 0 }).paths).toEqual(['grid2.size']);
  });

  it('numbers a field moved out of an object leaf into a scope that holds its key', () => {
    const root: PrefSection = { name: 'Rect', members: {
      a: { name: 'A', members: { x: num('X') } },
      b: { name: 'B', members: { box: { kind: 'object', name: 'Box', description: '', default: {}, children: { x: num('Box x') } } as PrefLeaf } },
    } };
    expect(moveNodes(root, ['b/box/x'], { parentPath: 'b', index: 0 }).paths).toEqual(['b/x2']);
    expect(moveNodes(root, ['a/x'], { parentPath: 'b', index: 0 }).paths).toEqual(['b/x']);
  });
});

describe('keyClashes', () => {
  it('names a section and a leaf that share a name under a section root, in a schema made elsewhere', () => {
    const shared: PrefSection = { name: 'Rect', members: {
      opacity: { name: 'Opacity', members: { 'pose.x': num('X') } },
      look: { name: 'Look', members: { opacity: num('Opacity'), inner: { name: 'Inner', members: {} } } },
      other: { name: 'Other', members: { inner: { name: 'Inner again', members: {} } } },
    } };
    expect([...keyClashes(shared)].sort()).toEqual([
      ['look/opacity', '"opacity" is taken here.'],
      ['opacity', '"opacity" is taken here.'],
    ]);
  });

  it('names two leaves where one holds its value inside the other\'s, in a schema made elsewhere', () => {
    const inside: PrefSection = { name: 'Rect', members: { a: { name: 'A', members: { grid: num('Grid') } }, 'grid.size': num('Size') } };
    expect([...keyClashes(inside)].sort()).toEqual([
      ['a/grid', '"grid.size" would hold its value inside "grid"\'s.'],
      ['grid.size', '"grid.size" would hold its value inside "grid"\'s.'],
    ]);
  });

  it('finds none in a schema whose leaves each have a value path of their own', () => {
    expect(keyClashes(NODE).size).toBe(0);
    expect(keyClashes(PREFS).size).toBe(0);
  });

  it('names every leaf that shares its value path with another, in a schema made elsewhere', () => {
    const twice: PrefSection = { name: 'Rect', members: {
      layout: { name: 'Layout', members: { 'pose.x': num('X') } },
      look: { name: 'Look', members: { 'pose.x': num('X again'), opacity: num('Opacity') } },
    } };
    expect([...keyClashes(twice)]).toEqual([
      ['layout/pose.x', '"pose.x" is taken here.'],
      ['look/pose.x', '"pose.x" is taken here.'],
    ]);
  });
});

describe('keyFromName', () => {
  it('keeps an accented letter as its base letter', () => {
    expect(keyFromName('Café mode')).toBe('cafeMode');
    expect(keyFromName('É')).toBe('e');
    expect(keyFromName('Line width')).toBe('lineWidth');
  });

  it('makes a key of a name in a non-Latin script that the key check takes', () => {
    expect(keyFromName('颜色')).toBe('颜色');
    expect(keyFromName('Цвет линии')).toBe('цветЛинии');
    expect(keyFromName('रंग')).toBe('रंग');
    for (const name of ['颜色', 'Цвет линии', 'रंग']) expect(keyProblem({}, keyFromName(name))).toBeNull();
    expect(keyFromName('— !')).toBe('');
  });
});

describe('a dotted key beside a leaf holding a value', () => {
  const label = { kind: 'label', name: 'Stroke', description: '', default: undefined } as PrefLeaf;
  const root: PrefSection = { name: 'R', members: {} };

  it('is taken for a node that holds no value, in either order', () => {
    const first = addNode(addNode(root, null, 'stroke', label), null, 'stroke.width', num('W'));
    const second = addNode(addNode(root, null, 'stroke.width', num('W')), null, 'stroke', label);
    expect(Object.keys(first.members).sort()).toEqual(Object.keys(second.members).sort());
    expect(keyProblem({ 'stroke.width': num('W') }, 'stroke', true, undefined, false)).toBeNull();
    expect(keyProblem({ 'stroke.width': num('W') }, 'stroke', true)).toMatch(/would hold its value inside/);
  });
});
