import type { PrefGroup, PrefLeaf } from '@weasel-js/prefs';
import type { SchemaNode } from '@weasel-js/prefs/edit';
import { describe, expect, it } from 'vitest';
import { drawsNode, heldDrop, previewDrop, previewMark, previewTarget, sameDrop, treeTakesNew } from './previewDrop';

const leaf = (name: string): PrefLeaf => ({ kind: 'boolean', name, description: '', default: false });
const ROOT: PrefGroup = {
  name: '',
  children: {
    author: leaf('Author'),
    canvas: { name: 'Canvas', children: { grid: leaf('Grid'), snap: leaf('Snap'), box: { name: 'Box', as: 'panel', children: {} } } },
  },
};
const TAB: PrefGroup = { name: 'New tab', as: 'tab', children: {} };
const PAGE: PrefGroup = { name: 'New page', as: 'page', children: {} };

describe('a drag of several nodes', () => {
  const nodes = [ROOT.children.author!, (ROOT.children.canvas as PrefGroup).children.snap!];
  const paths = ['author', 'canvas/snap'];

  it('lands them together, from wherever each sat', () => {
    expect(previewTarget(ROOT, { path: 'canvas.grid', where: 'after' }, nodes, paths)).toEqual({ parentPath: 'canvas', index: 1 });
    expect(previewDrop(ROOT, { path: 'canvas.grid', where: 'after' }, nodes, paths).from).toEqual(['author', 'canvas.snap']);
  });

  it('is refused whole when one of them would land inside itself', () => {
    expect(previewTarget(ROOT, { path: 'canvas.box', where: 'into' }, [nodes[0]!, ROOT.children.canvas!], ['author', 'canvas'])).toBeNull();
  });
});

describe('previewTarget', () => {
  it('lands beside the leaf under the pointer, among its siblings', () => {
    expect(previewTarget(ROOT, { path: 'canvas.grid', where: 'before' }, [leaf('X')], [])).toEqual({ parentPath: 'canvas', index: 0 });
    expect(previewTarget(ROOT, { path: 'canvas.grid', where: 'after' }, [leaf('X')], [])).toEqual({ parentPath: 'canvas', index: 1 });
  });

  it('lands at the end of the group under the pointer, the root for the root\'s own page', () => {
    expect(previewTarget(ROOT, { path: 'canvas.box', where: 'into' }, [leaf('X')], [])).toEqual({ parentPath: 'canvas/box', index: 0 });
    expect(previewTarget(ROOT, { path: '', where: 'into' }, [PAGE], [])).toEqual({ parentPath: null, index: 2 });
    // The root takes pages alone.
    expect(previewTarget(ROOT, { path: '', where: 'into' }, [TAB], [])).toBeNull();
  });

  it('refuses a group dropped into itself, a drop into a leaf, and a path the schema lacks', () => {
    expect(previewTarget(ROOT, { path: 'canvas.box', where: 'into' }, [ROOT.children.canvas!], ['canvas'])).toBeNull();
    expect(previewTarget(ROOT, { path: 'author', where: 'into' }, [leaf('X')], [])).toBeNull();
    expect(previewTarget(ROOT, { path: 'gone', where: 'before' }, [leaf('X')], [])).toBeNull();
    expect(previewTarget(ROOT, null, [leaf('X')], [])).toBeNull();
  });
});

