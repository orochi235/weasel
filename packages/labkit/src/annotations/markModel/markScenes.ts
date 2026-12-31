import {
  createScene,
  loadScene,
  nodeShapesOf,
  type Scene,
  type SerializedScene,
} from '@weasel-js/core';
import { ownAt } from '../../config/path';
import { POINT_MARK_SHAPE } from '../export/paint';
import { type MarkHistory, restoreSceneHistory } from '../records/history';
import type { AnnotationData } from '../types';
import type { WorldRect } from './frac';
import { fitMarksToContent } from './markContent';

/** A mark's box in its target's world. Matches weasel's default `RectPose`. */
export type MarkPose = WorldRect;

/** The scene one target's marks live in. */
export type MarkScene = Scene<AnnotationData, 'marks', MarkPose>;

/** A mark scene: one layer, because marks do not stack in tiers. */
export function createMarkScene(): MarkScene {
  return createScene<AnnotationData, 'marks', MarkPose>({ systemLayers: [{ id: 'marks' }] });
}

/** A copy of `scene` that no later edit to it reaches: its marks, its document values (the content box its poses are
 *  in among them) and its shapes, without its history. What an export draws, so the marks it shows are the ones
 *  there when it was asked for, however long its base takes. */
export function detachedMarkScene(scene: MarkScene): MarkScene {
  const copy = loadScene<AnnotationData, 'marks', MarkPose>(scene.toJSON(), {});
  nodeShapesOf(copy).register(POINT_MARK_SHAPE, { priority: 'high' });
  return copy;
}

/** What `createMarkScenes` reads. Fixed for the store's life. */
export interface MarkScenesOptions {
  /** Serialized scenes from a previous `toJSON`, keyed by target. */
  restore?: Readonly<Record<string, unknown>>;
  /** The undo history the same `toJSON` wrote beside them. */
  historyJSON?: unknown;
  /** The ordering every scene opened here joins. */
  history: MarkHistory;
  /** A target's content box, which a scene's marks are fitted to when it opens. */
  contentOf: (target: string) => { width: number; height: number };
  /** Whether selecting in one target clears the others. Read at each change. */
  exclusive: () => boolean;
  /** Tells subscribers something changed. */
  notify: () => void;
}

/** One scene per target, opened on first ask, with their change notices merged. */
export interface MarkScenes {
  readonly scenes: ReadonlyMap<string, MarkScene>;
  openScene(target: string): MarkScene;
  /** Runs `fn`, telling subscribers about the scene changes it made as one
   *  notice once the outermost hold ends. */
  hold(fn: () => void): void;
}

/**
 * The store's scenes and the one channel their changes reach subscribers on.
 * A click that selects in one target and so clears another, or a selection
 * spanning several, is one notice with the final answer.
 */
export function createMarkScenes(opts: MarkScenesOptions): MarkScenes {
  const { restore, history, contentOf, exclusive, notify } = opts;
  const scenes = new Map<string, MarkScene>();

  let holding = 0;
  let heldDirty = false;
  const hold = (fn: () => void): void => {
    holding += 1;
    try {
      fn();
    } finally {
      holding -= 1;
      // In here too: a change `fn` made before it threw is still made.
      if (holding === 0 && heldDirty) {
        heldDirty = false;
        notify();
      }
    }
  };

  /** Each scene's selection as last seen, to tell a selection change from any
   *  other change arriving on the same channel. */
  const lastSelection = new Map<string, string>();
  const selectionKey = (scene: MarkScene): string =>
    JSON.stringify(scene.getSelection().map(String));

  const clearOthers = (keep: string): void => {
    for (const [target, scene] of scenes) {
      if (target !== keep && scene.getSelection().length > 0) scene.setSelection([]);
    }
  };

  const onChange = (target: string, scene: MarkScene): void => {
    history.observe(target, scene);
    const selected = selectionKey(scene);
    const newlySelected = selected !== '[]' && selected !== lastSelection.get(target);
    lastSelection.set(target, selected);
    if (holding > 0) {
      heldDirty = true;
      return;
    }
    if (newlySelected && exclusive()) {
      hold(() => {
        heldDirty = true;
        clearOthers(target);
      });
    } else {
      notify();
    }
  };

  const openScene = (target: string): MarkScene => {
    const known = scenes.get(target);
    if (known) return known;
    const raw = restore ? ownAt(restore, target) : undefined;
    const scene = raw
      ? loadScene<AnnotationData, 'marks', MarkPose>(
          raw as SerializedScene<AnnotationData, 'marks', MarkPose>,
          {},
        )
      : createMarkScene();
    if (raw) restoreSceneHistory(scene, target, opts.historyJSON);
    // Before anything listens: what it changes is the units the marks are held in, not the marks.
    fitMarksToContent(scene, contentOf(target));
    // In this scene's own shapes, so another scene's point-shaped nodes keep their own painter.
    nodeShapesOf(scene).register(POINT_MARK_SHAPE, { priority: 'high' });
    scenes.set(target, scene);
    history.track(target, scene);
    lastSelection.set(target, selectionKey(scene));
    scene.subscribe(() => onChange(target, scene));
    return scene;
  };

  // Restored scenes are materialized up front: the store reads `scenes`, and a
  // mark that only appears once its pane asks for its scene is a mark a sidebar
  // cannot list.
  for (const target of Object.keys(restore ?? {})) openScene(target);

  return { scenes, openScene, hold };
}
