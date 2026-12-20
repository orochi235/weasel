/**
 * What an editing session refuses while it is read-only, member by member.
 * `readOnlyGate.test.ts` fails when a scene or history method is in none of
 * these lists, so a new one has to be placed.
 */
import { setOwn } from '@weasel-js/registry';
import type { History } from '@weasel-js/history';
import type { SceneEditPass, SceneEditPassOptions } from './editPass';
import type { Scene } from './types';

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
  'beginJournal', 'resumeJournal',
] as const satisfies readonly (keyof History)[];

const HISTORY_ANSWERS = {
  undo: undefined, redo: undefined, seal: undefined, canUndo: false, canRedo: false, activeJournal: null,
} as const satisfies Partial<Record<keyof History, unknown>>;

/** Every gated method, for the test that asks whether a new one has been placed. */
export const GATED_SCENE_METHODS: readonly string[] =
  [...SCENE_WRITES, ...Object.keys(SCENE_ANSWERS), ...Object.keys(SCENE_INSTALLS), 'addEditPass'];
export const GATED_HISTORY_METHODS: readonly string[] = [...HISTORY_WRITES, ...Object.keys(HISTORY_ANSWERS)];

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

/**
 * The members of `session` that refuse while `readOnly()` is true, and read through to it otherwise. Asked on
 * every call, so a session that turns read-only refuses the commit of a gesture already under way. A journal
 * opened before it turned is left to finish, since its edits are already in the document.
 */
export function readOnlyGate(session: AnyScene, readOnly: () => boolean): PropertyDescriptorMap {
  const { doc, history } = session;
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
      })) as History,
    },
  };
}
