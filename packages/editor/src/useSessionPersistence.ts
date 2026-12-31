import {
  defaultCommitAdapter, encodeSceneDocument, restorePairedHistory, type HistoryRestore, type Scene,
} from '@weasel-js/core';
import type { HistoryRecovery } from '@weasel-js/history';
import { useLatest } from '@weasel-js/react';
import type { RecordCache } from '@weasel-js/storage';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { readSlot, sessionSlots } from './sessionStore';
import { type AutosaveHandle, useAutosaveSource } from './useAutosave';
import { isFiniteNumber } from '@weasel-js/registry';

/** Where `useSessionPersistence` keeps a scene and its undo stack, and what it reports after a save. */
export interface SessionPersistenceOptions {
  /** The key the scene is saved under. Take a hold before replacing a scene's contents in place and changing keys
   *  to save any pending edit to the old keys. A switch that reuses the scene drops uncaptured saves to its old keys. */
  sceneKey: string;
  /** The key the undo stack is saved under. */
  historyKey: string;
  /** Where the scene and its undo stack are kept, the keys their records' names: a cache opened before the scene is
   *  made, so its reads are ready. Defaults to `localStorage`, under the keys themselves. */
  records?: RecordCache;
  /** Read the saved undo stack, a `PairedHistory`, as the hook saves it; defaults to the `historyKey` entry. Return null for none.
   *  A throw starts the stack empty and is reported through `onHistoryRestore`, or `console.error` without one. */
  loadHistory?: () => unknown;
  /** How long after a change the save runs, as `useAutosave` takes it. Defaults to 300 ms. */
  debounceMs?: number;
  /** Called after every save attempt with whether the scene was written, and the error when encoding it or the save
   *  itself threw. Without it, either error is logged with `console.error`. */
  onSaved?: (ok: boolean, error?: unknown) => void;
  /** How the saved undo stack is restored (`Scene.restoreHistory`'s `recovery`). Defaults to `'strict'`, under which
   *  a stack naming an op this build cannot replay is dropped whole. */
  historyRecovery?: HistoryRecovery;
  /** Called once a saved undo stack has been read: with how `restorePairedHistory` went (any status but
   *  `'restored'` drops the stack), or with `'failed'` and the error that dropped it. */
  onHistoryRestore?: (outcome: HistoryRestore | { status: 'failed'; error: unknown }) => void;
}

/** When the scene entry `value` was saved, in milliseconds since the epoch, as `useSessionPersistence` stamps each
 *  one under `savedAt`; `undefined` for an entry saved without a stamp, as every one was before 2026-11-14. Two copies
 *  of a session kept in different storage are told apart by it. */
export function savedAtOf(value: unknown): number | undefined {
  if (value === null || typeof value !== 'object') return undefined;
  const at = (value as { savedAt?: unknown }).savedAt;
  return isFiniteNumber(at) ? at : undefined;
}

/**
 * Keeps a scene and its undo stack in storage, `localStorage` unless `opts.records` says otherwise: restores the stack once for each scene and history slot,
 * then saves them through `useAutosave` whenever either changes, both through core's `encodeSceneDocument`, the scene stamped with when it
 * was saved ({@link savedAtOf}) and the stack paired with it. A stack is restored only onto the state it was saved beside
 * (`restorePairedHistory`); one saved beside a scene that loaded otherwise, rebuilt, migrated, unreadable or replaced, is dropped.
 * The scene is read by the app, from the `sceneKey` entry through `decodeSnapshot`, before the scene is made.
 * `scene` may be an `EditingSession`: restored entries' recorded selection changes replay into the one passed.
 * The handle it returns holds saves off (`AutosaveHandle.hold`), for a while the scene shows something not to be kept.
 */
export function useSessionPersistence<D, L extends string, P>(
  scene: Scene<D, L, P>,
  opts: SessionPersistenceOptions,
): AutosaveHandle {
  if (opts.sceneKey === opts.historyKey) {
    throw new Error('weasel useSessionPersistence: sceneKey and historyKey must differ.');
  }
  const optsRef = useLatest(opts);

  // Restored operations resolve this adapter at replay time, even after persistence unmounts.
  useEffect(() => {
    const a = defaultCommitAdapter(scene);
    scene.setHistoryAdapter(() => a);
  }, [scene]);

  const { sceneKey, historyKey, records, debounceMs } = opts;
  const target = useMemo(() => ({ scene, historyKey, records }), [scene, historyKey, records]);
  const restored = useRef(new WeakSet<typeof target>());
  useEffect(() => {
    if (restored.current.has(target)) return;
    restored.current.add(target);
    if (scene.canUndo() || scene.canRedo()) return;
    const { historyKey, loadHistory, records, historyRecovery, onHistoryRestore } = optsRef.current;
    const slots = loadHistory ? null : sessionSlots(records);
    const history = slots?.slot(historyKey);
    let snap: unknown = null;
    let loadFailed: { status: 'failed'; error: unknown } | null = null;
    try { snap = history ? readSlot(history, (value) => value, () => null) : loadHistory?.(); }
    catch (error) { loadFailed = { status: 'failed', error }; }
    if (loadFailed) {
      if (onHistoryRestore) onHistoryRestore(loadFailed);
      else console.error('weasel useSessionPersistence: loadHistory threw, so the undo stack starts empty.', loadFailed.error);
    } else if (snap !== null) {
      let outcome: HistoryRestore | { status: 'failed'; error: unknown };
      // A stack this build cannot restore must not wedge every boot: it is dropped, and the stack starts empty.
      try { outcome = restorePairedHistory(scene, snap, { recovery: historyRecovery ?? 'strict' }); }
      catch (error) { outcome = { status: 'failed', error }; }
      if (history && outcome.status !== 'restored') history.records.delete(history.name);
      onHistoryRestore?.(outcome);
    }
    void slots?.close();
  }, [scene, target, optsRef]);

  const subscribe = useCallback((schedule: () => void) => {
    let content = scene.getContentVersion();
    let stack = scene.history.getVersion();
    const changed = () => {
      const nextContent = scene.getContentVersion();
      const nextStack = scene.history.getVersion();
      if (content === nextContent && stack === nextStack) return;
      content = nextContent;
      stack = nextStack;
      schedule();
    };
    const offScene = scene.subscribe(changed);
    const offHistory = scene.history.subscribe(changed);
    return () => {
      offScene();
      offHistory();
    };
  }, [scene]);

  // Scene and history go under separate keys so a shape migration of one never disturbs the other.
  return useAutosaveSource(() => {
    if (!restored.current.has(target)) return null;
    const saved = encodeSceneDocument(scene);
    return {
      primary: [sceneKey, { ...(saved.scene as object), savedAt: Date.now() }],
      dependents: [[historyKey, saved.history]],
    };
  }, {
    revision: debounceMs,
    retryFailedOnLeave: true,
    paired: true,
    mutableTarget: scene,
    target: [scene, sceneKey, historyKey, records],
    ...(opts.onSaved ? { onSaved: opts.onSaved } : {}),
    ...(opts.records ? { records: opts.records } : {}),
    ...(opts.debounceMs !== undefined ? { debounceMs: opts.debounceMs } : {}),
  }, subscribe);
}
