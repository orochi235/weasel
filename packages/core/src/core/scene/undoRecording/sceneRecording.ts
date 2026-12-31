/**
 * How a scene's edits reach its undo stack: the op table, the log that takes
 * back an edit refused partway, the engine, and the recorder between them.
 */
import type { Journal } from '@weasel-js/history';
import type { Op } from 'core/ops/types';
import { createHistory } from 'core/ops/createHistory';
import type { OpRegistry } from 'core/ops/registry';
import { createAppliedLog, RestoreAppliedPayload } from './appliedLog';
import { createLandings } from './landings';
import type { ArrivalWindow } from '../layout/arrivalWindow';
import type { EditMode } from '../sessions/editMode';
import { createEditPasses, type EditPasses } from '../sessions/editPass';
import { createSceneHistory, heldNodeIds, type SceneHistoryMethods, type SceneHistoryParts } from '../undo/historyFacade';
import type { Notifier } from '../store/notifier';
import type { OpMemoryEnv } from '../undo/opMemory';
import type { PoseWriteLog } from '../poseWrites/poseWrites';
import { createOpTable, type OpTable } from '../ops/opTable';
import { createOuterOps } from '../undo/outerOps';
import { createRecorder, type Recorder, type RecorderEnv } from './recorder';
import { replayOps } from '../undo/sceneReplay';
import type { SceneSelection } from '../sessions/sceneSelection';
import type { StaleReplay } from '../undo/staleReplay';
import type { NodeId, RegisteredOp, Scene } from '../types';

export interface SceneRecordingEnv {
  notifier: Notifier;
  /** Run a call out to a history or journal listener with no session acting (`SessionHost.outside`). */
  outside?(fn: () => void): void;
  /** Run a call out that an edit caused, once it has landed or been taken back, as no part of it. */
  afterEdit(fn: () => void): void;
  /** The notifier's version less the selection's own changes, as `getContentVersion` answers it. */
  contentVersion(): number;
  mode: EditMode;
  stale: StaleReplay;
  memory: OpMemoryEnv;
  /** Run with the lock guard lifted. */
  lifted<T>(fn: () => T): T;
  selection: Pick<SceneSelection, 'get' | 'set' | 'replace'>;
  /** Call `fn` with every open session's selection, the acting one's included. */
  eachSelection(fn: (selection: Pick<SceneSelection, 'get' | 'replace'>) => void): void;
  saveViewState(): () => void;
  arrivals: RecorderEnv['arrivals'] & Pick<ArrivalWindow<unknown>, 'runEdit' | 'mark' | 'restore'>;
  /** The adapter an edit pass's ops apply through. */
  passAdapter(): unknown;
  writePose(id: string, pose: unknown): void;
  /** Hears every op that ran, by any path: the touched-ids feed. */
  touched(kind: string, payload: unknown): void;
  /** Hears every op about to run, by any path. */
  touching(kind: string, payload: unknown): void;
  /** What a replayed kit op is about to replace, as the payload to take it back with (`replayPreimage.ts`). */
  preimage(kind: string, payload: unknown, forward: boolean): unknown;
  poseWrites: Pick<PoseWriteLog<unknown>, 'labeled' | 'label' | 'unlabel' | 'replaying' | 'savepoint'>;
  config: {
    getActiveJournal?: (() => Journal | null) | undefined;
    coalesceWindowMs?: number | undefined;
    historyLimit?: number | undefined;
    opRegistry?: OpRegistry | undefined;
  };
}

export interface SceneRecording {
  ops: Pick<OpTable, 'register' | 'run'>;
  recorder: Recorder;
  setTerminalPass: EditPasses['setTerminal'];
  /** Empty the undo stacks, telling history's subscribers, and forget the ids a restored history named. */
  clearHistory(): void;
  /** Forget what the node lineage knows of the document being replaced. */
  forgetLineage(): void;
  /** Whether a restored history adds or removes node `id`. */
  namesNode(id: string): boolean;
  /** Whether a journal is open: active through the accessor, or opened on `history` and not yet closed. */
  journalOpen(): boolean;
  methods: SceneHistoryMethods & Pick<
    Scene<unknown, string, unknown>,
    | 'registerOp' | 'registeredOps' | 'recordOp' | 'applyBatch' | 'history' | 'batch' | 'untracked' | 'whenLanded'
    | 'setActiveJournalAccessor' | 'setHistoryAdapter' | 'opRegistry' | 'addEditPass' | 'replay'
  >;
}

/** Listeners added through `scene.history` and its journals, held back while an engine applies or replays ops: what
 *  one writes then would run in the engine's mode and be recorded nowhere. Each hears every notice, in order, once the
 *  outermost bracket has closed, whether its step landed or was taken back. */
