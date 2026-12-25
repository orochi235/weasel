import { describe, expect, it, vi } from 'vitest';
import { IDENTITY_POSE_COMPOSITION, asNodeId, createEditingSession, createScene } from '@weasel-js/core';
import { pref, type PrefLeaf } from '@weasel-js/prefs';
import { warnUnwritable } from './commitLeaf';
import { leafWrites } from './leafWrites';

const opacity: PrefLeaf = { kind: 'number', name: 'Opacity', description: '', default: 1 };
const leaf = { path: 'pose.opacity', leaf: opacity };

function setup() {
  const scene = createScene<{ kind: string }, 'default', Record<string, number>>({
    composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'default' }],
  });
  scene.add({ id: asNodeId('a'), kind: 'mark', layer: 'default', pose: { x: 0, opacity: 0.5 }, data: { kind: 'thing' } });
  const selection = { current: [asNodeId('a')] };
  return { scene, selection, pose: () => scene.get(asNodeId('a'))!.pose };
}

describe('leafWrites', () => {
  it("hands each node's own fields beside the leaf to the edit", () => {
    const { scene, selection, pose } = setup();
    scene.add({ id: asNodeId('b'), kind: 'mark', layer: 'default', pose: { x: 3, opacity: 0.2 }, data: { kind: 'thing' } });
    const both = { current: [...selection.current, asNodeId('b')] };
    leafWrites(scene).commit(both, leaf, (_prev, siblings) => (siblings?.x as number) / 10);
    expect([pose().opacity, scene.get(asNodeId('b'))!.pose.opacity]).toEqual([0, 0.3]);
  });

  it('puts each node back as it was when its edit is canceled, outside undo', () => {
    const { scene, selection, pose } = setup();
    scene.add({ id: asNodeId('b'), kind: 'mark', layer: 'default', pose: { x: 0, opacity: 0.2 }, data: { kind: 'thing' } });
    const both = { current: [...selection.current, asNodeId('b')] };
    const before = scene.historyEntries().length;
    const w = leafWrites(scene);
    w.draft(both, leaf, () => 0.7);
    // A canceled edit hands its one starting value back through the drafts first, over a mixed selection too.
    w.draft(both, leaf, () => 0.5);
    w.cancel!(leaf);
    expect([pose().opacity, scene.get(asNodeId('b'))!.pose.opacity]).toEqual([0.5, 0.2]);
    expect(scene.historyEntries()).toHaveLength(before);
  });

  it('keeps a change made between a draft that never committed and the next edit', () => {
    const { scene, selection, pose } = setup();
    const w = leafWrites(scene);
    // A slider dragged away and back fires no change, so these drafts never reach a commit.
    w.draft(selection, leaf, () => 0.7);
    w.draft(selection, leaf, () => 0.5);
    scene.batch('Move', () => scene.setPose(asNodeId('a'), { ...pose(), x: 50 }));
    w.draft(selection, leaf, () => 0.6);
    w.commit(selection, leaf, () => 0.8);
    expect(pose()).toEqual({ x: 50, opacity: 0.8 });
  });

  it('keeps a change made after a draft that never committed, through a reset or a commit sent with no draft', () => {
    for (const end of ['reset', 'commit'] as const) {
      const { scene, selection, pose } = setup();
      const w = leafWrites(scene);
      w.draft(selection, leaf, () => 0.7);
      w.draft(selection, leaf, () => 0.5);
      scene.batch('Move', () => scene.setPose(asNodeId('a'), { ...pose(), x: 50 }));
      if (end === 'reset') w.reset(selection, [leaf], 'Opacity');
      else w.commit(selection, leaf, () => 0.8);
      expect(pose()).toEqual({ x: 50, opacity: end === 'reset' ? 1 : 0.8 });
    }
  });

  it("puts back only the parts a draft wrote when the node's data changes outside the edit", () => {
    const x = { path: 'pose.x', leaf: { kind: 'number', name: 'X', description: '', default: 0 } as PrefLeaf };
    for (const end of ['cancel', 'commit'] as const) {
      const { scene, selection, pose } = setup();
      const w = leafWrites(scene);
      w.draft(selection, x, () => 40);
      scene.batch('Label', () => scene.update(asNodeId('a'), { data: { kind: 'labeled' } }));
      if (end === 'cancel') w.cancel!(x);
      else {
        w.commit(selection, x, () => 60);
        expect(pose().x).toBe(60);
        scene.undo();
      }
      expect([pose(), scene.get(asNodeId('a'))!.data]).toEqual([{ x: 0, opacity: 0.5 }, { kind: 'labeled' }]);
    }
  });

  it('puts back each of two edits overlapping on one root, canceled in either order', () => {
    const x = { path: 'pose.x', leaf: { kind: 'number', name: 'X', description: '', default: 0 } as PrefLeaf };
    for (const order of [[x, leaf], [leaf, x], 'all'] as const) {
      const { scene, selection, pose } = setup();
      const w = leafWrites(scene);
      w.draft(selection, x, () => 40);
      w.draft(selection, leaf, () => 0.9);
      expect(pose()).toEqual({ x: 40, opacity: 0.9 });
      if (order === 'all') w.cancelAll();
      else {
        w.cancel!(order[0]);
        expect(pose()).toEqual(order[0] === x ? { x: 0, opacity: 0.9 } : { x: 40, opacity: 0.5 });
        w.cancel!(order[1]);
      }
      expect(pose()).toEqual({ x: 0, opacity: 0.5 });
    }
  });

  it('puts back a draft and keeps a write to a sibling path made between the draft and its end', () => {
    const x = { path: 'pose.x', leaf: { kind: 'number', name: 'X', description: '', default: 0 } as PrefLeaf };
    for (const end of ['cancel', 'commit'] as const) {
      const { scene, selection, pose } = setup();
      const w = leafWrites(scene);
      w.draft(selection, x, () => 20);
      // Spreading the pose carries the draft's x along with the new opacity.
      scene.batch('Fade', () => scene.setPose(asNodeId('a'), { ...pose(), opacity: 0.1 }));
      if (end === 'cancel') w.cancel!(x);
      else {
        w.commit(selection, x, () => 30);
        expect(pose()).toEqual({ x: 30, opacity: 0.1 });
        scene.undo();
      }
      expect(pose()).toEqual({ x: 0, opacity: 0.1 });
    }
  });

  it('puts back a path a settle changed beside the leaf', () => {
    const { scene, selection, pose } = setup();
    const w = leafWrites(scene, () => (next) => ({ ...next, pose: { ...(next.pose as object), x: 7 } }));
    w.draft(selection, leaf, () => 0.9);
    expect(pose()).toEqual({ x: 7, opacity: 0.9 });
    w.cancel!(leaf);
    expect(pose()).toEqual({ x: 0, opacity: 0.5 });
  });

  it('keeps an edit on the nodes its first draft targeted when the selection changes mid-edit', () => {
    const { scene, pose } = setup();
    scene.add({ id: asNodeId('b'), kind: 'mark', layer: 'default', pose: { x: 0, opacity: 0.2 }, data: { kind: 'thing' } });
    const selection = { current: [asNodeId('a')] };
    const w = leafWrites(scene);
    const before = scene.historyEntries().length;
    w.draft(selection, leaf, () => 0.7);
    selection.current = [asNodeId('b')];
    w.draft(selection, leaf, () => 0.8);
    w.commit(selection, leaf, () => 0.9);
    expect([pose().opacity, scene.get(asNodeId('b'))!.pose.opacity]).toEqual([0.9, 0.2]);
    expect(scene.historyEntries()).toHaveLength(before + 1);
    // The edit ended, so the next one goes to the selection again.
    w.commit(selection, leaf, () => 0.1);
    expect(scene.get(asNodeId('b'))!.pose.opacity).toBe(0.1);
  });

  it('forgets a node deleted while its edit was in flight', () => {
    const { scene, selection } = setup();
    scene.add({ id: asNodeId('b'), kind: 'mark', layer: 'default', pose: { x: 0, opacity: 0.2 }, data: { kind: 'thing' } });
    const w = leafWrites(scene);
    w.draft(selection, leaf, () => 0.7);
    scene.batch('Delete', () => scene.remove(asNodeId('a')));
    const b = { current: [asNodeId('b')] };
    w.draft(b, leaf, () => 0.6);
    // With its one node gone, the edit was dropped, so this draft starts one of its own on b.
    expect(scene.get(asNodeId('b'))!.pose.opacity).toBe(0.6);
    w.cancel!(leaf);
    expect(scene.get(asNodeId('b'))!.pose.opacity).toBe(0.2);
  });

  it('passes over a locked node, and puts back a draft on a node locked since, keeping the lock', () => {
    for (const end of ['cancel', 'commit'] as const) {
      const { scene, selection, pose } = setup();
      const w = leafWrites(scene);
      w.draft(selection, leaf, () => 0.7);
      scene.setLocked(asNodeId('a'), true);
      if (end === 'cancel') w.cancel!(leaf);
      else w.commit(selection, leaf, () => 0.9);
      expect(pose().opacity).toBe(0.5);
      expect(scene.isLocked(asNodeId('a'))).toBe(true);
    }
  });

  it('puts back a draft through an editing session turned read-only partway through, and commits nothing', () => {
    for (const end of ['cancel', 'commit', 'cancelAll'] as const) {
      const { scene, selection, pose } = setup();
      const session = createEditingSession(scene);
      const w = leafWrites(session);
      w.draft(selection, leaf, () => 0.7);
      expect(pose().opacity).toBe(0.7);
      session.setReadOnly(true);
      if (end === 'cancel') w.cancel!(leaf);
      else if (end === 'cancelAll') w.cancelAll();
      else w.commit(selection, leaf, () => 0.9);
      expect(pose().opacity).toBe(0.5);
    }
  });

  it('undoes a committed edit to where it began, before its drafts', () => {
    const { scene, selection, pose } = setup();
    const w = leafWrites(scene);
    w.draft(selection, leaf, () => 0.7);
    w.commit(selection, leaf, () => 0.8);
    expect(pose()).toEqual({ x: 0, opacity: 0.8 });
    scene.undo();
    expect(pose()).toEqual({ x: 0, opacity: 0.5 });
  });
});

