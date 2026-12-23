/**
 * `createEditingSession` — a second place to edit a scene from: its own
 * selection, pose previews and scroll offsets over the same document and the
 * same history. See `docs/editing-sessions.md`.
 */
import { setOwn } from '@weasel-js/registry';
import type { Journal } from '@weasel-js/history';
import { isDocument } from './documentOf';
import { readOnlyGate } from './readOnlyGate';
import { sessionHostOf, type SessionHost, type SessionState } from './sessionHost';
import type { NodeId, Scene, SceneHistory } from './types';

/**
 * An editing session over a scene. It is a `Scene` in every respect, so
 * anything that takes a scene takes a session: a `<SceneCanvas>`, a kernel3d
 * world, an action's `scene` dep. Every document member — nodes, edits,
 * history — is the scene's. The session members are its own:
 *
 * - `getSelection` / `setSelection` / `selectable`, and `subscribe` /
 *   `getVersion` hearing its selection rather than the scene's;
 * - `overrides`, the previews a gesture or a text edit shows;
 * - `scroll`, how far each container's content is scrolled.
 *
 * An edit made through a session records that session's selection on its
 * history entry, and an undo or redo made through one restores the selection
 * into it. A removed, hidden or locked node leaves every session's selection.
 */
export interface EditingSession<TData, TLayer extends string, TPose> extends Scene<TData, TLayer, TPose> {
  /** The scene this session edits. */
  readonly document: Scene<TData, TLayer, TPose>;
  /**
   * Whether this session refuses to change the document. While it does, an edit by name (`setPose`, `add`,
   * `history.apply`) throws as it does on a locked node, `applyBatch` answers `false`, there is nothing to undo or
   * redo, every node answers `isLocked`, and an edit pass added through it does not run. Selection, previews and
   * scroll are the session's own and still change, as does the document under it when another session edits it.
   *
   * It keeps a viewer from editing; it is not a security boundary, since `document` is still the scene.
   */
  readonly readOnly: boolean;
  /** Turn {@link EditingSession.readOnly} on or off, telling this session's subscribers. Turned on partway through a
   *  gesture, it refuses the gesture's commit. */
  setReadOnly(readOnly: boolean): void;
}

/** How {@link createEditingSession} opens a session. */
export interface EditingSessionOptions {
  /** Open it {@link EditingSession.readOnly}. Absent, a session opened from a read-only session is read-only too. */
  readOnly?: boolean;
}

/** Whether `scene` is an {@link EditingSession} rather than the scene it edits. */
export function isEditingSession<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
): scene is EditingSession<TData, TLayer, TPose> {
  return (scene as Partial<EditingSession<TData, TLayer, TPose>>).document !== undefined && sessions.has(scene);
}

const sessions = new WeakSet<object>();

/**
 * The scene `scene` reads: an editing session's scene, the source of a
 * `documentOf` reading, else `scene` itself. A table kept per document — its
 * painters, its pick ids — is keyed on this, so every reading of one scene
 * finds the same entry.
 */
export function documentScene(scene: object): object {
  let s = scene;
  for (;;) {
    if ('overrides' in s && isDocument(s as { readonly overrides: unknown })) s = Object.getPrototypeOf(s) as object;
    else if (sessions.has(s)) s = (s as EditingSession<unknown, string, unknown>).document;
    else return s;
  }
}

/** `target` with each of its methods run while `run` wraps it: the rest read through to `target`. */
function wrapped<T extends object>(target: T, run: <R>(fn: () => R) => R, own: PropertyDescriptorMap = {}): T {
  const methods: PropertyDescriptorMap = {};
  for (const key of Object.getOwnPropertyNames(target)) {
    if (Object.hasOwn(own, key)) continue;
    const held = Object.getOwnPropertyDescriptor(target, key);
    const fn = held?.value as unknown;
    if (typeof fn !== 'function') continue;
    setOwn(methods, key, { value: (...args: unknown[]) => run(() => (fn as (...a: unknown[]) => unknown)(...args)) });
  }
  return Object.create(target, { ...methods, ...own }) as T;
}

/** `history` acting as the session `run` acts for, and so is every journal it hands out, nested ones included.
 *  A journal handed back to `resumeJournal` is the scene's own again, which is what the scene resumes. */
