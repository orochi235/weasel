import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import {
  IDENTITY_POSE_COMPOSITION, SCENE_HISTORY_FORM, asNodeId, createCommitSelectionOps, createScene, defaultCommitAdapter,
  encodeSceneDocument, parseSnapshot, sceneFingerprint, type AddNodeSpec, type SavedScene,
} from '@weasel-js/core';
import { HistoryRestoreError } from '@weasel-js/history';
import { nodeSpecsFromSnapshot } from './snapshot';
import { savedAtOf, useSessionPersistence, type SessionPersistenceOptions } from './useSessionPersistence';

afterEach(() => {
  vi.useRealTimers();
  localStorage.clear();
});

describe('useSessionPersistence', () => {
  it('saves the scene with no onSaved to report to', async () => {
    vi.useFakeTimers();
    const scene = createScene<unknown, 'main', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });
    renderHook(() => useSessionPersistence(scene, { sceneKey: 'test:scene', historyKey: 'test:history' }));
    await vi.advanceTimersByTimeAsync(300);
    expect(JSON.parse(localStorage.getItem('test:scene')!)).toMatchObject({ version: 3, nodes: [] });
    expect(localStorage.getItem('test:history')).not.toBeNull();
  });

  it('stamps the saved scene with when it was saved', async () => {
    vi.useFakeTimers({ now: 1_700_000_000_000 });
    const scene = createScene<unknown, 'main', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });
    renderHook(() => useSessionPersistence(scene, { sceneKey: 'test:scene', historyKey: 'test:history' }));
    await vi.advanceTimersByTimeAsync(300);
    expect(savedAtOf(JSON.parse(localStorage.getItem('test:scene')!))).toBe(1_700_000_000_300);
    expect(savedAtOf({ version: 3, nodes: [] })).toBeUndefined();
  });

  it('saves after a render in which the scene or its undo stack changed, and after no other', async () => {
    vi.useFakeTimers();
    const scene = createScene<unknown, 'main', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });
    const onSaved = vi.fn();
    const { rerender } = renderHook(() => useSessionPersistence(scene, { sceneKey: 'test:scene', historyKey: 'test:history', onSaved }));
    const savesAfter = async (change: () => void) => {
      onSaved.mockClear();
      change();
      rerender();
      await vi.advanceTimersByTimeAsync(300);
      return onSaved.mock.calls.length;
    };
    expect(await savesAfter(() => {})).toBe(1);
    expect(await savesAfter(() => {})).toBe(0);
    expect(await savesAfter(() => { scene.add({ kind: 'mark', layer: 'main', parent: null, pose: {}, data: {} }); })).toBe(1);
    expect(await savesAfter(() => {})).toBe(0);
    expect(await savesAfter(() => { scene.history.clear(); })).toBe(1);
    expect(JSON.parse(localStorage.getItem('test:scene')!).nodes).toHaveLength(1);
  });

  it('saves a pending change when it unmounts before the delay', () => {
    vi.useFakeTimers();
    const scene = createScene<unknown, 'main', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });
    const { unmount } = renderHook(() => useSessionPersistence(scene, { sceneKey: 'test:scene', historyKey: 'test:history' }));
    vi.advanceTimersByTime(100);
    expect(localStorage.getItem('test:scene')).toBeNull();
    unmount();
    expect(JSON.parse(localStorage.getItem('test:scene')!)).toMatchObject({ version: 3, nodes: [] });
  });

  it('reports a loadHistory that throws as a failed restore, or logs it with no onHistoryRestore', () => {
    const scene = createScene<unknown, 'main', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });
    const boom = new Error('bad history');
    const loadHistory = (): unknown => { throw boom; };
    const outcomes: unknown[] = [];
    const reported = renderHook(() => useSessionPersistence(scene, {
      sceneKey: 'test:scene', historyKey: 'test:history', loadHistory, onHistoryRestore: (o) => outcomes.push(o),
    }));
    expect(outcomes).toEqual([{ status: 'failed', error: boom }]);
    reported.unmount();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    renderHook(() => useSessionPersistence(scene, { sceneKey: 'test:scene', historyKey: 'test:history', loadHistory }));
    expect(error).toHaveBeenCalledWith(expect.stringContaining('loadHistory threw'), boom);
    error.mockRestore();
  });

  it('drops a saved undo stack recorded while the pages were a core:pages value', () => {
    localStorage.setItem('test:scene', JSON.stringify({ version: 3, systemLayers: [{ id: 'main' }], nodes: [], doc: { 'core:pages': { pages: [] } } }));
    localStorage.setItem('test:history', '{"not":"read"}');
    const scene = createScene<unknown, 'main', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });
    const restore = vi.spyOn(scene, 'restoreHistory');
    renderHook(() => useSessionPersistence(scene, { sceneKey: 'test:scene', historyKey: 'test:history' }));
    expect(restore).not.toHaveBeenCalled();
    expect(localStorage.getItem('test:history')).toBeNull();
  });

  it('drops a saved undo stack when the scene beside it is missing, unparseable, or not a saved scene', () => {
    for (const saved of [null, '{"version":3,"nodes":[', '{"not":"a scene"}']) {
      localStorage.clear();
      if (saved !== null) localStorage.setItem('test:scene', saved);
      localStorage.setItem('test:history', '{"version":1}');
      const scene = createScene<unknown, 'main', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });
      const restore = vi.spyOn(scene, 'restoreHistory');
      const { unmount } = renderHook(() => useSessionPersistence(scene, { sceneKey: 'test:scene', historyKey: 'test:history' }));
      expect(restore).not.toHaveBeenCalled();
      expect(localStorage.getItem('test:history')).toBeNull();
      unmount();
    }
  });

  it('restores a saved undo stack onto the scene it was saved beside, and drops it from any other', async () => {
    vi.useFakeTimers();
    const box = { x: 0, y: 0, width: 1, height: 1 };
    const make = (specs = [] as AddNodeSpec<unknown, 'main', unknown>[]) =>
      createScene<unknown, 'main', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }], initial: specs });
    const scene = make();
    const first = renderHook(() => useSessionPersistence(scene, { sceneKey: 'test:scene', historyKey: 'test:history' }));
    act(() => { scene.add({ kind: 'mark', layer: 'main', pose: box, data: {} }); });
    first.rerender();
    await vi.advanceTimersByTimeAsync(300);
    first.unmount();
    const saved = parseSnapshot(localStorage.getItem('test:scene')!) as SavedScene<unknown, 'main', unknown>;
    const history = localStorage.getItem('test:history');

    const reloaded = make(nodeSpecsFromSnapshot(saved));
    renderHook(() => useSessionPersistence(reloaded, { sceneKey: 'test:scene', historyKey: 'test:history' })).unmount();
    expect(reloaded.canUndo()).toBe(true);

    localStorage.setItem('test:history', history!);
    const other = make();
    renderHook(() => useSessionPersistence(other, { sceneKey: 'test:scene', historyKey: 'test:history' }));
    expect(other.canUndo()).toBe(false);
    expect(localStorage.getItem('test:history')).toBeNull();
  });

  describe('a saved undo stack naming an op this build cannot replay', () => {
    const entry = { id: 1, label: 'gone', forwardOps: [{ name: 'app:gone', args: {} }], baseOps: [{ name: 'app:gone', args: {} }] };
    const stack = { version: 1, form: SCENE_HISTORY_FORM, undoStack: [entry], redoStack: [], nextEntryId: 2, droppedEntries: 0 };
    const mount = (opts: Partial<SessionPersistenceOptions>) => {
      localStorage.setItem('test:scene', JSON.stringify({ version: 3, systemLayers: [{ id: 'main' }], nodes: [] }));
      const scene = createScene<unknown, 'main', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });
      localStorage.setItem('test:history', JSON.stringify({ scene: sceneFingerprint(scene.toJSON()), history: stack }));
      const outcomes: unknown[] = [];
      renderHook(() => useSessionPersistence(scene, {
        sceneKey: 'test:scene', historyKey: 'test:history', onHistoryRestore: (o) => outcomes.push(o), ...opts,
      }));
      return { scene, outcomes };
    };

    it('is dropped under strict recovery, and the error reported', () => {
      const { scene, outcomes } = mount({});
      expect(scene.canUndo()).toBe(false);
      expect(localStorage.getItem('test:history')).toBeNull();
      expect(outcomes).toEqual([{ status: 'failed', error: expect.any(HistoryRestoreError) }]);
    });

    it('keeps its entries under best-effort recovery, and reports what it could not rebuild', () => {
      const { scene, outcomes } = mount({ historyRecovery: 'best-effort' });
      expect(scene.canUndo()).toBe(true);
      expect(outcomes).toEqual([{ status: 'restored', report: { restored: true, unresolved: [expect.objectContaining({ name: 'app:gone', reason: 'unknown' })] } }]);
    });
  });

  it('drops a saved undo stack beside a scene its load kept aside as unreadable', () => {
    const saved = JSON.stringify({ version: 3, systemLayers: [{ id: 'main' }], nodes: [] });
    localStorage.setItem('test:scene', saved);
    localStorage.setItem('test:scene:unreadable', saved);
    localStorage.setItem('test:history', '{"version":1}');
    const scene = createScene<unknown, 'main', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });
    const restore = vi.spyOn(scene, 'restoreHistory');
    renderHook(() => useSessionPersistence(scene, { sceneKey: 'test:scene', historyKey: 'test:history' }));
    expect(restore).not.toHaveBeenCalled();
    expect(localStorage.getItem('test:history')).toBeNull();
  });
});

