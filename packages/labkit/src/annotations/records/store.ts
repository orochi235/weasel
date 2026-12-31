import { createEmitter } from '@weasel-js/registry';
import { isRecord, setOwn } from '../../config/path';
import { FRAC_SLACK, fracContains, fracEncloses } from '../markModel/frac';
import { MarkHistory, markHistoryOf, markUndo } from './history';
import { fitMarksToContent, sceneBoxOf } from '../markModel/markContent';
import { splitMarkId } from '../markModel/markId';
import { createMarkPictures } from '../export/markPictures';
import { createMarkReads } from '../markModel/markReads';
import { createMarkScenes, type MarkScene } from '../markModel/markScenes';
import { createMarkWrites } from '../markModel/markWrites';
import { matchesQuery } from '../markModel/query';
import { isMarkStale } from '../markModel/staleness';
import type {
  AnnotationMeaning,
  AnnotationSelectionMode,
  AnnotationsApi,
  AnnotationTargetInfo,
  CaptureResult,
  FracPoint,
  FracRect,
  SerializedMarkStore,
} from '../types';

export { createMarkScene, type MarkPose, type MarkScene } from '../markModel/markScenes';

/** Inputs to `createMarkStore`. */
export interface AnnotationStoreOptions {
  /** Re-read on every call, so a target resizing or gaining a dependency takes
   *  effect without rebuilding the store. */
  targets: () => readonly AnnotationTargetInfo[];
  /** Serialized scenes from a previous `toJSON`, keyed by target. */
  restore?: Readonly<Record<string, unknown>>;
  /** The undo history the same `toJSON` wrote beside them. */
  history?: unknown;
  /** The instrument's vocabulary, so an export draws a mark in the color its
   *  status gives it. A thunk is read at each capture, for a vocabulary that
   *  changes under a store built once. */
  meaning?: AnnotationMeaning | (() => AnnotationMeaning | undefined);
  /** The trial's live config. A getter for the same reason `targets` is: the
   *  store is built once and the config changes under it. */
  config?: () => unknown;
  /** Lays what the trial's instrument reported for its auto paths over a config: every config a mark is made or
   *  judged against goes through it, the caller's included, so a lever the instrument works out itself is snapshotted
   *  and compared at the value it used. Read at each call. */
  asRun?: (config: unknown) => unknown;
  /** Notified after every finished export. */
  onCapture?: (result: CaptureResult) => void;
  /** Whether a selection can stand in several targets at once. `'exclusive'`
   *  (the default) clears every other target when a mark is selected in one.
   *  A thunk is read at each selection change. */
  selection?: AnnotationSelectionMode | (() => AnnotationSelectionMode | undefined);
}

/** Everything a capture needs that is not the store's own state. Split out so
 *  `capture.ts` takes data rather than reaching back into the store. */
export interface CaptureDeps {
  scene: MarkScene;
  target: AnnotationTargetInfo;
  meaning?: AnnotationMeaning;
  config: unknown;
}

const NO_CONTENT = { width: 0, height: 0 };

/** An emitter that counts its emits, for a snapshot that moves with every one. */
function countedEmitter() {
  const subs = createEmitter();
  let version = 0;
  return {
    subscribe: subs.subscribe,
    emit: (): void => {
      version += 1;
      subs.emit();
    },
    version: () => version,
  };
}

/** Each target's content box, or its last one with an area: a target the instrument has stopped declaring, or whose
 *  element has not sized yet, still reads its marks where they are. */
function lastKnownContent(
  targetOf: (id: string) => AnnotationTargetInfo | undefined,
): (id: string) => { width: number; height: number } {
  const known = new Map<string, { width: number; height: number }>();
  return (id) => {
    const declared = targetOf(id)?.content;
    if (declared && declared.width > 0 && declared.height > 0) {
      known.set(id, declared);
      return declared;
    }
    return known.get(id) ?? declared ?? NO_CONTENT;
  };
}

/**
 * A facade over one weasel scene per target: the scenes are the truth, this
 * answers questions about them. Everything crossing this boundary is in
 * fractions of a target's content box; the scenes hold world units.
 *
 * A scene per target rather than one scene with a `target` field, because a
 * pane's hit-test, marquee and paint all walk the whole scene it is given and
 * take no filter — one shared scene puts every other pane's marks under the
 * pointer.
 */