function createListenerGate(outside: (fn: () => void) => void) {
  let open = 0;
  let draining = false;
  const queued: (() => void)[] = [];
  const drain = (): void => {
    if (open !== 0 || draining || queued.length === 0) return;
    draining = true;
    try {
      for (let i = 0; i < queued.length; i++) {
        try {
          queued[i]!();
        } catch (err) {
          console.error('weasel: a history listener threw', err);
        }
      }
    } finally {
      queued.length = 0;
      draining = false;
    }
  };
  const enter = (): void => { open++; };
  const leave = (): void => {
    if (--open === 0) drain();
  };
  return {
    enter,
    leave,
    bracket<T>(fn: () => T): T {
      enter();
      try {
        return fn();
      } finally {
        leave();
      }
    },
    deliver<A extends unknown[]>(listener: (...args: A) => void, subscribe: (heard: (...args: A) => void) => () => void): () => void {
      let off = false;
      // A notice runs outside the call that caused it, with no session acting.
      const hear = (args: A): void => outside(() => listener(...args));
      const unsubscribe = subscribe((...args) => {
        queued.push(() => { if (!off) hear(args); });
        drain();
      });
      return () => {
        off = true;
        unsubscribe();
      };
    },
  };
}

function createRecordingCore(
  env: SceneRecordingEnv, gate: ReturnType<typeof createListenerGate>,
  historyParts: () => SceneHistoryParts, replay: (direction: 'undo' | 'redo', step: () => void) => void,
) {
  const { notifier, mode, stale, lifted, selection, arrivals, config, poseWrites, memory: { lineage } } = env;
  const { notify } = notifier;
  const landings = createLandings(mode.open, env.afterEdit);
  const passes = createEditPasses({
    adapter: env.passAdapter, untracked: mode.untracked,
    apply: (passOps, adapter) => recorder.applyPassOps(passOps, adapter),
  });

  /** Run an op-driven edit with its arrivals settled and its passes run at
   *  its end, in the same entry, when this call owns them. */
  // Held, so the reflow its settle reports reaches listeners before the scene's subscribers hear of the edit.
  const runEdit = (ops: Op[], run: (ops: Op[]) => void): boolean => notifier.deferred(() => arrivals.runEdit(ops, (all) => {
    if (!passes.open()) return run(all);
    try {
      run([...all, passes.op()]);
    } finally {
      passes.abandon();
    }
  }));

  const ops = createOpTable({
    driven: mode.open,
    asRegistered: (run) => recorder.asOwnOp(run),
    replayAlone: (direction, step) => { replay(direction, step); notify(); },
    skips: (memory, forward) => stale.skips(memory, forward, log.logSkip), memory: env.memory, touched: env.touched, touching: env.touching,
    // A replay captures what the receiver held. A recording removal must also retain the original node objects.
    preimage(kind, payload, forward, handler) {
      if (!log.open()) return undefined;
      if (mode.records() && kind !== 'kit:remove') return undefined;
      return handler.preimage ? new RestoreAppliedPayload(handler.preimage(payload, forward)) : env.preimage(kind, payload, forward);
    },
    applied: (op, reverted, restore) => logApplied(op, reverted, restore),
  });

  const outer = createOuterOps({
    own: ops.rebuild, opRegistry: config.opRegistry,
    recorder: () => recorder,
    // Deferred rather than muted, so a throwing op cannot strand subscribers
    // after earlier ops in the batch already mutated state.
    driving(step, stack) {
      const version = env.contentVersion();
      const stackVersion = stack.getVersion();
      notifier.deferred(() => {
        gate.bracket(() => mode.during('engine', () => atomically(step, () => true)));
        // An entry of adapter ops alone wrote no content that notified, but `canUndo` answers differently now. A
        // selection notice is not content, and this one goes out inside the same hold, so subscribers hear once.
        if (env.contentVersion() === version && stack.getVersion() !== stackVersion) notify();
      }, landings.land);
    },
    getActiveJournal: config.getActiveJournal ?? null,
    openJournal: () => historyParts().openJournal(),
    adoptJournal: () => historyParts().adoptJournal(),
  });

  // The scene's undo/redo engine. Its recorded ops close over their payloads,
  // so the engine's adapter argument is unused.
  const engine = createHistory(undefined, {
    selection: { get: selection.get, set: (ids) => selection.set(ids as readonly NodeId[]) },
    ...(config.coalesceWindowMs !== undefined ? { coalesceWindowMs: config.coalesceWindowMs } : {}),
    ...(config.historyLimit !== undefined ? { historyLimit: config.historyLimit } : {}),
    rebuildOp: outer.rebuild, opRegistry: outer.opRegistry,
  });

  const log = createAppliedLog({
    registered: ops.handlers,
    lifted,
    unrecorded: (fn) => landings.unwinding(() => mode.during('engine', fn)),
    tookBack: landings.takeBack,
    eachSelection: env.eachSelection,
    notify, touched: env.touched, touching: env.touching,
    // One savepoint for everything the open edit has collected: its batch's entry, its arrivals,
    // its passes' summary, its landing hooks.
    savepoint() {
      const cutLandings = landings.savepoint();
      const restoreBatch = recorder.savepoint();
      const restoreViewState = env.saveViewState();
      const arrivalMark = arrivals.mark();
      const passMark = passes.mark();
      const restorePoseWrites = poseWrites.savepoint();
      return () => {
        restoreBatch();
        restoreViewState();
        arrivals.restore(arrivalMark);
        passes.restore(passMark);
        restorePoseWrites();
        cutLandings();
      };
    },
  });
  const { atomically, logApplied } = log;

  const recorder = createRecorder({
    historyNotices: gate,
    notifier,
    contentVersion: env.contentVersion,
    mode,
    engine,
    journal: () => historyParts().targetJournal(),
    runOp: ops.runRemembered,
    captureRemoval: (kind, payload) => kind === 'kit:remove' && log.open() ? env.preimage(kind, payload, true) : undefined,
    makeOp: ops.op,
    ranOp: ops.ran,
    unrecorded: (kind, payload) => {
      if (kind === 'kit:add') lineage.unrecorded();
      else if (kind === 'kit:remove') lineage.unrecorded(
        (payload as { nodes: readonly { id: NodeId }[] }).nodes, () => heldNodeIds(engine, recorder.pendingOps()),
      );
    },
    log,
    landings,
    arrivals,
    passes,
    selection: selection.get,
    writePose: env.writePose,
    labeled: poseWrites.labeled, label: poseWrites.label, unlabel: poseWrites.unlabel,
  });
  return { engine, landings, log, ops, outer, passes, recorder, runEdit };
}

