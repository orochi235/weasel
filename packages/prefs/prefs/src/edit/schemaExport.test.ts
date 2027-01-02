import { describe, expect, it } from 'vitest';
import type { PrefGroup, PrefSection } from '@weasel-js/prefs';
import { changedAttributes, changedPaths, diffSchemas, formatChanges, KEEP, printSchema, printValue } from './schemaExport';
import { joinPath, keyOf, keysOf, moveNodes, nodeAt, renameKey, setAttribute } from './schemaEdit';

const ROOT: PrefGroup = {
  name: 'Root',
  description: "It's here",
  children: {
    a: { name: 'A', children: {
      x: { kind: 'number', name: 'X', description: '', default: 1, min: 0, unit: { toDisplay: (v: number) => v } as never },
      e: { kind: 'enum', name: 'E', description: '', default: 'p', options: [{ value: 'p', label: 'P' }, { value: 'q', label: 'Q' }] },
    } },
    'odd-key': { kind: 'boolean', name: 'B', description: '', default: true, encoding: { read: () => true, write: (on: boolean) => on } },
  },
};

describe('printSchema', () => {
  it('prints a class instance attribute as KEEP_FROM_SOURCE', () => {
    class Unit { scale = 2; }
    const tree: PrefGroup = { name: 'R', children: { n: { kind: 'number', name: 'N', description: '', default: 1, unit: new Unit() as never } } };
    expect(printSchema(tree)).toContain(`unit: ${KEEP}`);
  });

  it("leaves out a group's empty description and keeps a leaf's", () => {
    const tree: PrefGroup = { name: 'R', description: '', children: {
      g: { name: 'G', description: '', children: { b: { kind: 'boolean', name: 'B', description: '', default: true } } },
    } };
    const back = new Function(`return (${printSchema(tree)});`)();
    expect(back).toEqual({ name: 'R', children: { g: { name: 'G', children: { b: { kind: 'boolean', name: 'B', description: '', default: true } } } } });
  });

  it('prints a section inside an object leaf with its members, and names it in a change', () => {
    const leaf = { kind: 'boolean', name: 'W', description: '', default: true } as const;
    const tree: PrefGroup = { name: 'R', children: {
      o: { kind: 'object', name: 'O', description: '', default: {}, children: { s: { name: 'S', members: { w: leaf } } } },
    } };
    const back = new Function(`return (${printSchema(tree)});`)();
    expect(back.children.o.children.s).toEqual({ name: 'S', members: { w: leaf } });
    const bare: PrefGroup = { name: 'R', children: { o: { kind: 'object', name: 'O', description: '', default: {}, children: {} } } };
    expect(diffSchemas(bare, tree)).toEqual([
      { op: 'add', path: 'o/s', kind: 'section' },
      { op: 'add', path: 'o/s/w', kind: 'boolean' },
    ]);
  });

  it('prints a literal that evaluates back to the tree, with code as KEEP_FROM_SOURCE', () => {
    const text = printSchema(ROOT);
    const STUB = Symbol('keep');
    const back = new Function(KEEP, `return (${text});`)(STUB);
    expect(back.description).toBe("It's here");
    expect(back.children.a.children.x.unit).toBe(STUB);
    expect(back.children['odd-key'].encoding).toBe(STUB);
    expect(back.children.a.children.e.options).toEqual([{ value: 'p', label: 'P' }, { value: 'q', label: 'Q' }]);
    expect(Object.keys(back.children)).toEqual(['a', 'odd-key']);
  });

  it("keeps the undefined default a clearable enum and an alias must declare", () => {
    const tree: PrefGroup = { name: 'R', children: {
      e: { kind: 'enum', name: 'E', description: '', default: undefined, clearable: true, options: [{ value: 'p', label: 'P' }] },
      a: { kind: 'alias', name: 'A', description: '', default: undefined, of: 'e' },
    } };
    const back = new Function(`return (${printSchema(tree)});`)();
    expect(Object.hasOwn(back.children.e, 'default') && Object.hasOwn(back.children.a, 'default')).toBe(true);
  });

  it('quotes keys that are not identifiers and prints option rows one per line', () => {
    const text = printSchema(ROOT);
    expect(text).toContain("'odd-key': {");
    expect(text).toContain("{ value: 'p', label: 'P' },");
  });
});

