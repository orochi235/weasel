import { describe, expect, it } from 'vitest';
import type { PrefGroup, PrefLeaf } from '@weasel-js/prefs';
import { afterTaken, packSent } from './sent';
import { nodeAt, renameKey, setAttribute } from './schemaEdit';

const SOURCE: PrefGroup = {
  name: 'Root',
  children: {
    snap: { kind: 'boolean', name: 'Snap', description: '', default: false },
    cut: { kind: 'number', name: 'Cut', description: '', default: 1 },
  },
};

describe('a submission the source has taken', () => {
  const sent = setAttribute(SOURCE, 'snap', 'name', 'Snap to grid');

  it('leaves the source itself when nothing was edited since', () => {
    // The source took the rename, and worded it its own way.
    const taken = setAttribute(SOURCE, 'snap', 'name', 'Snap to the grid');
    expect(afterTaken(sent, packSent(sent, SOURCE), taken)).toBe(taken);
  });

  it('keeps an edit made after the submission, on top of the source that took it', () => {
    const since = setAttribute(sent, 'cut', 'default', 4);
    const next = afterTaken(since, packSent(sent, SOURCE), sent);
    expect(nodeAt(next, 'snap')).toMatchObject({ name: 'Snap to grid' });
    expect(nodeAt(next, 'cut')).toMatchObject({ default: 4 });
  });

  it('keeps the code of a leaf moved after the submission, taken back from the source that took it', () => {
    // The source is rebuilt as it takes the submission, so its code is new objects.
    const made = (): PrefGroup => ({ ...SOURCE, children: { ...SOURCE.children, snap: { ...SOURCE.children.snap!, encoding: { read: (v: unknown) => !!v, write: (on: boolean) => on } } as PrefLeaf } });
    const before = made();
    const submitted = setAttribute(before, 'snap', 'name', 'Snap to grid');
    const moved = renameKey(submitted, 'snap', 'snapping');
    const taken = setAttribute(made(), 'snap', 'name', 'Snap to grid');
    const next = afterTaken(moved, packSent(submitted, before), taken, undefined, before);
    const encodingAt = (root: PrefGroup, path: string) => (nodeAt(root, path) as { encoding?: unknown }).encoding;
    expect(encodingAt(next, 'snapping')).toBe(encodingAt(taken, 'snap'));
  });
});

describe('a submission holding a bigint default', () => {
  it('is packed and taken back with the same default', () => {
    const big = setAttribute(SOURCE, 'cut', 'default', 0n);
    const sent = packSent(big, SOURCE);
    const edited = setAttribute(big, 'snap', 'name', 'Snap to grid');
    expect(nodeAt(afterTaken(edited, sent, big), 'cut')).toMatchObject({ default: 0n });
  });
});

describe('a leaf renamed before the submission and again after it', () => {
  it('keeps its code once the source takes the first rename', () => {
    const made = (key: string): PrefGroup => ({ ...SOURCE, children: { cut: SOURCE.children.cut!, [key]: { ...SOURCE.children.snap!, encoding: { read: (v: unknown) => !!v, write: (on: boolean) => on } } as PrefLeaf } });
    const before = made('snap');
    const submitted = renameKey(before, 'snap', 'snapping');
    const later = renameKey(submitted, 'snapping', 'snapToGrid');
    const taken = made('snapping');
    const next = afterTaken(later, packSent(submitted, before), taken, undefined, before);
    const encodingAt = (root: PrefGroup, path: string) => (nodeAt(root, path) as { encoding?: unknown }).encoding;
    expect(encodingAt(next, 'snapToGrid')).toBe(encodingAt(taken, 'snapping'));
  });
});