describe('warnUnwritable', () => {
  it('warns once per kind and path of a value leaf keyed outside pose, data and the declared fields', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const color = { path: 'style.color', leaf: pref.color('Color', '#000') };
    warnUnwritable(['rect', 'rect'], [color]);
    warnUnwritable(['rect'], [color]);
    warnUnwritable(['ellipse'], [color]);
    expect(warn.mock.calls.map(([m]) => m as string)).toEqual([
      expect.stringContaining('kind "rect" keys a field at "style.color"'),
      expect.stringContaining('kind "ellipse" keys a field at "style.color"'),
    ]);
    warn.mockRestore();
  });

  it('stays silent for writable paths and leaves that hold no value', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    warnUnwritable(['rect'], [
      leaf,
      { path: 'data.fill', leaf: pref.color('Fill', '#000') },
      { path: 'clip', leaf: opacity },
      { path: 'go', leaf: pref.action('front', { name: 'To front' }) },
    ]);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe('commitLeaf — a declared field', () => {
  it('writes no part of a scope into a node that declares none, and warns', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const scene = createScene<{ kind: string }, 'default', Record<string, number>>({
      composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'default' }],
    });
    const system = { base: 'in', units: { in: 1 } };
    scene.add({ id: asNodeId('bare'), kind: 'mark', layer: 'default', pose: { x: 0 }, data: { kind: 'thing' } });
    scene.add({ id: asNodeId('scoped'), kind: 'group', layer: 'default', pose: { x: 0 }, data: { kind: 'thing' }, units: { system } });
    const drawnAt = { path: 'units.drawnAt', leaf: { kind: 'number', name: 'Drawn at', description: '', default: 1 } as PrefLeaf };
    leafWrites(scene).commit({ current: [asNodeId('bare'), asNodeId('scoped')] }, drawnAt, () => 0.4);
    expect(scene.get(asNodeId('bare'))!.units ?? null).toBeNull();
    expect(scene.get(asNodeId('scoped'))!.units).toEqual({ system, drawnAt: 0.4 });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('units.drawnAt'));
    warn.mockRestore();
  });

  it("runs the node's settle after a declared field's edit and its reset, in the same undo step", () => {
    const scene = createScene<{ kind: string }, 'default', Record<string, number>>({
      composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'default' }],
    });
    scene.add({ id: asNodeId('f'), kind: 'group', layer: 'default', pose: { x: 0 }, data: { kind: 'thing' } });
    const settled = (next: { pose: unknown; data: unknown }) => ({ ...next, pose: { ...(next.pose as object), settled: 1 } });
    const w = leafWrites(scene, () => settled);
    const clip = { path: 'clip', leaf: { kind: 'string', name: 'Clip', description: '', default: '' } as PrefLeaf };
    const f = () => scene.get(asNodeId('f'))!;
    w.commit({ current: [asNodeId('f')] }, clip, () => 'outline');
    expect([f().clip, f().pose]).toEqual(['outline', { x: 0, settled: 1 }]);
    scene.undo();
    expect([f().clip, f().pose]).toEqual([undefined, { x: 0 }]);
    w.reset({ current: [asNodeId('f')] }, [clip], 'Clip');
    expect(f().pose).toEqual({ x: 0, settled: 1 });
  });

  it('settles a declared field\'s edit under the entry the node was edited under, not the one its new value routes to', () => {
    const scene = createScene<{ kind: string }, 'default', Record<string, number>>({
      composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'default' }],
    });
    scene.add({ id: asNodeId('f'), kind: 'group', layer: 'default', pose: { x: 0 }, data: { kind: 'thing' }, clip: 'outline' });
    const by = (tag: string) => (next: { pose: unknown; data: unknown }) => ({ ...next, pose: { ...(next.pose as object), [tag]: 1 } });
    // A host routes a clipped node to one entry and an unclipped one to another.
    const w = leafWrites(scene, (node) => (node.clip != null ? by('clipped') : by('unclipped')));
    const clip = { path: 'clip', leaf: { kind: 'string', name: 'Clip', description: '', default: '' } as PrefLeaf };
    w.commit({ current: [asNodeId('f')] }, clip, () => null);
    const f = scene.get(asNodeId('f'))!;
    expect([f.clip ?? null, f.pose]).toEqual([null, { x: 0, clipped: 1 }]);
  });
});