describe('printValue', () => {
  it('prints a string that reads back as itself, line breaks of either kind included', () => {
    for (const text of ['a\rb', 'a\r\nb', "it's \\ here", 'a\u2028b']) {
      expect(new Function(`return ${printValue(text)};`)()).toBe(text);
    }
  });

  it('prints a `__proto__` entry as an own key of the literal, not its prototype', () => {
    const map = JSON.parse('{"__proto__": 1, "b": 2}') as Record<string, unknown>;
    for (const printed of [printValue(map), printValue({ m: map })]) {
      const back = new Function(`return (${printed});`)() as Record<string, unknown>;
      const held = 'm' in back ? back.m as Record<string, unknown> : back;
      expect(Object.hasOwn(held, '__proto__')).toBe(true);
      expect(Object.getPrototypeOf(held)).toBe(Object.prototype);
    }
  });
  it('prints a bigint and a negative zero that read back as themselves, and tells them apart in a diff', () => {
    for (const v of [42n, -0, { at: 7n, dir: -0 }]) expect(new Function(`return (${printValue(v)});`)()).toEqual(v);
    const leaf = (d: unknown): PrefGroup => ({ name: 'R', children: { n: { kind: 'number', name: 'N', description: '', default: d as number } } });
    expect(diffSchemas(leaf(0), leaf(-0))).toEqual([{ op: 'attr', path: 'n', key: 'default', from: 0, to: -0 }]);
    expect(diffSchemas(leaf(42n), leaf(43n))).toHaveLength(1);
  });
});