const makeSession = () => createScene<unknown, 'main', unknown>({
  composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }],
});
const keys = { sceneKey: 'scene', historyKey: 'history' };

it('reports a history restore once under StrictMode', () => {
  vi.useFakeTimers();
  const onHistoryRestore = vi.fn();
  renderHook(() => useSessionPersistence(makeSession(), {
    ...keys, loadHistory: () => ({}), onHistoryRestore,
  }), { reactStrictMode: true });
  expect(onHistoryRestore).toHaveBeenCalledTimes(1);
});

it('leaves the default history in storage when a custom candidate is rejected', () => {
  const scene = makeSession();
  localStorage.setItem(keys.historyKey, '{"saved":true}');
  renderHook(() => useSessionPersistence(scene, { ...keys, loadHistory: () => ({}) }));
  expect(localStorage.getItem(keys.historyKey)).toBe('{"saved":true}');
});

it('rejects a scene and history stored at the same key', () => {
  const scene = makeSession();
  expect(() => renderHook(() => useSessionPersistence(scene, { ...keys, historyKey: keys.sceneKey })))
    .toThrow(/sceneKey.*historyKey/);
});

it('saves an edit immediately followed by unmount without a host render', async () => {
  vi.useFakeTimers();
  const scene = makeSession();
  const { unmount } = renderHook(() => useSessionPersistence(scene, keys));
  await vi.advanceTimersByTimeAsync(300);
  scene.add({ kind: 'mark', layer: 'main', pose: {}, data: {} });
  unmount();
  await vi.advanceTimersByTimeAsync(0);
  expect(JSON.parse(localStorage.getItem(keys.sceneKey)!).nodes).toHaveLength(1);
});