export function createSceneRecording(env: SceneRecordingEnv): SceneRecording {
  const gate = createListenerGate((fn) => (env.outside ? env.outside(fn) : fn()));
  const { notifier, mode, stale, lifted, poseWrites, memory: { lineage } } = env;
  const { notify } = notifier;
  const { engine, landings, log, ops, outer, passes, recorder, runEdit } = createRecordingCore(env, gate, () => facade, replay);
  const { record } = recorder;
  const atomicEngineStep = (step: () => void): void => mode.during('engine', () => log.atomically(step, () => true));
  /** One step of an engine, its notices held until it is over, then what waited on it landing. */
  const stepped = (step: () => void): void => notifier.muted(() => {
    try {
      gate.bracket(step);
    } finally {
      landings.land();
    }
  });
  const engineStep = (step: () => void): void => stepped(() => atomicEngineStep(step));

  /** Replay with the notification hold outside the replay, lock, and recording scopes. */
  function replay(direction: 'undo' | 'redo', step: () => void, fresh = false): void {
    stepped(() => poseWrites.replaying(direction, () => atomicEngineStep(() =>
      lifted(() => (fresh ? stale.fromPeer(() => lineage.fromPeer(step)) : stale.during(step))))));
  }

  const refuseUntracked = (verb: string): void => { if (mode.untracked()) throw new Error(`Scene: cannot ${verb} inside untracked() — it records`); };
  // A batch is one entry on one stack: it cannot straddle a journal opening or closing, or collect over writes an
  // undo or a cancel takes away beneath it.
  const refuseInBatch = (verb: string): void => {
    if (recorder.collecting()) throw new Error(`Scene: cannot ${verb} inside scene.batch — the batch's entry is still collecting`);
  };

  const facade = createSceneHistory({
    engine,
    applying: engineStep,
    stackChange: gate.bracket,
    causing: outer.causing,
    replay,
    joinApplying: (ops, onTarget) => recorder.joins(onTarget) && (recorder.join(ops, undefined), true),
    joinApplied: recorder.joinApplied,
    restoring: (restore) => gate.bracket(() => lineage.adopting(restore)),
    notify,
    refuseUntracked,
    refuseInBatch,
    runArrivalEdit: runEdit,
    labeled: (label, fn) => poseWrites.labeled(label, 'ops', fn),
    activeJournal: outer.activeJournal,
    batch: recorder.batch,
    deliver: gate.deliver,
  });

  const { history, methods, namesNode, clear } = facade;
  return {
    ops,
    recorder,
    setTerminalPass: passes.setTerminal,
    clearHistory: clear, forgetLineage: lineage.forget, namesNode,
    journalOpen: () => history.openJournals().length > 0,
    methods: {
      registerOp(kind, handler, options) {
        if (kind.startsWith('kit:')) throw new Error(`Scene: op kind "${kind}" is reserved (kit:* prefix)`);
        ops.register(kind, handler as RegisteredOp<unknown>, options);
      },
      recordOp(op) {
        record(op.kind, op.payload, op.kind);
      },
      applyBatch(batch, label, adapter) {
        refuseUntracked('applyBatch');
        return poseWrites.labeled(label, 'ops', () =>
          runEdit(batch, (all) => outer.apply(engine, all, label, adapter)));
      },
      history,
      ...methods,
      batch: recorder.batch,
      untracked: recorder.untracked,
      whenLanded: landings.add,
      setActiveJournalAccessor: outer.setActiveJournalAccessor,
      setHistoryAdapter: outer.setHistoryAdapter, opRegistry: outer.opRegistry, registeredOps: ops.handlers,
      addEditPass: passes.add,
      replay: (serialized) => replayOps({
        open: mode.open, own: ops.rebuild, rebuild: outer.rebuild, logOutside: log.logOutside, seal: history.seal, notify, replaying: (step) => replay('redo', step, true),
      }, serialized),
    },
  };
}
