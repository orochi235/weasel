/**
 * The editing sessions open over one scene: the scene's own, and every
 * `EditingSession` made over it. Each holds a selection, pose previews and
 * scroll offsets of its own; the document and its one history are shared.
 * See `docs/editing-sessions.md`.
 */
import type { PoseOverrides } from '../poseOverrides/poseOverrideTypes';
import { createSceneOverrides } from '../poseOverrides/poseOverrides';
import { createScrollOffsets, type ScrollOffsets } from '../layout/scrollOffsets';
import { createSceneSelection, type SceneSelection } from './sceneSelection';
import type { NodeId } from '@weasel-js/routing';

/** What one session holds over the document. */
export interface SessionState {
  readonly selection: SceneSelection;
  readonly overrides: PoseOverrides<unknown, unknown>;
  readonly scroll: ScrollOffsets;
}

/** What a session's state is built against: the document's reach, tree and memo invalidation. */
export interface SessionStateEnv {
  reachable(ids: readonly NodeId[]): readonly NodeId[];
  parentOf(id: NodeId): NodeId | null | undefined;
  getNode(id: NodeId): { data?: unknown } | undefined;
  invalidateDependents(id: NodeId): void;
  hasFrame(id: NodeId): boolean;
  differs(removed: object, live: object): boolean;
  /** Run a change notice once the edit that caused it has landed whole. */
  whenSettled(emit: () => void): void;
}

export interface SessionHost {
  /** The scene's own session. */
  readonly own: SessionState;
  /** The session whose call is running, else the scene's own: whose selection an edit records and an undo restores. */
  acting(): SessionState;
  /** Run `fn` with `state` acting. */
  actingAs<T>(state: SessionState, fn: () => T): T;
  /** Run `fn`, a call out to a listener, with no session acting: a notice runs outside the call that caused it, so an
   *  edit the listener makes on the scene acts as the scene's own session, and one through a session as that one. */
  outside<T>(fn: () => T): T;
  /** A new session, held weakly: one nobody reaches is dropped without being closed. */
  open(): SessionState;
  /** Call `fn` with every live session, the scene's own first. */
  each(fn: (state: SessionState) => void): void;
  /** The acting session's selection, as the recorder, the history engine and the revert log read and write it. */
  readonly actingSelection: Pick<SceneSelection, 'get' | 'set' | 'replace'>;
  /** Drop `gone`, and what is out of reach, from every session's selection. */
  narrow(gone?: ReadonlySet<NodeId>): void;
  /** Forget a removed node's previews and scroll in every session, once the edit removing it lands and if it did. */
  forget(id: NodeId, removed: object): void;
  forgetGone(): void;
  savepoint(): () => void;
  /** Clear every session's previews and scroll, for a document about to be replaced. */
  clearShown(): void;
  /** Keep every session's selection to what the document now holds. */
  keepLegal(): void;
  /** Make this the host `sessionHostOf(scene)` answers. */
  serve(scene: object): void;
}

/** `outside` runs each of the state's listeners with no session acting. */
function createSessionState(
  env: SessionStateEnv,
  outside: (fn: () => void) => void,
  announce?: (emit: () => void) => void,
): SessionState {
  const settled = env.whenSettled;
  return {
    selection: createSceneSelection(env.reachable, env.parentOf, announce ?? outside),
    overrides: createSceneOverrides<unknown, unknown>(env.getNode, env.invalidateDependents, settled),
    scroll: createScrollOffsets(settled, env.hasFrame),
  };
}

const hosts = new WeakMap<object, SessionHost>();

/** The sessions over `scene`, for a scene `createScene` or `loadScene` built. */
export function sessionHostOf(scene: object): SessionHost | undefined {
  return hosts.get(scene);
}

/** The session host of a scene being built. The scene's own selection announces at once: the scene's notifier is
 *  subscribed to it, and that notifier holds the notice itself. */
export function createSessionHost(env: SessionStateEnv): SessionHost {
  let current: SessionState | null = null;
  function outside<T>(fn: () => T): T {
    const was = current;
    current = null;
    try {
      return fn();
    } finally {
      current = was;
    }
  }
  const own = createSessionState(env, outside);
  const opened = new Set<WeakRef<SessionState>>();
  // A session nobody reaches leaves the set once collected, whether or not anything walks the sessions again.
  const collected = new FinalizationRegistry<WeakRef<SessionState>>((ref) => { opened.delete(ref); });
  // Forgotten once the removing edit lands: one that throws or is refused puts the nodes back with their view state.
  let forgetting: Map<NodeId, object> | undefined;
  const forgetGone = (): void => {
    const removed = forgetting;
    forgetting = undefined;
    if (removed === undefined) return;
    for (const [id, node] of removed) {
      const live = env.getNode(id);
      if (live === undefined || env.differs(node, live)) {
        each((held) => { held.overrides.clear(id); held.scroll.set(id, null); });
      }
    }
  };
  function each(fn: (state: SessionState) => void): void {
    fn(own);
    for (const ref of opened) {
      const state = ref.deref();
      if (state === undefined) opened.delete(ref);
      else fn(state);
    }
  }
  const host: SessionHost = {
    own,
    acting: () => current ?? own,
    actingAs(state, fn) {
      const was = current;
      current = state;
      try {
        return fn();
      } finally {
        current = was;
      }
    },
    outside,
    open() {
      const state = createSessionState(env, outside, env.whenSettled);
      const ref = new WeakRef(state);
      opened.add(ref);
      collected.register(state, ref);
      return state;
    },
    each,
    actingSelection: {
      get: () => host.acting().selection.get(),
      set: (ids) => host.acting().selection.set(ids),
      replace: (ids) => host.acting().selection.replace(ids),
    },
    narrow: (gone) => each((held) => held.selection.narrow(gone)),
    forget(id, removed) {
      forgetting ??= new Map();
      if (!forgetting.has(id)) forgetting.set(id, removed);
    },
    forgetGone,
    savepoint() {
      const marked = forgetting && new Map(forgetting);
      return () => { forgetting = marked; };
    },
    clearShown: () => each((held) => { held.overrides.clearAll(); held.scroll.clearAll(); }),
    keepLegal: () => each(({ selection }) => selection.replace(selection.legal(selection.get()))),
    serve(scene) { hosts.set(scene, host); },
  };
  return host;
}
