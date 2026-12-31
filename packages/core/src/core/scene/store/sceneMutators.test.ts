import { describe, expect, it } from 'vitest';
import { POSE, makeScene } from '../testing/makeScene';
import { createEditingSession } from '../sessions/editingSession';
import { documentReads, sceneMutators } from './sceneMutators';
import { scenePoseAdapter } from './scenePoseAdapter';
import { SceneMembershipError } from '../undo/staleReplay';
import type { NodeId } from '@weasel-js/routing';

describe('sceneMutators.setChildOrder', () => {
  it('refuses an id that is not a child of the parent, leaving every container as it was', () => {
    const s = makeScene();
    const group = (): NodeId => s.add({ kind: 'group', layer: 'structures', pose: POSE, data: { label: 'g' } });
    const mark = (parent: NodeId): NodeId =>
      s.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'm' }, parent });
    const p = group();
    const q = group();
    const c1 = mark(p);
    const c2 = mark(p);
    const y = mark(q);
    const x = mark(q);
    const m = sceneMutators(s);

    expect(() => m.setChildOrder(p, [c2, x])).toThrow(/not a child/);
    expect(() => m.setChildOrder(p, [c2, c2])).toThrow(/more than once/);
    expect(s.childrenOf(p)).toEqual([c1, c2]);
    expect(s.childrenOf(q)).toEqual([y, x]);

    m.setChildOrder(p, [c2, c1]);
    expect(s.childrenOf(p)).toEqual([c2, c1]);
  });
});

describe('sceneMutators.setChildOrder around locked siblings', () => {
  function siblings(count: number) {
    const s = makeScene();
    const p = s.add({ kind: 'group', layer: 'structures', pose: POSE, data: { label: 'g' } });
    const kids = Array.from({ length: count }, (_, i) =>
      s.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: `c${i}` }, parent: p }));
    s.history.clear();
    return { s, p, kids, m: sceneMutators(s) };
  }

  it('moves the unlocked sibling past a locked one, either way round, as one undo step', () => {
    for (const lockedAt of [0, 1]) {
      const { s, p, kids: [a, b], m } = siblings(2);
      s.setLocked(lockedAt === 0 ? a! : b!, true);
      s.history.clear();
      m.setChildOrder(p, [b!, a!]);
      expect(s.childrenOf(p)).toEqual([b, a]);
      expect(s.history.undoDepth()).toBe(1);
      s.undo();
      expect(s.childrenOf(p)).toEqual([a, b]);
    }
  });

  it('keeps several locked siblings in place while the rest move round them', () => {
    const { s, p, kids: [a, b, c, d, e], m } = siblings(5);
    s.setLocked(b!, true);
    s.setLocked(d!, true);
    s.history.clear();
    m.setChildOrder(p, [e!, b!, c!, a!, d!]);
    expect(s.childrenOf(p)).toEqual([e, b, c, a, d]);
    expect(s.history.undoDepth()).toBe(1);
    s.undo();
    expect(s.childrenOf(p)).toEqual([a, b, c, d, e]);
  });

  it('refuses to swap two locked siblings before writing anything, unless the guard is lifted', () => {
    const { s, p, kids: [a, b, c], m } = siblings(3);
    s.setLocked(a!, true);
    s.setLocked(c!, true);
    s.history.clear();
    const version = s.getVersion();
    expect(() => s.batch('Outer', () => {
      try { m.setChildOrder(p, [c!, b!, a!]); } catch { /* kept going */ }
    })).not.toThrow();
    expect(s.childrenOf(p)).toEqual([a, b, c]);
    expect(s.getVersion()).toBe(version);
    s.unlocked(() => m.setChildOrder(p, [c!, b!, a!]));
    expect(s.childrenOf(p)).toEqual([c, b, a]);
  });

  it('records nothing for an order already held', () => {
    const { s, p, kids: [a, b], m } = siblings(2);
    s.setLocked(b!, true);
    s.history.clear();
    m.setChildOrder(p, [a!, b!]);
    expect(s.history.undoDepth()).toBe(0);
  });
});

describe('sceneMutators.setLayoutPose', () => {
  it('writes the pose as a layout write', () => {
    const s = makeScene();
    const id = s.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'm' } });
    const origins: string[] = [];
    s.onPoseWrite((writes) => { for (const w of writes) origins.push(w.origin); });
    const to = { ...POSE, x: POSE.x + 5 };
    sceneMutators(s).setLayoutPose(id, to);
    expect(s.get(id)?.pose).toEqual(to);
    expect(origins).toEqual(['layout']);
  });
});

describe('sceneMutators.setLayoutPose through an editing session', () => {
  it('reports a layout write, and a read-only session refuses it', () => {
    const s = makeScene();
    const id = s.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'm' } });
    const origins: string[] = [];
    s.onPoseWrite((writes) => { for (const w of writes) origins.push(w.origin); });
    const to = { ...POSE, x: POSE.x + 5 };
    sceneMutators(createEditingSession(s)).setLayoutPose(id, to);
    expect(s.get(id)?.pose).toEqual(to);
    expect(origins).toEqual(['layout']);

    const readOnly = createEditingSession(s, { readOnly: true });
    expect(() => sceneMutators(readOnly).setLayoutPose(id, POSE)).toThrow();
    expect(s.get(id)?.pose).toEqual(to);
  });
});

describe('documentReads.getPose', () => {
  it('names the missing node when asked for one the scene no longer holds, as scenePoseAdapter does', () => {
    const s = makeScene();
    const id = s.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'm' } });
    s.remove(id);
    expect(() => documentReads(s).getPose(id)).toThrow(SceneMembershipError);
    expect(() => scenePoseAdapter(s as never).getPose(id)).toThrow(SceneMembershipError);
  });
});