describe('a drag over the preview', () => {
  it('goes into a rail entry\'s group when it holds a leaf, and beside the entry when it holds only groups', () => {
    const edge = { path: 'canvas', where: 'before', rail: true } as const;
    expect(previewMark(edge, [leaf('X')])).toEqual({ path: 'canvas', where: 'into', rail: true });
    expect(previewMark(edge, [PAGE])).toBe(edge);
    expect(previewMark({ path: 'canvas.grid', where: 'before' }, [leaf('X')])).toEqual({ path: 'canvas.grid', where: 'before' });
    expect(previewTarget(ROOT, edge, [PAGE], [])).toEqual({ parentPath: null, index: 1 });
  });

  it('takes a page into a rail entry\'s group, and nothing that would nest past the depth allowed', () => {
    const into = { path: 'canvas', where: 'into', rail: true } as const;
    expect(previewTarget(ROOT, into, [PAGE], [])).toEqual({ parentPath: 'canvas', index: 3 });
    expect(previewTarget(ROOT, into, [PAGE], [], 2)).toEqual({ parentPath: 'canvas', index: 3 });
    expect(previewTarget(ROOT, into, [PAGE], [], 1)).toBeNull();
    expect(previewTarget(ROOT, into, [leaf('X')], [], 1)).toEqual({ parentPath: 'canvas', index: 3 });
    expect(treeTakesNew(ROOT, PAGE, 'canvas/box', 2)).toBe(false);
    expect(treeTakesNew(ROOT, PAGE, 'canvas/box', 3)).toBe(true);
  });

  it('hands the form the nodes and the value paths they sit at', () => {
    const box = (ROOT.children.canvas as PrefGroup).children.box!;
    expect(previewDrop(ROOT, { path: 'author', where: 'after' }, [box], ['canvas/box'])).toEqual({ path: 'author', where: 'after', nodes: [box], from: ['canvas.box'] });
  });

  it('is the same drop while it would draw the same form', () => {
    const x = leaf('X');
    const a = previewDrop(ROOT, { path: 'author', where: 'after' }, [x], []);
    expect(sameDrop(a, previewDrop(ROOT, { path: 'author', where: 'after' }, [x], []))).toBe(true);
    expect(sameDrop(a, previewDrop(ROOT, { path: 'author', where: 'before' }, [x], []))).toBe(false);
    expect(sameDrop(a, previewDrop(ROOT, { path: 'author', where: 'after' }, [leaf('X')], []))).toBe(false);
    expect(sameDrop(a, null)).toBe(false);
    expect(sameDrop(null, null)).toBe(true);
  });

  it('wants no ghost while the form draws the node, which it may not for a drop into a rail entry', () => {
    expect(drawsNode(null)).toBe(false);
    expect(drawsNode({ path: 'author', where: 'after', nodes: [] })).toBe(true);
    expect(drawsNode({ path: 'canvas', where: 'before', rail: true, nodes: [] })).toBe(true);
    expect(drawsNode({ path: 'canvas', where: 'into', rail: true, nodes: [] })).toBe(false);
    expect(drawsNode({ path: '', where: 'home', nodes: [] })).toBe(false);
  });

  it('holds a node of the schema where it sits while it has nowhere to land, and draws nothing for a new one', () => {
    const grid = (ROOT.children.canvas as PrefGroup).children.grid!;
    expect(heldDrop(ROOT, [grid], ['canvas.grid'])).toEqual({ path: '', where: 'home', nodes: [grid], from: ['canvas.grid'] });
    // Still a drop, so the form knows a drag is on and opens its empty fragments to it.
    expect(heldDrop(ROOT, [TAB], [])).toEqual({ path: '', where: 'home', nodes: [TAB], from: [] });
    expect(heldDrop({ name: 'Rect', description: '', members: {} }, [grid], ['grid'])).toBeNull();
  });
});

describe('treeTakesNew', () => {
  it('takes pages alone at the top level, and what fits under a row', () => {
    expect(treeTakesNew(ROOT, PAGE, null)).toBe(true);
    expect(treeTakesNew(ROOT, TAB, null)).toBe(false);
    expect(treeTakesNew(ROOT, TAB, 'canvas')).toBe(true);
    expect(treeTakesNew(ROOT, TAB, 'author')).toBe(false);
  });
});

describe('an object field as a drop\'s place', () => {
  const OBJ: PrefGroup = {
    name: '',
    children: {
      canvas: { name: 'Canvas', children: {
        stroke: { kind: 'object', name: 'Stroke', description: '', default: {}, children: { on: leaf('On') } } as PrefLeaf,
        snap: leaf('Snap'),
      } },
    },
  };

  it('takes a pref moved beside a field of the object', () => {
    expect(previewTarget(OBJ, { path: 'canvas.stroke.on', where: 'after' }, [leaf('Snap')], ['canvas/snap']))
      .toEqual({ parentPath: 'canvas/stroke', index: 1 });
  });

  it('takes a new field into the object in the tree', () => {
    expect(treeTakesNew(OBJ, leaf('X'), 'canvas/stroke')).toBe(true);
  });
});

describe('a field of an object, named by its value path', () => {
  const DEEP: PrefGroup = {
    name: '',
    children: {
      page: { name: 'Page', children: {
        stroke: { kind: 'object', name: 'Stroke', description: '', default: {}, children: {
          'dash.length': leaf('Dash'),
          caps: { name: 'Caps', members: { round: leaf('Round') } },
        } } as PrefLeaf,
        snap: leaf('Snap'),
      } },
    },
  };
  const caps = (DEEP.children.page as PrefGroup).children.stroke as unknown as { children: { caps: SchemaNode } };

  it('takes a drop beside a field keyed by a dotted path, and beside one in a section', () => {
    expect(previewTarget(DEEP, { path: 'page.stroke.dash.length', where: 'after' }, [leaf('X')], [])).toEqual({ parentPath: 'page/stroke', index: 1 });
    expect(previewTarget(DEEP, { path: 'page.stroke.round', where: 'before' }, [leaf('X')], [])).toEqual({ parentPath: 'page/stroke/caps', index: 0 });
  });

  it('hands the form the value path of each node it draws, and none for a section, which it does not', () => {
    expect(heldDrop(DEEP, [leaf('Dash'), leaf('Round')], ['page/stroke/dash.length', 'page/stroke/caps/round'])?.from)
      .toEqual(['page.stroke.dash.length', 'page.stroke.round']);
    const snap = (DEEP.children.page as PrefGroup).children.snap!;
    expect(heldDrop(DEEP, [caps.children.caps, snap], ['page/stroke/caps', 'page/snap'])).toEqual({ path: '', where: 'home', nodes: [snap], from: ['page.snap'] });
  });
});
