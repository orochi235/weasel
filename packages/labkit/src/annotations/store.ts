import { asNodeId } from '@weasel-js/core';
import { createEmitter } from '@weasel-js/registry';
import { setOwn } from '../config/path';
import { captureTarget } from './capture';
import { type MarkDrawOptions, resolveMarkStyle } from './drawOne';
import { fracContains, fracEncloses } from './frac';
import { MarkHistory, markHistoryOf, markUndo } from './history';
import { fitMarksToContent, rescaledPose, sceneBoxOf } from './markContent';
import { splitMarkId } from './markId';
import { createMarkReads } from './markReads';
import { createMarkScenes, type MarkPose, type MarkScene } from './markScenes';
import { settledMarkData } from './markShape';
import { createMarkWrites } from './markWrites';
import { matchesQuery } from './query';
import { isStale as isStaleAgainst } from './staleness';
import type {
  AnnotationData,
  AnnotationMeaning,
  AnnotationSelectionMode,
  AnnotationsApi,
  AnnotationTargetInfo,
  CaptureOptions,
  CaptureResult,
  FracPoint,
  FracRect,
  SerializedMarkStore,
} from './types';

export { createMarkScene, type MarkPose, type MarkScene } from './markScenes';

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
  /** A target's content box, with its scene's marks fitted to it first: a write lands in the units it reads. */
  const fitted = (target: string): { width: number; height: number } => {
    const content = contentOf(target);
    const scene = scenes.get(target);
    if (scene) fitMarksToContent(scene, content);
    return content;
  };
  const { project, marksOn, all } = reads;

  /** How a target's marks are drawn right now — one answer for the pane, an
   *  export and an overview, so none can disagree on a color or a dash. */
  const drawOptionsFor = (info: AnnotationTargetInfo): MarkDrawOptions => ({
    content: info.content,
    positionDependsOn: info.positionDependsOn,
    config: opts.config?.(),
    meaning: typeof opts.meaning === 'function' ? opts.meaning() : opts.meaning,
  });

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

    hitTest(target, pt: FracPoint, tol = 0) {
      return marksOn(target)
        .filter((a) => fracContains(a.frac, pt, tol))
        .reverse();
    },

    within(target, box: FracRect) {
      return marksOn(target).filter((a) => fracEncloses(box, a.frac));
    },

    isStale(a, config) {
      const keys = targetOf(a.target)?.positionDependsOn ?? [];
      return isStaleAgainst(a.seen, config, keys);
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
    }),

    paintedMarks(target) {
      const info = targetOf(target);
      const scene = scenes.get(target);
      if (!info || !scene) return [];
      const draw = drawOptionsFor(info);
      const box = sceneBoxOf(scene);
      return [...scene.renderOrder()].flatMap((id) => {
        const node = scene.get(asNodeId(String(id)));
        if (!node) return [];
        // Read, not fitted: an overview may paint while it renders.
        const pose =
          box && info.content.width > 0 && info.content.height > 0
            ? rescaledPose(node.pose as MarkPose, box, info.content)
            : (node.pose as MarkPose);
        const data = settledMarkData(node.data as AnnotationData, pose, info.content);
        return [{ mark: { pose, data }, style: resolveMarkStyle(data, draw) }];
      });
    },

    async capture(target: string, captureOpts?: CaptureOptions) {
      const info = targetOf(target);
      if (!info) throw new Error(`[labkit] no annotation target called '${target}'`);
      const scene = openScene(target);
      fitMarksToContent(scene, info.content);
      const result = await captureTarget(
        {
          target,
          scene,
          draw: drawOptionsFor(info),
          base: info.base,
          onWarn: (message) => console.warn(`[labkit] capture: ${message}`),
        },
        captureOpts,
      );
      opts.onCapture?.(result);
      return result;
    },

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
