/**
 * What an editing session refuses while it is read-only, member by member.
 * `readOnlyGate.test.ts` fails when a scene or history method is in none of
 * these lists, so a new one has to be placed.
 */
import type { HistorySession, Journal } from '@weasel-js/history';
import { setOwn } from '@weasel-js/registry';
import type { SceneEditPass, SceneEditPassOptions } from './editPass';
import { standingFor } from '../undoRecording/sceneJournals';
import type { Scene, SceneHistory } from '../types';

type AnyScene = Scene<unknown, string, unknown>;
type Method = (...args: unknown[]) => unknown;

/** Scene methods that edit the document and have no way to answer "refused", so they throw, as on a locked node. */
export const SCENE_WRITES = [
  'add', 'remove', 'removeMany', 'update', 'setPose', 'setLayer', 'setDependsOn', 'setLayout', 'move', 'reorder',
  'setHidden', 'setLocked', 'setUnits', 'setClip', 'setPage', 'setPageRun', 'setLod', 'recordOp',
  'setLayerVisible', 'setLayerLocked', 'setLayerParallax', 'addLayer', 'removeLayer', 'renameLayer', 'moveLayer',
  'loadState', 'restoreHistory', 'replay',
] as const satisfies readonly (keyof AnyScene)[];

/** Scene methods with an answer of their own for "nothing happened", and that answer. */
const SCENE_ANSWERS = {
  applyBatch: false, undo: false, redo: false, canUndo: false, canRedo: false, jumpToHistoryIndex: false,
  // What every action asks before it writes to a node.
  isLocked: true,
} as const satisfies Partial<Record<keyof AnyScene, unknown>>;

/** Scene methods that install something the whole document then runs or records with: they install nothing. */
const SCENE_INSTALLS = {
  setArrivalHandler: () => () => {},
  setActiveJournalAccessor: () => {},
  setHistoryAdapter: () => {},
} as const satisfies Partial<Record<keyof AnyScene, Method>>;

/** History methods that change the stacks or the document. */
export const HISTORY_WRITES = [
  'apply', 'applyOps', 'clear', 'goto', 'prune', 'dropRedo', 'dropBranch', 'switchBranch', 'restore', 'recordEntry',
  'beginJournal', 'resumeJournal', 'beginSession',
] as const satisfies readonly (keyof SceneHistory)[];

const HISTORY_ANSWERS = {
  undo: undefined, redo: undefined, seal: undefined, canUndo: false, canRedo: false, activeJournal: null, openJournals: [],
  // Which branches the shared history keeps is the document's, so nothing is deferred and there is nothing to release.
  deferBranchLimit: () => {},
} as const satisfies Partial<Record<keyof SceneHistory, unknown>>;

/** Methods of a journal the session handed out that edit through it. Closing one is not among them, since its edits are
 *  already in the document. */
export const JOURNAL_WRITES = ['applyOps', 'recordEntry', 'dropRedo', 'beginJournal', 'resumeJournal'] as const satisfies readonly (keyof Journal)[];

export const HISTORY_SESSION_WRITES = ['discard'] as const satisfies readonly (keyof HistorySession)[];

const JOURNAL_ANSWERS = {
  undo: undefined, redo: undefined, seal: undefined, canUndo: false, canRedo: false,
} as const satisfies Partial<Record<keyof Journal, unknown>>;

/** Every gated method, for the test that asks whether a new one has been placed. */
export const GATED_SCENE_METHODS: readonly string[] =
  [...SCENE_WRITES, ...Object.keys(SCENE_ANSWERS), ...Object.keys(SCENE_INSTALLS), 'addEditPass'];
export const GATED_HISTORY_METHODS: readonly string[] = [...HISTORY_WRITES, ...Object.keys(HISTORY_ANSWERS)];
export const GATED_JOURNAL_METHODS: readonly string[] = [...JOURNAL_WRITES, ...Object.keys(JOURNAL_ANSWERS)];

