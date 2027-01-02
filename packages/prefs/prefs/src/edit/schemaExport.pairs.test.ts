import { describe, expect, it } from 'vitest';
import type { PrefGroup, PrefLeaf } from '@weasel-js/prefs';
import { copyNodes } from './schemaEdit';
import { diffSchemas } from './schemaExport';

const num = (name: string): PrefLeaf => ({ kind: 'number', name, description: '', default: 1 });

describe('pairing nodes across a diff', () => {
  it('reports a child its origin moved out of a moved branch, and a replacement made in its place as new', () => {
    const x = num('X');
    const before: PrefGroup = { name: 'R', children: { a: { name: 'A', children: { x } } } };
    const after: PrefGroup = { name: 'R', children: { b: { name: 'A', children: { x: num('X') } }, y: x } };
    const changes = diffSchemas(before, after, (n) => (n === x ? 'a/x' : undefined));
    expect(changes).toContainEqual({ op: 'move', from: 'a', to: 'b' });
    expect(changes).toContainEqual({ op: 'move', from: 'a/x', to: 'y' });
    expect(changes).toContainEqual({ op: 'add', path: 'b/x', kind: 'number' });
  });
});

describe('a copy beside its original', () => {
  it('is reported as the one addition, though it holds the object its original does', () => {
    const width = num('Width');
    const before: PrefGroup = { name: 'R', children: { g: { name: 'G', children: { width } } } };
    const { root, paths } = copyNodes(before, ['g/width'], { parentPath: 'g', index: 1 });
    expect(paths).toEqual(['g/width2']);
    expect(diffSchemas(before, root, (n) => (n === width ? 'g/width' : undefined))).toEqual([{ op: 'add', path: 'g/width2', kind: 'number' }]);
  });
});
