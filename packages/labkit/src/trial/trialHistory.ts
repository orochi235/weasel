import type { History, Op } from '@weasel-js/history';
import { useLatest } from '@weasel-js/react';
import { createClaims, createEmitter } from '@weasel-js/registry';
import {
  createContext,
  createElement,
  type ReactNode,
  useCallback,
  useContext,
  useInsertionEffect,
  useLayoutEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  type MountTrialConfigChange,
  TrialConfigChangeContext,
  type TrialConfigChangeHandler,
  useTrialConfigChanges,
} from './trialConfigChange';

/**
 * An undo history an instrument keeps itself, which the trial's undo and redo
 * then step instead of its own snapshots of `state`. `<TrialSceneCanvas>`
 * hands over a weasel scene's.
 */
export interface TrialHistorySource {
  canUndo(): boolean;
  canRedo(): boolean;
  undo(): unknown;
  redo(): unknown;
  /** When the step `undo` would take back was recorded, in `Date.now()`
   *  milliseconds; `undefined` with none. With this and `redoStamp`, the
   *  trial orders the instrument's steps against its marks by time; without,
   *  its Undo takes back marks first. */
  undoStamp?(): number | undefined;
  /** When the step `redo` would make again was first recorded. */
  redoStamp?(): number | undefined;
  /** Changes whenever the serialized history may have changed. */
  getVersion?(): number | undefined;
  /** What names the step `undo` would take back, apart from when it was recorded: an entry id. A step folded into
   *  keeps its name. With this and `redoId`, the trial tells a new step from an undo or a redo by name; without,
   *  by stamp alone, so two of its steps recorded in one millisecond cannot be told apart. */
  undoId?(): string | number | undefined;
  /** What names the step `redo` would make again. */
  redoId?(): string | number | undefined;
  /** The stack `undoId`, `redoId` and the stamps answer from now, compared by identity, for a history whose steps
   *  move between stacks, as a scene's do while a journal is open on it. The trial then compares each stack's tops
   *  only with how that stack last stood, so opening, suspending or canceling a journal is no new step, and names
   *  numbered apart on two stacks never meet. Without it, the history is one stack. */
  stack?(): object;
  /** Drop every step `redo` could make again, keeping the undo steps: the
   *  trial calls it when a change lands on its marks. Without it, and without
   *  `undoStamp`, a new change on either side leaves the other's redo in
   *  place, so Redo can make a step again over a later change. */
  dropRedo?(): void;
  /** Drop every step, both ways: the trial calls it when it starts its undo
   *  afresh, on Reset or a snapshot loaded over it. Without it, the settings
   *  entries the trial recorded here stay on the stack and write nothing, and
   *  the trial saves none of this history until a saved one is restored into
   *  it, so it starts empty on the next load. */
  clear?(): void;
  /** Called whenever `canUndo` or `canRedo` may have changed. A history with
   *  `serialize` must also call it on each step, a second one that changes
   *  neither included, or the trial does not save that step. */
  subscribe(listener: () => void): () => void;
  /** Take an entry the trial records itself — a settings change — onto this
   *  stack, already applied, so one undo order covers both. */
  record(op: Op, label: string): void;
  /** Run `write` as one step: what it records here, through `record` or the
   *  history's own edits, is one entry. With `coalesceKey`, that entry folds
   *  into the one on top when it carries the same key and nothing has been
   *  recorded since. The trial runs each settings write in one, the
   *  instrument's `useTrialConfigChange` handlers included, so a setting and
   *  what they write here undo together and a slider's drag is one step.
   *  Without it, what the handlers write is a step of its own. */
  batch?(label: string, write: () => void, options?: { coalesceKey?: string }): void;
  /** This history as data storage can keep, the entries `record` took
   *  included, by their `name` and `args`. The trial saves it in its record
   *  beside its state. Without it, the history starts empty on every load. */
  serialize?(): unknown;
  /** Put back what `serialize` wrote, over the state it was saved beside.
   *  `rebuild` makes a live op again of an entry the trial recorded, from its
   *  `name` and `args`, and answers null for any other. The trial calls it
   *  once per load of its record: when the lab opens, and when another tab
   *  writes the trial. */
  restore?(data: unknown, rebuild: (name: string, args: unknown) => Op | null): void;
}

/** What `useMountedHistory` hands the trial. */
export interface MountedTrialHistory {
  mount: MountTrialHistory;
  history: TrialHistorySource | null;
  /** The one mounted now, ahead of the render that shows it — a write in the
   *  same commit as the mount must already see it. */
  current: () => TrialHistorySource | null;
  /** The instrument's `useTrialConfigChange` handlers, which a settings write runs inside its step. */
  changes: { mount: MountTrialConfigChange; handlers: () => readonly TrialConfigChangeHandler[] };
}

/**
 * Reports a history mounted; the returned function reports it gone. Each takes hold at once and re-renders the trial.
 * With `defer`, each hands that re-render over as `announce` instead, for a caller where React allows none, as in an
 * insertion effect, to run once it does.
 */