describe('leafWrites over an object whose field is bounded by another', () => {
  const side = (extra: Record<string, unknown> = {}): PrefLeaf => ({ kind: 'number', name: 'Side', description: '', default: 0, ...extra }) as PrefLeaf;
  const size = { path: 'data.size', leaf: { kind: 'object', name: 'Size', description: '', default: {}, children: {
    width: side(), height: side({ maxAt: (read: (p: string) => unknown) => read('data.size.width') }),
  } } as PrefLeaf };

  it('bounds each field by the values the same write stores beside it', () => {
    const scene = createScene<{ kind: string; size?: unknown }, 'default', Record<string, number>>({
      composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'default' }],
    });
    scene.add({ id: asNodeId('a'), kind: 'mark', layer: 'default', pose: {}, data: { kind: 'thing', size: { width: 20, height: 10 } } });
    const w = leafWrites(scene);
    w.commit({ current: [asNodeId('a')] }, size, () => ({ width: 40, height: 30 }));
    expect(scene.get(asNodeId('a'))!.data.size).toEqual({ width: 40, height: 30 });
    w.commit({ current: [asNodeId('a')] }, size, () => ({ width: 5, height: 8 }));
    expect(scene.get(asNodeId('a'))!.data.size).toEqual({ width: 5, height: 5 });
  });
});