it('retries an unsaved scene when the page goes away', async () => {
  vi.useFakeTimers();
  const scene = makeSession();
  const onSaved = vi.fn();
  const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => { throw new Error('storage full'); });
  const { unmount } = renderHook(() => useSessionPersistence(scene, { ...keys, onSaved }));
  try {
    await vi.advanceTimersByTimeAsync(300);
    expect(onSaved).toHaveBeenLastCalledWith(false);
    window.dispatchEvent(new Event('pagehide'));
    await vi.advanceTimersByTimeAsync(0);
    expect(onSaved).toHaveBeenLastCalledWith(true);
  } finally {
    setItem.mockRestore();
    unmount();
  }
});

it('drops the pending capture when a reused scene moves to different keys', async () => {
  vi.useFakeTimers();
  const scene = makeSession();
  const { rerender } = renderHook((opts) => useSessionPersistence(scene, opts), { initialProps: keys });
  await vi.advanceTimersByTimeAsync(300);
  const saved = localStorage.getItem(keys.sceneKey);
  act(() => {
    scene.add({ kind: 'mark', layer: 'main', pose: {}, data: {} });
    scene.loadState(makeSession().toJSON());
    scene.add({ kind: 'mark', layer: 'main', pose: {}, data: { replacement: true } });
  });
  const next = { sceneKey: 'next:scene', historyKey: 'next:history' };
  rerender(next);
  await vi.advanceTimersByTimeAsync(300);
  expect(localStorage.getItem(keys.sceneKey)).toBe(saved);
  expect(JSON.parse(localStorage.getItem(next.sceneKey)!).nodes).toEqual([expect.objectContaining({ data: { replacement: true } })]);
});

it('restores the paired stack of a replacement scene before autosaving it', async () => {
  vi.useFakeTimers();
  const original = makeSession();
  const savedKeys = { sceneKey: 'saved:scene', historyKey: 'saved:history' };
  const source = renderHook(() => useSessionPersistence(original, savedKeys));
  act(() => { original.add({ kind: 'mark', layer: 'main', pose: {}, data: {} }); });
  await vi.advanceTimersByTimeAsync(300);
  source.unmount();

  const saved = parseSnapshot(localStorage.getItem(savedKeys.sceneKey)!) as SavedScene<unknown, 'main', unknown>;
  const replacement = makeSession();
  replacement.loadState(saved);
  const mounted = renderHook(({ scene, opts }) => useSessionPersistence(scene, opts), {
    initialProps: { scene: makeSession(), opts: keys },
  });
  mounted.rerender({ scene: replacement, opts: savedKeys });
  expect(replacement.canUndo()).toBe(true);
  await vi.advanceTimersByTimeAsync(300);
  expect(JSON.parse(localStorage.getItem(savedKeys.historyKey)!).history.undoStack).toHaveLength(1);
});

it('replays restored selection changes after persistence unmounts', () => {
  const id = asNodeId('a');
  const make = () => createScene({
    systemLayers: [{ id: 'main' }],
    initial: [{ id, kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 1, height: 1 }, data: {} }],
  });
  const scene = make();
  scene.applyBatch(createCommitSelectionOps({ from: [], selectNode: true }, id), 'Select', defaultCommitAdapter(scene));
  const { history } = encodeSceneDocument(scene);

  const restored = make();
  restored.setSelection([id]);
  renderHook(() => useSessionPersistence(restored, {
    sceneKey: 'test:scene', historyKey: 'test:history', loadHistory: () => history,
  })).unmount();
  expect(restored.canUndo()).toBe(true);
  restored.undo();
  expect(restored.getSelection()).toEqual([]);
  restored.redo();
  expect(restored.getSelection()).toEqual([id]);
});
