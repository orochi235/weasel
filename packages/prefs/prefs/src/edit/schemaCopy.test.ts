import { describe, expect, it } from 'vitest';
import type { PrefGroup, PrefLeaf, PrefSection } from '@weasel-js/prefs';
import { aliasNodes, copyNodes } from './schemaCopy';
import { keyClashes, shiftNodes } from './schemaEdit';
import { nodeAt } from './schemaTree';

const num = (name: string): PrefLeaf => ({ kind: 'number', name, description: '', default: 0 });
const alias = (of: string) => ({ kind: 'alias', name: '', description: '', default: undefined, of });

const NODE: PrefSection = {
  name: 'Rect',
  members: {
    layout: { name: 'Layout', members: {
      'pose.x': num('X'),
      note: { kind: 'label', name: 'Note', description: '', default: undefined } as PrefLeaf,
      size: { name: 'Size', members: { 'pose.w': num('W') } },
    } },
    look: { name: 'Look', members: { opacity: num('Opacity') } },
  },
};
const members = (root: PrefSection, path: string | null) => Object.keys((nodeAt(root, path) as PrefSection).members);

describe('a copy under a section root, where a leaf\'s key is the path its value lives at', () => {
  it('is an alias of a leaf that holds a value, set in another section', () => {
    const { root, paths } = copyNodes(NODE, ['layout/pose.x'], { parentPath: 'look', index: 0 });
    expect(paths).toEqual(['look/pose_xAlias']);
    expect(nodeAt(root, 'look/pose_xAlias')).toEqual(alias('pose.x'));
    expect(nodeAt(root, 'layout/pose.x')).toBe(nodeAt(NODE, 'layout/pose.x'));
  });

  it('is an alias beside its original too, and not a numbered path', () => {
    const { root, paths } = copyNodes(NODE, ['layout/pose.x'], { parentPath: 'layout', index: 1 });
    expect(paths).toEqual(['layout/pose_xAlias']);
    expect(members(root, 'layout')).toEqual(['pose.x', 'pose_xAlias', 'note', 'size']);
    expect(nodeAt(root, 'layout/pose_xAlias')).toEqual(alias('pose.x'));
  });

  it('keeps a leaf that holds no value as it is, under a key no other leaf has', () => {
    const { root, paths } = copyNodes(NODE, ['layout/note'], { parentPath: 'look', index: 0 });
    expect(paths).toEqual(['look/note2']);
    expect(nodeAt(root, 'look/note2')).toBe(nodeAt(NODE, 'layout/note'));
  });

  it('copies a path given twice once', () => {
    const { root, paths } = copyNodes(NODE, ['layout/note', 'layout/note'], { parentPath: 'look', index: 0 });
    expect(paths).toEqual(['look/note2']);
    expect(members(root, 'look')).toEqual(['note2', 'opacity']);
  });

  it('copies a section as one holding an alias of each value leaf inside it', () => {
    const { root, paths } = copyNodes(NODE, ['layout'], { parentPath: null, index: 2 });
    expect(paths).toEqual(['layout2']);
    expect(members(root, 'layout2')).toEqual(['pose_xAlias', 'note2', 'size']);
    expect(nodeAt(root, 'layout2')).toMatchObject({ name: 'Layout' });
    expect(nodeAt(root, 'layout2/pose_xAlias')).toEqual(alias('pose.x'));
    expect(nodeAt(root, 'layout2/size/pose_wAlias')).toEqual(alias('pose.w'));
    expect(nodeAt(root, 'layout')).toBe(NODE.members.layout);
  });

  it('numbers a second alias of one leaf, wherever the first sits', () => {
    const once = copyNodes(NODE, ['layout/pose.x'], { parentPath: 'look', index: 0 }).root;
    expect(copyNodes(once, ['layout/pose.x'], { parentPath: 'layout', index: 0 }).paths).toEqual(['layout/pose_xAlias2']);
    expect(aliasNodes(once, ['layout/pose.x'], { parentPath: 'layout', index: 0 }).paths).toEqual(['layout/pose_xAlias2']);
  });
});

describe('the key a section copied or moved under a section root takes', () => {
  const root = (): PrefSection => ({ name: 'R', members: {
    src: { name: 'Src', members: { holder: { name: 'Holder', members: { size: num('Size') } }, sizeAlias: { name: 'Other', members: {} } } },
    dst: { name: 'Dst', members: { sizeAlias: { name: 'There', members: {} } } },
  } });

  it('is none a leaf copied ahead of it took', () => {
    const { root: next, paths } = copyNodes(root(), ['src/holder', 'src/sizeAlias'], { parentPath: 'dst', index: 1 });
    expect(members(next, 'dst/holder')).toEqual(['sizeAlias2']);
    expect(paths).toEqual(['dst/holder', 'dst/sizeAlias3']);
    expect(keyClashes(next).size).toBe(0);
  });

  it('is none a leaf moved ahead of it took', () => {
    const start: PrefSection = { name: 'R', members: {
      a: { name: 'A', members: { holder: { name: 'Holder', members: { size: num('Size') } }, size: { name: 'Heading', members: {} } } },
      b: { name: 'B', members: { inner: { name: 'Inner', members: { sizeX: num('X') } } } },
    } };
    const { root: next, paths } = shiftNodes(start, ['a/holder', 'a/size'], { parentPath: 'b', index: 1 });
    expect(paths).toEqual(['b/holder', 'b/size2']);
    expect(keyClashes(next).size).toBe(0);
  });
});

