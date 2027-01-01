import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { createScene } from '../scene';
import { createEditingSession } from './editingSession';
import { useEditingSession } from './useEditingSession';
import { GATED_HISTORY_METHODS, GATED_JOURNAL_METHODS, GATED_SCENE_METHODS, HISTORY_SESSION_WRITES, HISTORY_WRITES, JOURNAL_WRITES, SCENE_WRITES } from './readOnlyGate';
import { effectivePose } from '../posing/effectivePose';
import { createSetPoseOp } from '../../ops';
import { sceneMutators } from '../store/sceneMutators';
import type { RectPose } from '../types';

const box = (x: number): RectPose => ({ x, y: 0, width: 10, height: 10 });

function makeScene() {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const id = scene.add({ kind: 'mark', layer: 'main', pose: box(0), data: {} });
  return { scene, id };
}

/** Methods that change neither the document nor its history, so a read-only session answers them as any other. */
const SCENE_OPEN = [
  'get', 'incarnation', 'childrenOf', 'ancestorsOf', 'renderOrder', 'renderOrderNodes', 'nodesOnLayer', 'mintId',
  'removalClosure', 'isHidden', 'layoutOf', 'historyEntries', 'historyIndex', 'toJSON', 'serializeHistory',
  'getVersion', 'getContentVersion', 'subscribe', 'getSelection', 'setSelection', 'selectable', 'onReflow', 'onPoseWrite', 'changesSince', 'childrenVersion',
  // These run the caller's function, whose own writes are what is refused.
  'batch', 'untracked', 'unlocked',
  // Teaches the scene to read an op; applying one is `recordOp`.
  'registerOp',
  // Changes nothing: it hears how the open edit ends.
  'whenLanded',
];
const HISTORY_OPEN = [
  'undoDepth', 'redoDepth', 'entries', 'heldEntryIds', 'timestampAt', 'depthAt', 'branches', 'getVersion', 'subscribe', 'observe', 'observeJournal',
  'serialize', 'allForwardOps', 'nextEntryId',
  // As the scene's.
  'batch',
];

const JOURNAL_OPEN = ['entries', 'observe', 'observeJournal', 'getVersion', 'subscribe', 'isActive', 'commit', 'cancel', 'suspend'];

const methodsOf = (o: object): string[] =>
  Object.getOwnPropertyNames(o).filter((k) => typeof (o as Record<string, unknown>)[k] === 'function');