function actingHistory(history: SceneHistory, run: <R>(fn: () => R) => R): SceneHistory {
  const sceneOf = new WeakMap<Journal, Journal>();
  const actingOf = new WeakMap<Journal, Journal>();
  const acting = (journal: Journal): Journal => {
    let held = actingOf.get(journal);
    if (held === undefined) {
      held = wrapped(journal, run, {
        beginJournal: { value: (opts: Parameters<Journal['beginJournal']>[0]) => acting(run(() => journal.beginJournal(opts))) },
      });
      actingOf.set(journal, held);
      sceneOf.set(held, journal);
    }
    return held;
  };
  return wrapped(history, run, {
    beginJournal: { value: (opts: Parameters<SceneHistory['beginJournal']>[0]) => acting(run(() => history.beginJournal(opts))) },
    activeJournal: {
      value: () => {
        const active = run(() => history.activeJournal?.() ?? null);
        return active && acting(active);
      },
    },
    openJournals: { value: () => run(() => history.openJournals()).map(acting) },
    resumeJournal: { value: (journal: Journal) => run(() => history.resumeJournal(sceneOf.get(journal) ?? journal)) },
  });
}

/** The session members a session holds of its own, over the scene's changes. */
function sessionMembers(scene: Scene<unknown, string, unknown>, state: SessionState): PropertyDescriptorMap {
  const { selection } = state;
  return {
    overrides: { value: state.overrides },
    scroll: { value: state.scroll },
    getSelection: { value: selection.get },
    setSelection: { value: (ids: readonly NodeId[]) => selection.set([...ids]) },
    selectable: { value: selection.legal },
    subscribe: {
      value(listener: () => void) {
        // The scene's notice also covers its own session's selection, which is not this session's.
        let seen = scene.getContentVersion();
        const offScene = scene.subscribe(() => {
          const now = scene.getContentVersion();
          if (now === seen) return;
          seen = now;
          listener();
        });
        const offSelection = selection.subscribe(listener);
        return () => { offScene(); offSelection(); };
      },
    },
    getVersion: { value: () => scene.getContentVersion() + selection.changes() },
  };
}

/** `session` with the read-only switch over it, and its own subscribers hearing the switch turn. */
function gated(session: Scene<unknown, string, unknown>, initial: boolean): object {
  let readOnly = initial;
  let turns = 0;
  const heard = new Set<{ listener: () => void }>();
  return Object.create(session, {
    ...readOnlyGate(session, () => readOnly),
    readOnly: { get: () => readOnly },
    setReadOnly: {
      value(next: boolean) {
        if (next === readOnly) return;
        readOnly = next;
        turns += 1;
        for (const entry of [...heard]) if (heard.has(entry)) entry.listener();
      },
    },
    subscribe: {
      value(listener: () => void) {
        const entry = { listener };
        heard.add(entry);
        const off = session.subscribe(listener);
        return () => { heard.delete(entry); off(); };
      },
    },
    getVersion: { value: () => session.getVersion() + turns },
  }) as object;
}

/**
 * A new {@link EditingSession} over `scene`, with nothing selected, previewed
 * or scrolled. Given a session, it opens another over that session's scene.
 * The scene holds it weakly: drop every reference and it is gone, with
 * nothing to close.
 *
 * Throws for an object `createScene`, `loadScene` or `useScene` did not
 * build, and for a `documentOf` reading, which holds no session state.
 */
export function createEditingSession<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  options: EditingSessionOptions = {},
): EditingSession<TData, TLayer, TPose> {
  const document = isEditingSession(scene) ? scene.document : scene;
  if (isDocument(document)) throw new Error('createEditingSession: a documentOf reading holds no session state');
  const host: SessionHost | undefined = sessionHostOf(document);
  if (host === undefined) throw new Error('createEditingSession: not a scene createScene, loadScene or useScene built');
  const state = host.open();
  const run = <R>(fn: () => R): R => host.actingAs(state, fn);
  const doc = document as Scene<unknown, string, unknown>;
  const history = actingHistory(doc.history, run);
  const acting = wrapped(doc, run, {
    ...sessionMembers(doc, state),
    history: { value: history },
    document: { value: document },
  });
  const session = gated(acting, options.readOnly ?? (isEditingSession(scene) && scene.readOnly)) as EditingSession<TData, TLayer, TPose>;
  sessions.add(session);
  return session;
}
