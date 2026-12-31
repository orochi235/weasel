import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createScene } from '../scene';
import { RIGID_POSE_COMPOSITION, composeWorldPose } from './composePose';
import { requireDocumentPose, scenePoseAdapter } from '../store/scenePoseAdapter';
import { asNodeId } from '../types';
import { createOpRegistry, registerOpFactory } from 'core/ops/registry';
import { POSE, makeScene, type Data, type Layer } from '../testing/makeScene';

describe('history persistence (serializeHistory / restoreHistory)', () => {
  /** Serialize scene A's state+history, rebuild both into a fresh scene. */
  function roundTrip(a: ReturnType<typeof makeScene>) {
    const snap = a.serializeHistory();
    const b = makeScene();
    b.loadState(a.toJSON());
    b.restoreHistory(snap);
    return b;
  }

  it('native-op entries undo/redo after a round-trip', () => {
    const a = makeScene();
    const id = a.add({ id: asNodeId('n1'), kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'x' } });
    a.setPose(id, { x: 5, y: 5, width: 10, height: 10 });
    const b = roundTrip(a);
    expect(b.historyEntries()).toHaveLength(2);
    expect(b.undo()).toBe(true);
    expect(b.get(asNodeId('n1'))?.pose).toEqual(POSE);
    b.undo();
    expect(b.get(asNodeId('n1'))).toBeUndefined();
    b.redo(); b.redo();
    expect(b.get(asNodeId('n1'))?.pose).toEqual({ x: 5, y: 5, width: 10, height: 10 });
  });

  it('consumer registerOp kinds round-trip when re-registered before restore', () => {
    let ext = 'initial';
    const handler = {
      apply: (p: { from: string; to: string }) => { ext = p.to; },
      revert: (p: { from: string; to: string }) => { ext = p.from; },
    };
    const a = makeScene();
    a.registerOp('app:rename', handler);
    a.recordOp({ kind: 'app:rename', payload: { from: 'initial', to: 'renamed' } });
    const snap = a.serializeHistory();

    const b = makeScene();
    b.registerOp('app:rename', handler);
    b.loadState(a.toJSON());
    b.restoreHistory(snap);
    ext = 'renamed'; // state at snapshot head
    b.undo();
    expect(ext).toBe('initial');
    b.redo();
    expect(ext).toBe('renamed');
  });

  it('an unregistered op kind refuses a strict restore, and a best-effort one keeps its stack slot', () => {
    const a = makeScene();
    a.registerOp('app:oneoff', { apply: () => {}, revert: () => {} });
    a.recordOp({ kind: 'app:oneoff', payload: null });
    a.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'x' } });
    const snap = a.serializeHistory();
    const b = makeScene();       // 'app:oneoff' NOT re-registered
    b.loadState(a.toJSON());
    expect(() => b.restoreHistory(snap)).toThrow(/"app:oneoff" \(unknown\)/);
    expect(b.canUndo()).toBe(false);
    b.restoreHistory(snap, { recovery: 'best-effort' });
    expect(b.historyEntries()).toHaveLength(2); // slot preserved
    b.undo();                                    // undoes the add
    b.undo();                                    // placeholder — no throw, no effect
    expect(b.canUndo()).toBe(false);
  });

  it('restoreHistory replaces existing history and restored entries never coalesce', () => {
    // Coalescing enabled + fake timers so a merge is actually possible —
    // the assertion exercises the engine's timestamp-0 anti-coalesce rule
    // for restored entries, not a coalescing-disabled tautology.
    vi.useFakeTimers();
    try {
      const mkTimed = () => createScene<Data, Layer>({
        systemLayers: [
          { id: 'background' },
          { id: 'structures' },
          { id: 'plantings' },
        ],
        coalesceWindowMs: 500,
      });
      const a = mkTimed();
      a.add({ id: asNodeId('n1'), kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'x' } });
      a.setPose(asNodeId('n1'), { x: 2, y: 2, width: 10, height: 10 });
      const snap = a.serializeHistory();
      const b = mkTimed();
      b.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'pre' } });
      b.loadState(a.toJSON());   // clears history + state
      b.restoreHistory(snap);
      expect(b.historyEntries()).toHaveLength(2);
      // Immediately setPose n1 again — matching coalesce key, well inside
      // the 500ms window — must NOT merge into the restored setPose entry.
      b.setPose(asNodeId('n1'), { x: 5, y: 5, width: 10, height: 10 });
      expect(b.historyEntries()).toHaveLength(3);
    } finally {
      vi.useRealTimers();
    }
  });

  it('restoreHistory notifies subscribers exactly once', () => {
    const a = makeScene();
    a.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'x' } });
    const snap = a.serializeHistory();
    const b = makeScene();
    b.loadState(a.toJSON());
    let n = 0;
    b.subscribe(() => { n++; });
    b.restoreHistory(snap);
    expect(n).toBe(1);
  });

  it('clip containers re-attach clipFromPose on redo after a round-trip (clipKey)', () => {
    const fn = (_pose: typeof POSE) => ({ kind: 'rect' as const, x: 0, y: 0, width: 10, height: 10 });
    const mk = () => createScene<Data, 'structures', typeof POSE>({
      systemLayers: [{ id: 'structures' }],
      registry: { clipFromPose: { ellipse: fn } },
    });
    const a = mk();
    a.add({ id: asNodeId('bed'), kind: 'group', layer: 'structures', pose: POSE, data: { label: 'bed' }, clipFromPose: fn });
    a.undo(); // head state: container absent; the add entry sits on the redo stack
    const snap = a.serializeHistory();
    const b = mk();
    b.loadState(a.toJSON());
    b.restoreHistory(snap);
    b.redo(); // re-adds the container in a fresh session — cache is empty
    const node = b.get(asNodeId('bed'));
    expect(node?.kind).toBe('group');
    expect((node as { clipFromPose?: unknown }).clipFromPose).toBe(fn);
  });

  it('clipKey miss against an empty registry restores the container without a clip, no throw', () => {
    const fn = (_pose: typeof POSE) => ({ kind: 'rect' as const, x: 0, y: 0, width: 10, height: 10 });
    const a = createScene<Data, 'structures', typeof POSE>({
      systemLayers: [{ id: 'structures' }],
      registry: { clipFromPose: { ellipse: fn } },
    });
    a.add({ id: asNodeId('bed'), kind: 'group', layer: 'structures', pose: POSE, data: { label: 'bed' }, clipFromPose: fn });
    a.undo(); // head state: container absent; the add entry carries the clipKey
    const snap = a.serializeHistory();
    const b = createScene<Data, 'structures', typeof POSE>({
      systemLayers: [{ id: 'structures' }],
      registry: {},
    });
    b.loadState(a.toJSON());
    b.restoreHistory(snap);
    expect(() => b.redo()).not.toThrow();
    const node = b.get(asNodeId('bed'));
    expect(node?.kind).toBe('group');
    expect((node as { clipFromPose?: unknown }).clipFromPose).toBeUndefined();
  });
});

