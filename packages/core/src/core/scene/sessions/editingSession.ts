/**
 * `createEditingSession` — a second place to edit a scene from: its own
 * selection, pose previews and scroll offsets over the same document and the
 * same history. See `docs/editing-sessions.md`.
 */
import { setOwn } from '@weasel-js/registry';
import type { HistorySession, Journal } from '@weasel-js/history';
import { isDocument } from '../saving/documentOf';
import { readOnlyGate } from './readOnlyGate';
import { standingFor } from '../undoRecording/sceneJournals';
import { sessionHostOf, type SessionHost, type SessionState } from './sessionHost';
import type { Scene, SceneHistory } from '../types';
import type { NodeId } from '@weasel-js/routing';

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
/** The scenes {@link readingWith} made. */
const readings = new WeakSet<object>();

/**
 * `scene` read through `overrides` in place of its own, everything else read through to it: a view of the same
 * document, so {@link documentScene} answers `scene`'s for it, and every table kept per document (its painters, its
 * pick ids) is the one `scene` finds.
 */
export function readingWith<S extends { readonly overrides: unknown }>(scene: S, overrides: S['overrides']): S {
  const reading = Object.create(scene, { overrides: { value: overrides } }) as S;
  readings.add(reading);
  return reading;
}

/**
 * The scene `scene` reads: an editing session's scene, the source of a
 * `documentOf` reading or of a {@link readingWith}, else `scene` itself. A table kept per document — its
 * painters, its pick ids — is keyed on this, so every reading of one scene
 * finds the same entry.
 */
export function documentScene(scene: object): object {
  let s = scene;
  for (;;) {
    if (readings.has(s) || ('overrides' in s && isDocument(s as { readonly overrides: unknown }))) s = Object.getPrototypeOf(s) as object;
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

/** `history` acting as the session `run` acts for, and so is every journal it hands out, nested ones included. */
function actingHistory(history: SceneHistory, run: <R>(fn: () => R) => R): SceneHistory {
  const actingOf = new WeakMap<Journal, Journal>();
  const acting = (journal: Journal): Journal => {
    let held = actingOf.get(journal);
    if (held === undefined) {
      held = standingFor(wrapped(journal, run, {
        beginJournal: { value: (opts: Parameters<Journal['beginJournal']>[0]) => acting(run(() => journal.beginJournal(opts))) },
      }), journal);
      actingOf.set(journal, held);
    }
    return held;
  };
  return wrapped(history, run, {
    beginJournal: { value: (opts: Parameters<SceneHistory['beginJournal']>[0]) => acting(run(() => history.beginJournal(opts))) },
    // The session's discard and end act for this session too, whenever they are called.
    beginSession: {
      value: (): HistorySession => {
        const session = run(() => history.beginSession());
        return {
          discard: () => run(() => session.discard()), end: () => run(() => session.end()),
          isOpen: () => session.isOpen(), holdsEdits: () => session.holdsEdits(),
        };
      },
    },
    activeJournal: {
      value: () => {
        const active = run(() => history.activeJournal?.() ?? null);
        return active && acting(active);
      },
    },
    openJournals: { value: () => run(() => history.openJournals()).map(acting) },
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

/** A session's read-only switch in its two halves, for `useEditingSession`: turning it (and its version) without a
 *  word, which an insertion effect may do, and then telling its subscribers, which only a later effect may. */
interface ReadOnlySwitch {
  readonly followers: Set<ReadOnlySwitch>;
  turn(next: boolean): void;
  tell(): void;
}

const switches = new WeakMap<object, ReadOnlySwitch>();

/** Turn `session`'s read-only switch without telling its subscribers. Tell them with
 *  {@link tellReadOnlyTurned}. */
export function turnReadOnlyQuietly(session: EditingSession<unknown, string, unknown>, next: boolean): void {
  switches.get(session)!.turn(next);
}

/** Tell `session`'s subscribers its read-only switch turned. */
export function tellReadOnlyTurned(session: EditingSession<unknown, string, unknown>): void {
  switches.get(session)!.tell();
}

/** Link a hook's switch to the source without notifying subscribers during insertion. */
export function followReadOnlyQuietly(
  session: EditingSession<unknown, string, unknown>,
  source: EditingSession<unknown, string, unknown>,
): () => void {
  const follower = switches.get(session)!;
  const upstream = switches.get(source)!;
  upstream.followers.add(follower);
  follower.turn(source.readOnly);
  return () => { upstream.followers.delete(follower); };
}

/** `session` with the read-only switch over it, and its own subscribers hearing the switch turn. */
function gated(session: Scene<unknown, string, unknown>, initial: boolean): object {
  let readOnly = initial;
  let turns = 0;
  let told = 0;
  const heard = new Set<{ listener: () => void }>();
  const flip: ReadOnlySwitch = {
    followers: new Set(),
    turn(next) {
      if (next === readOnly) return;
      readOnly = next;
      turns += 1;
      for (const follower of flip.followers) follower.turn(next);
    },
    tell() {
      if (told === turns) return;
      told = turns;
      for (const entry of [...heard]) if (heard.has(entry)) entry.listener();
      for (const follower of flip.followers) follower.tell();
    },
  };
  const gate = Object.create(session, {
    ...readOnlyGate(session, () => readOnly),
    readOnly: { get: () => readOnly },
    setReadOnly: {
      value(next: boolean) {
        flip.turn(next);
        flip.tell();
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
  switches.set(gate, flip);
  return gate;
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
    doc: { value: wrapped(doc.doc, run) },
    document: { value: document },
  });
  const session = gated(acting, options.readOnly ?? (isEditingSession(scene) && scene.readOnly)) as EditingSession<TData, TLayer, TPose>;
  sessions.add(session);
  return session;
}