describe('the key a copied leaf takes', () => {
  const text = (name: string): PrefLeaf => ({ kind: 'string', name, description: '', default: '' });
  const box = (children: Record<string, PrefLeaf>): PrefLeaf => ({ kind: 'object', name: 'Box', description: '', default: {}, children } as PrefLeaf);

  it('is numbered where it would hold its value inside a field already there', () => {
    const root: PrefGroup = { name: 'R', children: { a: box({ stroke: text('Stroke') }), b: box({ 'stroke.width': num('Width') }) } };
    expect(copyNodes(root, ['b/stroke.width'], { parentPath: 'a', index: 1 }).paths).toEqual(['a/stroke2.width']);
  });

  it('is one step where it lands in a group, whose keys are never paths', () => {
    const root: PrefGroup = { name: 'R', children: { a: box({ 'stroke.width': num('Width') }), g: { name: 'G', children: { stroke_width: num('Taken') } } } };
    for (const edit of [shiftNodes, copyNodes]) {
      const { root: next, paths } = edit(root, ['a/stroke.width'], { parentPath: 'g', index: 0 });
      expect(paths).toEqual(['g/stroke_width2']);
      expect(keyClashes(next).size).toBe(0);
    }
  });

  it('keeps its key beside a value leaf whose dotted key it would lead, as a label holds no value', () => {
    const label = { kind: 'label', name: 'Stroke', description: '', default: undefined } as PrefLeaf;
    const root: PrefGroup = { name: 'R', children: { a: box({ 'stroke.width': num('Width') }), b: box({ stroke: label }) } };
    expect(copyNodes(root, ['b/stroke'], { parentPath: 'a', index: 0 }).paths).toEqual(['a/stroke']);
  });
});

describe('a section copied or moved into an `object` leaf, whose leaves join the scope it lands in', () => {
  const box = (members: PrefSection['members']): PrefLeaf => ({ kind: 'object', name: 'Box', description: '', default: {}, children: members } as PrefLeaf);
  const edge = (): PrefSection => ({ name: 'Edge', members: { width: num('Width') } });

  it('numbers a copied leaf a leaf already there holds the value path of', () => {
    const root: PrefGroup = { name: 'R', children: { frame: box({ edge: edge() }) } };
    const { root: next, paths } = copyNodes(root, ['frame/edge'], { parentPath: 'frame', index: 1 });
    expect(paths).toEqual(['frame/edge2']);
    expect(members(next as never, 'frame/edge2')).toEqual(['width2']);
    expect(keyClashes(next).size).toBe(0);
  });

  it('keeps every member when a renamed leaf would take a sibling\'s key', () => {
    const sec = (): PrefSection => ({ name: 'Sec', members: { size: num('Size'), size2: { name: 'Sub', members: { other: num('Other') } } } });
    const root: PrefGroup = { name: 'R', children: { a: box({ sec: sec() }), b: box({ size: num('B') }) } };
    for (const edit of [shiftNodes, copyNodes]) {
      const { root: next } = edit(root, ['a/sec'], { parentPath: 'b', index: 1 });
      expect(members(next as never, 'b/sec')).toEqual(['size3', 'size2']);
      expect(keyClashes(next).size).toBe(0);
    }
  });

  it('numbers a moved one the same way', () => {
    const root: PrefGroup = { name: 'R', children: { a: box({ width: num('Width') }), b: box({ edge: edge() }) } };
    const { root: next, paths } = shiftNodes(root, ['b/edge'], { parentPath: 'a', index: 1 });
    expect(paths).toEqual(['a/edge']);
    expect(members(next as never, 'a/edge')).toEqual(['width2']);
    expect(keyClashes(next).size).toBe(0);
  });
});

describe('a copied group\'s paths to its own settings', () => {
  const flag = (name: string): PrefLeaf => ({ kind: 'boolean', name, description: '', default: false });
  const root: PrefGroup = { name: 'R', children: {
    g: { name: 'G', children: { on: flag('On'), size: { ...num('Size'), showIf: { path: 'g.on' } } as PrefLeaf, far: { ...num('Far'), showIf: { path: 'h.on' } } as PrefLeaf } },
    h: { name: 'H', children: { on: flag('On') } },
  } };

  it('read the copy\'s settings, and paths outside it stay', () => {
    const { root: next, paths } = copyNodes(root, ['g'], { parentPath: null, index: 1 });
    expect(paths).toEqual(['g2']);
    expect(nodeAt(next, 'g2/size')).toMatchObject({ showIf: { path: 'g2.on' } });
    expect(nodeAt(next, 'g2/far')).toMatchObject({ showIf: { path: 'h.on' } });
    expect(nodeAt(next, 'g')).toBe(root.children.g);
  });
});

describe('a key a host wrote that the editor would refuse', () => {
  const tree: PrefGroup = { name: 'R', children: { g: { name: 'G', children: { 'line-width': num('Line width') } }, h: { name: 'H', children: {} } } };

  it('is made into one it takes for an alias or a copy set down elsewhere', () => {
    expect(aliasNodes(tree, ['g/line-width'], { parentPath: 'h', index: 0 }).paths).toEqual(['h/lineWidth']);
    expect(copyNodes(tree, ['g/line-width'], { parentPath: 'h', index: 0 }).paths).toEqual(['h/lineWidth']);
  });
});