describe('history persistence through a scene\'s own op registry', () => {
  it('restores nothing from the kit\'s default registry for a scene whose registry does not see it', () => {
    const op = { name: 'audit29:hidden', args: {}, apply: () => {}, invert: () => op };
    const off = registerOpFactory('audit29:hidden', () => op);
    try {
      const a = makeScene();
      a.history.recordEntry([op], 'hidden');
      const snap = a.serializeHistory();
      const b = createScene<Data, Layer>({
        systemLayers: [{ id: 'structures' }, { id: 'plantings' }], opRegistry: createOpRegistry({ parent: null }),
      });
      expect(() => b.restoreHistory(snap)).toThrow(/"audit29:hidden" \(unknown\)/);
    } finally {
      off();
    }
  });
});

describe('ids minted after restoreHistory', () => {
  it('pass over an id the restored history removed, so undoing that removal brings the node back', () => {
    let n = 0;
    const make = () => createScene<Data, Layer>({
      systemLayers: [{ id: 'structures' }, { id: 'plantings' }],
      generateId: () => asNodeId(`n${n++}`),
    });
    const a = make();
    const gone = a.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'gone' } });
    a.remove(gone);
    const b = make();
    n = 0;
    b.loadState(a.toJSON());
    b.restoreHistory(a.serializeHistory());
    const fresh = b.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'fresh' } });
    expect(fresh).not.toBe(gone);
    b.undo();
    b.undo();
    expect(b.get(gone)?.data.label).toBe('gone');
  });

  it('free an id again once the entries naming it are pruned or dropped', () => {
    let n = 0;
    const make = () => createScene<Data, Layer>({
      systemLayers: [{ id: 'structures' }, { id: 'plantings' }],
      generateId: () => asNodeId(`n${n++}`),
    });
    const a = make();
    const gone = a.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'gone' } });
    a.undo();
    const b = make();
    b.restoreHistory(a.serializeHistory());
    b.history.dropRedo();
    n = 0;
    expect(b.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'fresh' } })).toBe(gone);

    const c = make();
    c.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'kept' } });
    const removed = c.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'gone' } });
    c.remove(removed);
    const d = make();
    d.loadState(c.toJSON());
    d.restoreHistory(c.serializeHistory());
    d.history.prune(Number.POSITIVE_INFINITY);
    n = 1;
    expect(d.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'fresh' } })).toBe(removed);
  });
});

