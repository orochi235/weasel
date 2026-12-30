import { describe, expect, it } from 'vitest';
import { POSE, makeScene } from './testing/makeScene';
import { asNodeId } from './types';

/** A scene with two groups of two children each. */
function twoGroups() {
  const s = makeScene();
  const a = s.add({ kind: 'group', layer: 'structures', pose: POSE, data: { label: 'a' } });
  const b = s.add({ kind: 'group', layer: 'structures', pose: POSE, data: { label: 'b' } });
  const a1 = s.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'a1' }, parent: a });
  const a2 = s.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'a2' }, parent: a });
  const b1 = s.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'b1' }, parent: b });
  return { s, a, b, a1, a2, b1 };
}

describe('childrenVersion', () => {
  it('stands while nothing under the container changes, read as often as one likes', () => {
    const { s, a } = twoGroups();
    const v = s.childrenVersion(a);
    expect(s.childrenVersion(a)).toBe(v);
    expect(s.childrenVersion(a)).toBe(v);
  });

  it('moves for the container whose child was written, and only for it', () => {
    const { s, a, b, a1 } = twoGroups();
    const [va, vb, vRoots] = [s.childrenVersion(a), s.childrenVersion(b), s.childrenVersion(null)];
    s.update(a1, { data: { label: 'changed' } });
    expect(s.childrenVersion(a)).not.toBe(va);
    expect(s.childrenVersion(b)).toBe(vb);
    expect(s.childrenVersion(null)).toBe(vRoots);
    const va2 = s.childrenVersion(a);
    s.setPose(a1, { ...POSE, x: 5 });
    expect(s.childrenVersion(a)).not.toBe(va2);
    expect(s.childrenVersion(b)).toBe(vb);
  });

  it('moves when a child is added, removed, reordered, or moved out, and for both containers of a move', () => {
    const { s, a, b, a1, a2 } = twoGroups();
    let va = s.childrenVersion(a);
    const step = (write: () => void) => {
      write();
      const now = s.childrenVersion(a);
      expect(now).not.toBe(va);
      va = now;
    };
    step(() => s.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'a3' }, parent: a }));
    step(() => s.reorder(a2, 0));
    step(() => s.remove(a2));
    const vb = s.childrenVersion(b);
    step(() => s.move(a1, b));
    expect(s.childrenVersion(b)).not.toBe(vb);
  });

  it('moves on undo and redo of a child’s write', () => {
    const { s, a, a1 } = twoGroups();
    s.update(a1, { data: { label: 'changed' } });
    let va = s.childrenVersion(a);
    s.undo();
    expect(s.childrenVersion(a)).not.toBe(va);
    va = s.childrenVersion(a);
    s.redo();
    expect(s.childrenVersion(a)).not.toBe(va);
  });

  it('moves while a preview shows a child otherwise, and again when it is cleared', () => {
    const { s, a, b, a1 } = twoGroups();
    const [va, vb] = [s.childrenVersion(a), s.childrenVersion(b)];
    s.overrides.set(a1, { pose: { ...POSE, x: 40 } });
    const shown = s.childrenVersion(a);
    expect(shown).not.toBe(va);
    expect(s.childrenVersion(b)).toBe(vb);
    s.overrides.clear(a1);
    expect(s.childrenVersion(a)).not.toBe(shown);
  });

  it('moves when what a child derives from changes, wherever that is', () => {
    const { s, a, b, b1 } = twoGroups();
    const far = s.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'far' } });
    s.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'edge' }, parent: a, dependsOn: [far] });
    let [va, vb] = [s.childrenVersion(a), s.childrenVersion(b)];
    s.setPose(far, { ...POSE, x: 30 });
    expect(s.childrenVersion(a)).not.toBe(va);
    expect(s.childrenVersion(b)).toBe(vb);

    // The other end moves with the container it is in.
    s.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'edge 2' }, parent: a, dependsOn: [b1] });
    [va, vb] = [s.childrenVersion(a), s.childrenVersion(b)];
    s.setPose(b, { ...POSE, x: 30 });
    expect(s.childrenVersion(a)).not.toBe(va);
    expect(s.childrenVersion(b)).toBe(vb);

    va = s.childrenVersion(a);
    s.setPose(a, { ...POSE, x: 7 });
    // An edge's own pose is read in its container's frame, which moved under it.
    expect(s.childrenVersion(a)).not.toBe(va);
  });

  it('moves when a child hugs children of its own and one of them changes', () => {
    const { s, a, b, b1 } = twoGroups();
    const hug = s.add({ kind: 'group', layer: 'structures', pose: POSE, data: { label: 'hug' }, parent: a, dependsOn: 'children' });
    const inner = s.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'inner' }, parent: hug });
    let [va, vb] = [s.childrenVersion(a), s.childrenVersion(b)];
    s.setPose(inner, { ...POSE, x: 30 });
    expect(s.childrenVersion(a)).not.toBe(va);
    expect(s.childrenVersion(b)).toBe(vb);
    [va, vb] = [s.childrenVersion(a), s.childrenVersion(b)];
    s.remove(inner);
    expect(s.childrenVersion(a)).not.toBe(va);
    expect(s.childrenVersion(b)).toBe(vb);
    s.setPose(b1, { ...POSE, x: 2 });
    expect(s.childrenVersion(b)).not.toBe(vb);
  });

  it('stands for a container that is itself moved, whose plain children read as they did', () => {
    const { s, a, b, b1 } = twoGroups();
    s.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'edge' }, dependsOn: [b1] });
    const [va, vb] = [s.childrenVersion(a), s.childrenVersion(b)];
    s.setPose(a, { ...POSE, x: 30 });
    s.setPose(b, { ...POSE, x: 30 });
    expect(s.childrenVersion(a)).toBe(va);
    expect(s.childrenVersion(b)).toBe(vb);
  });

  it('moves for every container when the scene cannot say what a change reached', () => {
    const { s, a, b } = twoGroups();
    const [va, vb] = [s.childrenVersion(a), s.childrenVersion(b)];
    s.setLayerVisible('plantings', false);
    expect(s.childrenVersion(a)).not.toBe(va);
    expect(s.childrenVersion(b)).not.toBe(vb);
    expect(s.childrenVersion(asNodeId('nowhere'))).toBeGreaterThan(0);
  });
});

it('advances a removed container’s own version and advances it again on undo', () => {
  const { s, a } = twoGroups();
  const before = s.childrenVersion(a);
  const children = [...s.childrenOf(a)];
  s.remove(a);
  expect(s.childrenOf(a)).toEqual([]);
  const absent = s.childrenVersion(a);
  expect(absent).toBeGreaterThan(before);
  s.undo();
  expect(s.childrenOf(a)).toEqual(children);
  expect(s.childrenVersion(a)).toBeGreaterThan(absent);
});