export function createMarkStore(opts: AnnotationStoreOptions): AnnotationsApi {
  const { targets } = opts;
  const subs = countedEmitter();
  const history = new MarkHistory();

  const exclusive = (): boolean =>
    (typeof opts.selection === 'function' ? opts.selection() : opts.selection) !== 'per-target';
  const targetOf = (id: string): AnnotationTargetInfo | undefined =>
    targets().find((t) => t.id === id);
  const contentOf = lastKnownContent(targetOf);
  // A call made with no config, which snapshots nothing, is left with nothing.
  const asRun = (config: unknown): unknown =>
    opts.asRun && isRecord(config) ? opts.asRun(config) : config;

  const { scenes, openScene, hold } = createMarkScenes({
    restore: opts.restore,
    historyJSON: opts.history,
    history,
    contentOf,
    exclusive,
    notify: subs.emit,
  });
  history.fromJSON(opts.history);
  const reads = createMarkReads({ scenes, targets, contentOf });
  /** A target's content box, with its scene's marks fitted to it first: a write lands in the units it reads. A target
   *  with no box of its own (undeclared since a restore, or not measured yet) writes in the box its scene recorded,
   *  as its reads do. */
  const fitted = (target: string): { width: number; height: number } => {
    const scene = scenes.get(target);
    const own = contentOf(target);
    const content = own.width > 0 && own.height > 0 ? own : ((scene && sceneBoxOf(scene)) ?? own);
    if (scene) fitMarksToContent(scene, content);
    return content;
  };
  const { project, all } = reads;

  return {
    openScene,

    targets,

    get(id) {
      const parts = splitMarkId(id);
      return parts ? project(parts.target, parts.node) : undefined;
    },

    query(q) {
      return q ? all().filter((a) => matchesQuery(a, q)) : all();
    },

    // Decided on each mark's exact bounds; only what is returned is rounded.
    hitTest(target, pt: FracPoint, tol = 0) {
      return reads
        .placedOn(target)
        .filter((m) => fracContains(m.exact, pt, tol + FRAC_SLACK))
        .map((m) => m.annotation)
        .reverse();
    },

    within(target, box: FracRect) {
      const s = FRAC_SLACK;
      const widened = {
        x: box.x - s,
        y: box.y - s,
        width: box.width + 2 * s,
        height: box.height + 2 * s,
      };
      return reads
        .placedOn(target)
        .filter((m) => fracEncloses(widened, m.exact))
        .map((m) => m.annotation);
    },

    isStale(a, config) {
      return isMarkStale(a, asRun(config), targetOf(a.target));
    },

    // Only scenes that exist: asking for one would create it, and the
    // ordering never names a target it has not seen.
    ...markUndo(history, (target) => scenes.get(target)),

    selection: reads.selection,

    subscribe: subs.subscribe,
    version: subs.version,

    ...createMarkWrites({
      scenes,
      openScene,
      hold,
      grouped: (key, fn) => history.grouped(key, fn),
      nodeOf: (id) => {
        const target = splitMarkId(id)?.target;
        if (target !== undefined) fitted(target);
        return reads.nodeOf(id);
      },
      targetOf,
      contentOf: fitted,
      exclusive,
      asRun,
    }),

    ...createMarkPictures({
      scenes,
      openScene,
      targetOf,
      config: () => asRun(opts.config?.()),
      meaning: () => (typeof opts.meaning === 'function' ? opts.meaning() : opts.meaning),
      onCapture: opts.onCapture,
    }),

    toJSON(): SerializedMarkStore {
      const out: Record<string, unknown> = {};
      for (const [target, scene] of scenes) setOwn(out, target, scene.toJSON());
      return { version: 1, scenes: out, history: markHistoryOf(history, scenes) };
    },
  };
}

/** Rebuild a store from what `toJSON` wrote. Unknown or future versions give
 *  an empty store rather than throwing: a lab that cannot read its marks
 *  should still open. */
export function loadAnnotations(
  raw: unknown,
  targets: () => readonly AnnotationTargetInfo[],
  rest: Omit<AnnotationStoreOptions, 'targets' | 'restore' | 'history'> = {},
): AnnotationsApi {
  const doc = raw as Partial<SerializedMarkStore> | null;
  if (doc?.version !== 1 || !doc.scenes) return createMarkStore({ targets, ...rest });
  return createMarkStore({ targets, restore: doc.scenes, history: doc.history, ...rest });
}