describe('an id a restored history named', () => {
  let n = 0;
  const make = (historyLimit?: number) => createScene<Data, Layer>({
    systemLayers: [{ id: 'structures' }, { id: 'plantings' }],
    generateId: () => asNodeId(`n${n++}`),
    ...(historyLimit === undefined ? {} : { historyLimit }),
  });
  const mark = (label: string) => ({ kind: 'mark', layer: 'structures', pose: POSE, data: { label } }) as const;
  /** A scene whose undone add, or whose removal, of `n0` came back from a save. */
  function restored(how: 'undone' | 'removed', historyLimit?: number) {
    n = 0;
    const a = make();
    const gone = a.add(mark('gone'));
    vi.advanceTimersByTime(10);
    if (how === 'undone') a.undo();
    else a.remove(gone);
    const b = make(historyLimit);
    b.loadState(a.toJSON());
    b.restoreHistory(JSON.parse(JSON.stringify(a.serializeHistory())));
    return { b, gone };
  }

  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('is free once an edit discards the redo that would bring it back', () => {
    const { b, gone } = restored('undone');
    b.add({ ...mark('other'), id: asNodeId('other') });
    n = 0;
    expect(b.add(mark('fresh'))).toBe(gone);
  });

  it('is free once the history limit evicts the entries naming it', () => {
    const { b, gone } = restored('removed', 1);
    b.add({ ...mark('other'), id: asNodeId('other') });
    n = 0;
    expect(b.add(mark('fresh'))).toBe(gone);
  });

  it('stays held by a removal beneath an entry that cannot be saved', () => {
    const { b, gone } = restored('removed');
    b.history.recordEntry([{ apply: () => {}, invert: () => ({ apply: () => {}, invert: () => { throw new Error('unused'); } }) }], 'nameless');
    b.history.prune(b.history.timestampAt(1)!);
    expect(b.history.undoDepth()).toBe(2);
    n = 0;
    expect(b.add(mark('fresh'))).not.toBe(gone);
    b.undo();
    b.undo();
    b.undo();
    expect(b.get(gone)?.data.label).toBe('gone');
  });

  it('is unchanged, and no subscriber told, by a restore that refused its snapshot', () => {
    const { b } = restored('undone');
    const heard = vi.fn();
    b.subscribe(heard);
    const report = b.restoreHistory({ ...b.serializeHistory(), version: 9 as never }, { recovery: 'best-effort' });
    expect(report.restored).toBe(false);
    expect(heard).not.toHaveBeenCalled();
  });
});

describe('a removed node restored from a persisted history', () => {
  it('comes back without a layout the registry did not hold, rather than with one whose methods are gone', () => {
    const layout = { snap: { pickTarget: () => null }, childPoses: () => new Map(), getDropTargets: () => [], reflowPoses: () => new Map(), commitDrop: () => [] };
    const a = makeScene();
    const g = a.add({ kind: 'group', layer: 'structures', pose: POSE, data: { label: 'g' }, layout });
    a.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'c' }, parent: g });
    a.remove(g);
    const snap = JSON.parse(JSON.stringify(a.serializeHistory()));
    const b = makeScene();
    b.loadState(a.toJSON());
    b.restoreHistory(snap);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(() => b.undo()).not.toThrow();
    warn.mockRestore();
    expect(b.get(g)).toBeDefined();
    expect(b.layoutOf(g)).toBeNull();
  });
});

it.each(['subscribe', 'observe'] as const)('reserves restored IDs before history %s listeners edit', (listen) => {
  let n = 0;
  const make = () => createScene<Data, Layer>({
    systemLayers: [{ id: 'structures' }, { id: 'plantings' }],
    generateId: () => asNodeId(`n${n++}`),
  });
  const source = make();
  const gone = source.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'gone' } });
  source.remove(gone);
  const target = make();
  n = 0;
  const off = target.history[listen]!(() => {
    off();
    target.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'fresh' } });
  });
  target.restoreHistory(source.serializeHistory());
  expect(target.get(gone)).toBeUndefined();
  target.undo();
  target.undo();
  expect(target.get(gone)?.data.label).toBe('gone');
});

it.each(['add', 'remove'] as const)('keeps children in their frame when restoring an unregistered envelope %s', (edit) => {
  const make = () => createScene<Data, Layer>({
    systemLayers: [{ id: 'structures' }, { id: 'plantings' }],
    composition: RIGID_POSE_COMPOSITION,
  });
  const source = make();
  const group = source.add({
    kind: 'group', layer: 'structures', pose: { ...POSE, x: 100 }, data: { label: 'group' },
    dependsOn: 'children', derivePose: () => null,
  });
  const child = source.add({ kind: 'mark', layer: 'structures', parent: group, pose: { ...POSE, x: 20 }, data: { label: 'child' } });
  if (edit === 'add') {
    source.undo();
    source.undo();
  } else source.remove(group);
  const target = make();
  target.restoreHistory(JSON.parse(JSON.stringify(source.serializeHistory())));
  if (edit === 'add') {
    target.redo();
    target.redo();
  } else target.undo();
  expect(target.get(group)?.derivePose).toBeDefined();
  const { getParent, definesFrame } = scenePoseAdapter(target);
  const poses = { getParent, definesFrame, getPose: (id: string) => requireDocumentPose(target, id) };
  expect(composeWorldPose(poses, child, target.composition.compose).x).toBe(20);
});