describe('commitLeaf — a node with no data', () => {
  it('makes the containers a nested data path names', () => {
    const scene = createScene<{ style?: { opacity?: number } } | undefined, 'default', Record<string, number>>({
      composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'default' }],
    });
    scene.add({ id: asNodeId('a'), kind: 'mark', layer: 'default', pose: { x: 0 }, data: undefined });
    const style = { path: 'data.style.opacity', leaf: opacity };
    leafWrites(scene).commit({ current: [asNodeId('a')] }, style, () => 0.3);
    expect(scene.get(asNodeId('a'))!.data).toEqual({ style: { opacity: 0.3 } });
  });
});

describe('leafWrites reset of a field bounded by another', () => {
  it('resets both in one call and one undo step, whichever comes first', () => {
    const num = (name: string, value: number, extra: Record<string, unknown> = {}): PrefLeaf =>
      ({ kind: 'number', name, description: '', default: value, ...extra }) as PrefLeaf;
    const width = { path: 'pose.width', leaf: num('Width', 10, { minAt: (read: (p: string) => unknown) => read('data.minWidth') }) };
    const minWidth = { path: 'data.minWidth', leaf: num('Minimum Width', 5) };
    const scene = createScene<{ kind: string; minWidth?: number }, 'default', Record<string, number>>({
      composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'default' }],
    });
    scene.add({ id: asNodeId('a'), kind: 'mark', layer: 'default', pose: { width: 30 }, data: { kind: 'thing', minWidth: 20 } });
    const before = scene.historyEntries().length;
    leafWrites(scene).reset({ current: [asNodeId('a')] }, [width, minWidth], 'Size');
    const a = scene.get(asNodeId('a'))!;
    expect([a.pose.width, a.data.minWidth]).toEqual([10, 5]);
    expect(scene.historyEntries()).toHaveLength(before + 1);
  });
});