export type MountTrialHistory = (
  source: TrialHistorySource,
  defer?: (announce: () => void) => void,
) => () => void;

/** The history slot of the trial around the caller, or of a lab with no trials; `null` outside both. */
export const TrialHistoryContext = createContext<MountTrialHistory | null>(null);

/**
 * Hands the trial around the caller a history of the instrument's own. While
 * it is mounted, the trial's Undo and Redo buttons and their keys step it,
 * settings changes are recorded onto it, and the trial stops snapshotting
 * `state` — the instrument's history is what covers it. Pass `null` to hand
 * nothing over. In a lab with no trials it goes to the lab, whose header
 * Undo and Redo and their keys step it; anywhere else it does nothing.
 */
export function useTrialHistory(source: TrialHistorySource | null): void {
  const mount = useContext(TrialHistoryContext);
  const latest = useLatest(source);
  const [changes] = useState(createEmitter);
  const [proxy] = useState<TrialHistorySource>(() => ({
    canUndo: () => latest.current?.canUndo() ?? false,
    canRedo: () => latest.current?.canRedo() ?? false,
    undo: () => latest.current?.undo(),
    redo: () => latest.current?.redo(),
    record: (op, label) => latest.current?.record(op, label),
    subscribe: changes.subscribe,
    getVersion: () => latest.current?.getVersion?.(),
    get undoStamp() {
      return latest.current?.undoStamp?.bind(latest.current);
    },
    get redoStamp() {
      return latest.current?.redoStamp?.bind(latest.current);
    },
    get undoId() {
      return latest.current?.undoId?.bind(latest.current);
    },
    get redoId() {
      return latest.current?.redoId?.bind(latest.current);
    },
    get stack() {
      return latest.current?.stack?.bind(latest.current);
    },
    get dropRedo() {
      return latest.current?.dropRedo?.bind(latest.current);
    },
    get clear() {
      return latest.current?.clear?.bind(latest.current);
    },
    get batch() {
      return latest.current?.batch?.bind(latest.current);
    },
    get serialize() {
      return latest.current?.serialize?.bind(latest.current);
    },
    get restore() {
      return latest.current?.restore?.bind(latest.current);
    },
  }));
  const enabled = source !== null;
  const [pending] = useState(() => new Set<() => void>());
  // Insertion effects all run before any layout effect, so a write a child makes in its own already records here.
  useInsertionEffect(
    () => (enabled ? mount?.(proxy, (announce) => void pending.add(announce)) : undefined),
    [enabled, mount, proxy, pending],
  );
  useLayoutEffect(() => {
    const announce = () => {
      const held = [...pending];
      pending.clear();
      for (const tell of held) tell();
    };
    announce();
    return announce;
  });
  useLayoutEffect(() => {
    const release = source?.subscribe(changes.emit);
    changes.emit();
    return release;
  }, [source, changes]);
}

const NO_SUBSCRIBE = () => () => {};

/**
 * The trial's side of {@link useTrialHistory}: the slot to provide, and the
 * history most recently mounted in it, re-rendering the caller as that
 * history's undo and redo availability changes.
 */
export function useMountedHistory(): MountedTrialHistory {
  const [slot] = useState(() => createClaims<TrialHistorySource>());
  const [moved] = useState(createEmitter);
  const mount = useCallback<MountTrialHistory>(
    (source, defer = (announce) => announce()) => {
      const claim = slot.claim(source);
      defer(moved.emit);
      return () => {
        claim.release();
        defer(moved.emit);
      };
    },
    [slot, moved],
  );
  const current = useCallback(() => slot.current() ?? null, [slot]);
  const history = useSyncExternalStore(moved.subscribe, current, current);
  const subscribe = useMemo(
    () => (history ? (listener: () => void) => history.subscribe(listener) : NO_SUBSCRIBE),
    [history],
  );
  const able = () => (history ? `${history.canUndo()}:${history.canRedo()}` : '');
  useSyncExternalStore(subscribe, able, able);
  return { mount, history, current, changes: useTrialConfigChanges() };
}

/** Provides `mounted`'s slots to the trial's body: the history's and the config-change handlers'. */
export function TrialHistoryProvider({
  mounted,
  children,
}: {
  mounted: Pick<MountedTrialHistory, 'mount' | 'changes'>;
  children: ReactNode;
}): ReactNode {
  return createElement(
    TrialHistoryContext.Provider,
    { value: mounted.mount },
    createElement(TrialConfigChangeContext.Provider, { value: mounted.changes.mount }, children),
  );
}

/** `history`, re-rendering the caller whenever it changes. */
export function useHistoryVersion(history: History | undefined): History | undefined {
  const version = () => history?.getVersion() ?? 0;
  useSyncExternalStore(history?.subscribe ?? NO_SUBSCRIBE, version, version);
  return history;
}