describe('what a read-only session refuses', () => {
  it('places every scene, history, journal, and history session method', () => {
    const { scene } = makeScene();
    expect(methodsOf(scene).filter((k) => !GATED_SCENE_METHODS.includes(k) && !SCENE_OPEN.includes(k))).toEqual([]);
    expect(methodsOf(scene.history).filter((k) => !GATED_HISTORY_METHODS.includes(k) && !HISTORY_OPEN.includes(k))).toEqual([]);
    const historySession = scene.history.beginSession();
    const placed: readonly string[] = [...HISTORY_SESSION_WRITES, 'end', 'isOpen', 'holdsEdits'];
    expect(methodsOf(historySession).filter((k) => !placed.includes(k))).toEqual([]);
    historySession.end();
    const journal = scene.history.beginJournal({ label: 'j' });
    expect(methodsOf(journal).filter((k) => !GATED_JOURNAL_METHODS.includes(k) && !JOURNAL_OPEN.includes(k))).toEqual([]);
  });

  it('throws from every edit by name, and leaves the document as it was', () => {
    const { scene } = makeScene();
    const before = JSON.stringify(scene.toJSON());
    const viewer = createEditingSession(scene, { readOnly: true });
    for (const key of SCENE_WRITES) expect(() => (viewer[key] as () => void)(), key).toThrow(/read-only/);
    for (const key of HISTORY_WRITES) {
      if (scene.history[key]) expect(() => (viewer.history[key] as () => void)(), key).toThrow(/read-only/);
    }
    expect(() => viewer.doc.set('k', 1)).toThrow(/read-only/);
    expect(() => viewer.batch('b', () => viewer.setPose(scene.roots[0]!, box(5)))).toThrow(/read-only/);
    expect(JSON.stringify(scene.toJSON())).toBe(before);
    expect(scene.history.undoDepth()).toBe(1);
  });

  it('has nothing to undo or redo, whichever way it is asked', () => {
    const { scene, id } = makeScene();
    scene.setPose(id, box(5));
    scene.undo();
    const viewer = createEditingSession(scene, { readOnly: true });
    expect([viewer.canUndo(), viewer.canRedo(), viewer.history.canUndo(), viewer.history.canRedo()]).toEqual([false, false, false, false]);
    expect([viewer.undo(), viewer.redo(), viewer.jumpToHistoryIndex(0)]).toEqual([false, false, false]);
    viewer.history.undo();
    viewer.history.redo();
    expect([scene.canUndo(), scene.canRedo()]).toEqual([true, true]);
  });

  it("leaves the shared history's branch limit in force", () => {
    const { scene } = makeScene();
    const defer = vi.spyOn(scene.history, 'deferBranchLimit');
    const viewer = createEditingSession(scene, { readOnly: true });
    viewer.history.deferBranchLimit!()();
    expect(defer).not.toHaveBeenCalled();
  });

  it('refuses a batch of ops as an edit is refused, and answers every node as locked', () => {
    const { scene, id } = makeScene();
    const viewer = createEditingSession(scene, { readOnly: true });
    const op = createSetPoseOp({ id, from: box(0), to: box(9) });
    expect(viewer.applyBatch([op], 'Move', sceneMutators(viewer))).toBe(false);
    expect(scene.get(id)!.pose).toEqual(box(0));
    expect([viewer.isLocked(id), scene.isLocked(id)]).toEqual([true, false]);
  });

  it('still selects, previews, scrolls, and hears another session edit', () => {
    const { scene, id } = makeScene();
    const viewer = createEditingSession(scene, { readOnly: true });
    const heard = vi.fn();
    viewer.subscribe(heard);
    viewer.setSelection([id]);
    viewer.overrides.set(id, { pose: box(3) });
    viewer.scroll.set(id, { x: 1, y: 2 });
    expect(viewer.getSelection()).toEqual([id]);
    expect(effectivePose(viewer, viewer.get(id)!)).toEqual(box(3));
    expect(heard).toHaveBeenCalledTimes(1);
    scene.setPose(id, box(7));
    expect(heard).toHaveBeenCalledTimes(2);
    expect(viewer.get(id)!.pose).toEqual(box(7));
  });

  it('keeps an edit pass it was handed off every session\'s edits', () => {
    const { scene, id } = makeScene();
    const viewer = createEditingSession(scene, { readOnly: true });
    const pass = vi.fn(() => null);
    const remove = viewer.addEditPass(pass);
    scene.setPose(id, box(1));
    expect(pass).not.toHaveBeenCalled();
    viewer.setReadOnly(false);
    scene.setPose(id, box(2));
    expect(pass).toHaveBeenCalledTimes(1);
    remove();
    scene.setPose(id, box(3));
    expect(pass).toHaveBeenCalledTimes(1);
  });
});