describe('diffSchemas', () => {
  it('reports an attribute change, a rename as a move, and a reorder', () => {
    let next = setAttribute(ROOT, 'a/x', 'min', 5);
    next = renameKey(next, 'a/e', 'mode');
    next = moveNodes(next, ['odd-key'], { parentPath: null, index: 0 }).root;
    const changes = diffSchemas(ROOT, next);
    expect(changes).toContainEqual({ op: 'attr', path: 'a/x', key: 'min', from: 0, to: 5 });
    expect(changes).toContainEqual({ op: 'move', from: 'a/e', to: 'a/mode' });
    expect(changes).toContainEqual({ op: 'reorder', path: '' });
  });

  it('takes a node made at a moved node\'s old path for a new one, where an origin places the moved one', () => {
    const before: PrefGroup = { name: 'R', children: { g: { name: 'G', children: {} } } };
    const renamed = renameKey(before, 'g', 'h');
    const next: PrefGroup = { ...renamed, children: { ...renamed.children, g: { name: 'G', children: {} } } };
    const changes = diffSchemas(before, next, (node) => (node === renamed.children.h ? 'g' : undefined));
    expect(changes).toContainEqual({ op: 'move', from: 'g', to: 'h' });
    expect(changes).toContainEqual({ op: 'add', path: 'g', kind: 'group' });
  });

  it('reports a reorder inside a group that was also re-keyed', () => {
    const next = moveNodes(renameKey(ROOT, 'a', 'b'), ['b/e'], { parentPath: 'b', index: 0 }).root;
    const changes = diffSchemas(ROOT, next);
    expect(changes).toContainEqual({ op: 'move', from: 'a', to: 'b' });
    expect(changes).toContainEqual({ op: 'reorder', path: 'b' });
  });

  it('carries a moved group\'s children with it instead of reporting each', () => {
    const next = moveNodes(
      { name: 'R', children: { g: { name: 'G', children: { k: { kind: 'string', name: 'K', description: '', default: '' } } }, h: { name: 'H', children: {} } } },
      ['g'], { parentPath: 'h', index: 0 },
    ).root;
    const changes = diffSchemas({ name: 'R', children: { g: { name: 'G', children: { k: { kind: 'string', name: 'K', description: '', default: '' } } }, h: { name: 'H', children: {} } } }, next);
    expect(changes).toEqual([{ op: 'move', from: 'g', to: 'h/g' }]);
    // So the moved group's row is the one marked, and the rows under it are not.
    expect([...changedPaths(changes)]).toEqual(['h/g']);
  });

  it('marks a node under a moved group once that node itself changes', () => {
    const before: PrefGroup = { name: 'R', children: { g: { name: 'G', children: { k: { kind: 'string', name: 'K', description: '', default: '' } } }, h: { name: 'H', children: {} } } };
    const moved = moveNodes(before, ['g'], { parentPath: 'h', index: 0 }).root;
    const changes = diffSchemas(before, setAttribute(moved, 'h/g/k', 'name', 'Kay'));
    expect([...changedPaths(changes)].sort()).toEqual(['h/g', 'h/g/k']);
  });

  it('names the attributes of one node that changed, and its key when a move renamed it', () => {
    const changes = diffSchemas(ROOT, renameKey(setAttribute(setAttribute(ROOT, 'a/x', 'min', 2), null, 'name', 'Top'), 'a/x', 'ex'));
    expect([...changedAttributes(changes, 'a/ex')].sort()).toEqual(['$key', 'min']);
    expect([...changedAttributes(changes, null)]).toEqual(['name']);
    expect([...changedAttributes(changes, 'a/e')]).toEqual([]);
  });

  it('does not report a function attribute that kept its identity', () => {
    const next = setAttribute(ROOT, 'odd-key', 'name', 'Bee');
    expect(diffSchemas(ROOT, next)).toEqual([{ op: 'attr', path: 'odd-key', key: 'name', from: 'B', to: 'Bee' }]);
  });

  it('pairs a node with the destination its origin names before any node is matched by name', () => {
    const size = (n: number): PrefGroup['children'][string] => ({ kind: 'number', name: 'Size', description: '', default: n });
    const before: PrefGroup = { name: 'R', children: { a: size(1), b: size(2) } };
    const c = size(2);
    const after: PrefGroup = { name: 'R', children: { c } };
    expect(diffSchemas(before, after, (n) => (n === c ? 'b' : undefined))).toEqual([
      { op: 'remove', path: 'a', kind: 'number' },
      { op: 'move', from: 'b', to: 'c' },
    ]);
  });

  it('tells a root key holding a slash from a key nested under a group', () => {
    const leaf = (name: string): PrefGroup['children'][string] => ({ kind: 'boolean', name, description: '', default: true });
    const tree: PrefGroup = { name: 'R', children: { 'file/open': leaf('Root'), file: { name: 'File', children: { open: leaf('Nested') } } } };
    const root = joinPath(null, 'file/open');
    expect([root, keyOf(root), keysOf(root)]).toEqual(['file~1open', 'file/open', ['file/open']]);
    expect(nodeAt(tree, root)!.name).toBe('Root');
    expect(nodeAt(tree, joinPath('file', 'open'))!.name).toBe('Nested');
    const renamed: PrefGroup = { ...tree, children: { ...tree.children, 'file/open': leaf('Renamed') } };
    expect(diffSchemas(tree, renamed)).toEqual([{ op: 'attr', path: root, key: 'name', from: 'Root', to: 'Renamed' }]);
  });

  it('formats one line per change', () => {
    expect(formatChanges([
      { op: 'add', path: 'a/n', kind: 'number' },
      { op: 'remove', path: 'a/o', kind: 'group' },
      { op: 'move', from: 'a/e', to: 'a/mode' },
      { op: 'attr', path: 'a/x', key: 'min', from: 0, to: 5 },
    ])).toBe(['+ a/n  (number)', '− a/o  (group)', '↕ a/e → a/mode', '~ a/x.min  0 → 5'].join('\n'));
  });

  it('prints an object or an array value on one line with no trailing comma', () => {
    expect(formatChanges([{ op: 'attr', path: 'a/x', key: 'enableIf', from: undefined, to: { path: 'a.b', is: true } }]))
      .toBe("~ a/x.enableIf  (unset) → { path: 'a.b', is: true }");
    expect(formatChanges([{ op: 'attr', path: 'a/x', key: 'options', from: [], to: [{ value: 'p', label: 'P', hint: { a: 1, b: [2, 3] } }] }]))
      .toBe("~ a/x.options  [] → [ { value: 'p', label: 'P', hint: { a: 1, b: [2, 3] } } ]");
  });
});

describe('a section root', () => {
  const NODE: PrefSection = {
    name: 'Properties',
    members: { layout: { name: 'Layout', members: { 'pose.x': { kind: 'number', name: 'X', description: '', default: 0 } } } },
  };

  it('prints members and quotes a dotted key', () => {
    const literal = printSchema(NODE);
    expect(literal).toContain("'pose.x': {");
    expect(literal).not.toContain('children');
    expect(new Function(`return ${literal}`)()).toEqual(NODE);
  });

  it('names a changed leaf by its section and its key', () => {
    const changes = diffSchemas(NODE, setAttribute(NODE, 'layout/pose.x', 'default', 4));
    expect(formatChanges(changes)).toBe('~ layout/pose.x.default  0 → 4');
  });
});