function refuse(what: string): never {
  throw new Error(`${what}: this editing session is read-only`);
}

/** Descriptors answering each of `target`'s methods in `held` through it while `readOnly()` is true. */
function gates<T extends object>(
  target: T, readOnly: () => boolean, held: Readonly<Partial<Record<keyof T & string, Method>>>,
): PropertyDescriptorMap {
  const out: PropertyDescriptorMap = {};
  for (const key of Object.keys(held) as (keyof T & string)[]) {
    const method: unknown = target[key];
    const answer = held[key];
    if (typeof method !== 'function' || answer === undefined) continue;
    setOwn(out, key, { value: (...args: unknown[]) => (readOnly() ? answer(...args) : (method as Method)(...args)) });
  }
  return out;
}

const throwing = <K extends string>(owner: string, keys: readonly K[]): Record<K, Method> =>
  Object.fromEntries(keys.map((key): [K, Method] => [key, () => refuse(`${owner}.${key}`)])) as Record<K, Method>;
const answering = <K extends string>(answers: Readonly<Record<K, unknown>>): Record<K, Method> =>
  Object.fromEntries(Object.entries(answers).map(([key, value]) => [key, () => value])) as Record<K, Method>;

/** `history` with each journal it hands out, nested ones included, refusing as it does: one handle per journal, so
 *  `activeJournal` answers the one `beginJournal` did. */
function gatedJournals(history: SceneHistory, readOnly: () => boolean): SceneHistory {
  const handles = new WeakMap<Journal, Journal>();
  const gated = (journal: Journal): Journal => {
    let handle = handles.get(journal);
    if (handle === undefined) {
      const opening = Object.create(journal, {
        beginJournal: { value: (opts: Parameters<Journal['beginJournal']>[0]) => gated(journal.beginJournal(opts)) },
      }) as Journal;
      handle = standingFor(Object.create(opening, gates(opening, readOnly, {
        ...throwing('Journal', JOURNAL_WRITES), ...answering(JOURNAL_ANSWERS),
      })) as Journal, journal);
      handles.set(journal, handle);
    }
    return handle;
  };
  return Object.create(history, {
    beginJournal: { value: (opts: Parameters<SceneHistory['beginJournal']>[0]) => gated(history.beginJournal(opts)) },
    activeJournal: {
      value: () => {
        const active = history.activeJournal?.() ?? null;
        return active && gated(active);
      },
    },
    openJournals: { value: () => history.openJournals().map(gated) },
    beginSession: {
      value: () => {
        const handle = history.beginSession();
        return Object.create(handle, gates(handle, readOnly, throwing('HistorySession', HISTORY_SESSION_WRITES))) as HistorySession;
      },
    },
  }) as SceneHistory;
}

/**
 * The members of `session` that refuse while `readOnly()` is true, and read through to it otherwise. Asked on
 * every call, so a session that turns read-only refuses the commit of a gesture already under way. A journal
 * opened before it turned takes no more edits, and can still be committed, canceled, or suspended.
 */
export function readOnlyGate(session: AnyScene, readOnly: () => boolean): PropertyDescriptorMap {
  const { doc } = session;
  const history = gatedJournals(session.history, readOnly);
  return {
    ...gates(session, readOnly, {
      ...throwing('Scene', SCENE_WRITES), ...answering(SCENE_ANSWERS), ...SCENE_INSTALLS,
    }),
    // Passes run on every session's edits, so one added here sits out while this session is read-only.
    addEditPass: {
      value: (pass: SceneEditPass, opts?: SceneEditPassOptions) =>
        session.addEditPass((summary) => (readOnly() ? null : pass(summary)), opts),
    },
    doc: { value: Object.create(doc, gates(doc, readOnly, throwing('Scene.doc', ['set']))) as typeof doc },
    history: {
      value: Object.create(history, gates(history, readOnly, {
        ...throwing('History', HISTORY_WRITES), ...answering(HISTORY_ANSWERS),
      })) as SceneHistory,
    },
  };
}