describe('turning a session read-only', () => {
  it('tells its subscribers once per turn and moves its version', () => {
    const { scene, id } = makeScene();
    const session = createEditingSession(scene);
    const heard = vi.fn();
    const off = session.subscribe(heard);
    const was = session.getVersion();
    session.setReadOnly(true);
    session.setReadOnly(true);
    expect(heard).toHaveBeenCalledTimes(1);
    expect(session.getVersion()).not.toBe(was);
    expect(() => session.setPose(id, box(4))).toThrow(/read-only/);
    session.setReadOnly(false);
    session.setPose(id, box(4));
    expect(scene.get(id)!.pose).toEqual(box(4));
    off();
    heard.mockClear();
    session.setReadOnly(true);
    expect(heard).not.toHaveBeenCalled();
  });

  it('refuses to discard shared edits through a retained history session while read-only', () => {
    const { scene, id } = makeScene();
    const owner = createEditingSession(scene);
    const editor = createEditingSession(scene);
    const handle = owner.history.beginSession();
    editor.setPose(id, box(5));
    owner.setReadOnly(true);

    expect(() => handle.discard()).toThrow(/read-only/);
    expect(scene.get(id)?.pose).toEqual(box(5));
    expect(handle.isOpen()).toBe(true);

    owner.setReadOnly(false);
    handle.discard();
    expect(scene.get(id)?.pose).toEqual(box(0));

    const next = owner.history.beginSession();
    owner.setReadOnly(true);
    next.end();
    expect(next.isOpen()).toBe(false);
  });

  it('lets a journal already open finish, and opens no other', () => {
    const { scene } = makeScene();
    const session = createEditingSession(scene);
    const journal = session.history.beginJournal({ label: 'j' });
    session.setReadOnly(true);
    expect(() => session.history.beginJournal({ label: 'k' })).toThrow(/read-only/);
    expect(session.history.activeJournal?.()).toBeNull();
    expect(() => journal.cancel()).not.toThrow();
  });

  it.each(['commit', 'cancel'] as const)('takes no more edits through a journal it handed out, nor one inside it, and lets both %s', (close) => {
    const { scene, id } = makeScene();
    const session = createEditingSession(scene);
    const outer = session.history.beginJournal({ label: 'outer' });
    session.setPose(id, box(5));
    const inner = outer.beginJournal({ label: 'inner' });
    session.setPose(id, box(6));
    expect(session.history.activeJournal?.()).toBe(inner);
    expect(session.history.openJournals()).toEqual([outer, inner]);
    session.setReadOnly(true);
    for (const journal of [outer, inner]) {
      for (const key of JOURNAL_WRITES) expect(() => (journal[key] as (...args: unknown[]) => void)([], 'x'), key).toThrow(/read-only/);
      expect([journal.canUndo(), journal.canRedo()]).toEqual([false, false]);
      journal.undo();
      journal.redo();
    }
    expect(scene.get(id)!.pose).toEqual(box(6));
    inner[close]();
    outer[close]();
    expect(scene.get(id)!.pose).toEqual(close === 'commit' ? box(6) : box(0));
  });

  it('edits through a journal again once it is writable, suspended or not', () => {
    const { scene, id } = makeScene();
    const session = createEditingSession(scene);
    const journal = session.history.beginJournal({ label: 'j' });
    session.setReadOnly(true);
    journal.suspend();
    session.setReadOnly(false);
    session.history.resumeJournal(journal);
    expect(session.history.activeJournal?.()).toBe(journal);
    journal.applyOps([createSetPoseOp({ id, from: box(0), to: box(9) })].map((op) => ({ ...op, apply: () => op.apply(sceneMutators(session)) })), 'Move');
    expect(scene.get(id)!.pose).toEqual(box(9));
    journal.undo();
    expect(scene.get(id)!.pose).toEqual(box(0));
  });

  it('passes to a session opened from it, unless that one says otherwise', () => {
    const { scene } = makeScene();
    const viewer = createEditingSession(scene, { readOnly: true });
    expect(createEditingSession(viewer).readOnly).toBe(true);
    expect(createEditingSession(viewer, { readOnly: false }).readOnly).toBe(false);
    expect(createEditingSession(scene).readOnly).toBe(false);
  });

  it('follows the hook\'s option on one session, keeping the selection', () => {
    const { scene, id } = makeScene();
    const { result, rerender } = renderHook(({ readOnly }) => useEditingSession(scene, { readOnly }), { initialProps: { readOnly: false } });
    const session = result.current;
    session.setSelection([id]);
    rerender({ readOnly: true });
    expect(result.current).toBe(session);
    expect(session.readOnly).toBe(true);
    expect(session.getSelection()).toEqual([id]);
  });
});
