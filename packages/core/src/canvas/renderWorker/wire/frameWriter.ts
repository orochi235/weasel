/**
 * What a frame message carries: each input the worker has not yet been sent, and the scene's
 * changes since the last frame.
 */
import { sameList } from '@weasel-js/registry';
import { resolveDpr } from '../../backend/canvasRenderer';
import type { ToWorker } from './protocol';
import { createSceneDiff } from '../page/sceneDiff';
import { wireOverrides, wireProposed, wireScroll } from '../worker/sceneMirror';
import type { SceneRenderInputs } from '../page/startSceneRenderWorker';
import type { AnyScene } from 'core/scene/anyScene';
import { defaultTileFadeMs } from 'core/layers/tiles';
import { prefersReducedMotion } from '@weasel-js/react';

/** A frame message but for its `id`, which the client gives it as it sends it. */
export type FrameMessage = Omit<Extract<ToWorker, { type: 'frame' }>, 'id'>;
export interface FrameWriter {
  /** The next frame for `inputs`. */
  write(inputs: SceneRenderInputs<unknown, string, unknown>): FrameMessage;
  /** Send the scene whole next frame, as for a new scene. */
  forgetScene(): void;
  /** Reset the worker to a different scene and return its epoch. */
  replaceScene(): number;
  /** Send the pose overrides next frame. */
  overridesChanged(): void;
  /** The last frame written never reached the worker: send everything next frame. */
  lost(): void;
}

/** Each node whose alpha differs from what `sent` holds, updating `sent` to match. */
function alphaChanges(scene: AnyScene, alphaFor: ((id: string) => number) | undefined, sent: Map<string, number>): [string, number][] {
  const out: [string, number][] = [];
  const proposed = new Set(scene.overrides.proposed().map((p) => p.id));
  const read = (id: string): void => {
    const a = alphaFor ? alphaFor(id) : 1;
    if ((sent.get(id) ?? 1) === a) return;
    out.push([id, a]);
    if (a === 1) sent.delete(id);
    else sent.set(id, a);
  };
  for (const id of scene.nodes.keys()) read(id);
  for (const id of proposed) read(id);
  for (const id of sent.keys()) {
    if (scene.nodes.has(id as never) || proposed.has(id)) continue;
    // The worker's entry outlives the node, and would dim a node put back under its id.
    out.push([id, 1]);
    sent.delete(id);
  }
  return out;
}

/** `tiles` with the fade the page's reader wants: a worker cannot ask for `prefers-reduced-motion`. */
function wireTiles(tiles: NonNullable<SceneRenderInputs<unknown, string, unknown>['tiles']>): NonNullable<FrameMessage['tiles']> {
  const fadeMs = defaultTileFadeMs();
  return Object.fromEntries(Object.entries(tiles).flatMap(([id, t]) => (t ? [[id, { ...t, fadeMs: t.fadeMs ?? fadeMs }]] : [])));
}

/** Whether the scene holds any pose override, or proposes any node. */
function overridden(scene: AnyScene): boolean {
  if (scene.overrides.proposed().length > 0) return true;
  for (const _ of scene.overrides.ids()) return true;
  return false;
}

const NO_SELECTION: readonly string[] = [];

export function createFrameWriter(): FrameWriter {
  const sent: Partial<Record<'view' | 'layers' | 'cull' | 'lod' | 'reducedMotion' | 'tiles' | 'tileBudget' | 'extra' | 'size', unknown>> = {};
  /** The ghosts the worker holds, by value: none until told, and not known once a frame may have been lost. */
  let ghostsHeld: string | undefined = 'null';
  let selectedHeld: readonly string[] | undefined = NO_SELECTION;
  const diff = createSceneDiff();
  let sceneVersion = -1;
  let sceneEpoch = 0;
  let overridesDirty = true;
  let scrollAt = -1;
  /** Whether this worker has been told of reduced motion. */
  let told = false;
  /** The alpha last sent per node, holding only those `alphaFor` dims. */
  const alphas = new Map<string, number>();
  const changed = (key: keyof typeof sent, value: unknown): boolean => {
    if (Object.hasOwn(sent, key) && sent[key] === value) return false;
    sent[key] = value;
    return true;
  };
  const lost = () => {
    ghostsHeld = undefined;
    selectedHeld = undefined;
    forgetScene();
    for (const key of Object.keys(sent) as (keyof typeof sent)[]) delete sent[key];
  };
  const forgetScene = () => {
    diff.forget();
    sceneVersion = -1;
    overridesDirty = true;
    scrollAt = -1;
    alphas.clear();
  };
  return {
    forgetScene,
    replaceScene() {
      forgetScene();
      return ++sceneEpoch;
    },
    lost,
    overridesChanged() { overridesDirty = true; },
    write(inputs) {
      // The diff and the alphas record what this frame sends as they are taken; if consumer code
      // throws before the message is whole, none of it was sent.
      try {
        return compose(inputs);
      } catch (e) {
        lost();
        throw e;
      }
    },
  };
  function compose(inputs: SceneRenderInputs<unknown, string, unknown>): FrameMessage {
    const { view, width, height, layerVisibility, layerOrder, cull, lod, tiles, tileBudget, extraCommands } = inputs;
    const scene = inputs.scene as AnyScene;
    const msg: FrameMessage = { type: 'frame' };
    const version = scene.getContentVersion();
    let delta: ReturnType<typeof diff.next> = null;
    if (version !== sceneVersion) {
      delta = diff.next(scene);
      sceneVersion = version;
      if (delta) msg.scene = delta;
      // The worker's scene drops its alphas, overrides and scroll offsets on a reset, so a
      // reset sends them all again.
      if (delta?.reset) {
        alphas.clear();
        if (sceneEpoch > 0) msg.sceneEpoch = sceneEpoch;
      }
    }
    // What crosses of an override reads the node: its shown data is a function of the stored
    // data, and one for a node not yet added does not cross at all.
    if (overridesDirty || delta?.reset || (delta && overridden(scene))) {
      overridesDirty = false;
      msg.overrides = wireOverrides(scene);
      const proposed = wireProposed(scene);
      if (proposed.length > 0) msg.proposed = proposed;
    }
    if (scene.scroll.getGeneration() !== scrollAt || delta?.reset) {
      scrollAt = scene.scroll.getGeneration();
      msg.scroll = wireScroll(scene);
    }
    const alpha = alphaChanges(scene, inputs.alphaFor, alphas);
    if (alpha.length > 0) msg.alpha = alpha;
    // By value: a page may move the camera by writing to the view object it passed before.
    if (changed('view', `${view.x},${view.y},${view.scale.x},${view.scale.y}`)) {
      msg.view = { x: view.x, y: view.y, scale: { x: view.scale.x, y: view.scale.y } };
    }
    const dpr = resolveDpr(inputs.dpr);
    if (changed('size', `${width}x${height}@${dpr}`)) msg.size = { width, height, dpr };
    if (changed('layers', `${JSON.stringify(layerVisibility ?? null)}|${JSON.stringify(layerOrder ?? null)}`)) {
      msg.layers = { layerVisibility, layerOrder };
    }
    if (changed('cull', cull === true)) msg.cull = cull === true;
    if (changed('lod', JSON.stringify(lod ?? null))) msg.lod = lod ?? null;
    const selected = inputs.selected ?? NO_SELECTION;
    if (!selectedHeld || !sameList(selected, selectedHeld)) {
      msg.selected = selectedHeld = selected.slice();
    }
    const reduced = prefersReducedMotion();
    // False until told otherwise.
    if (changed('reducedMotion', reduced) && (reduced || told)) msg.reducedMotion = reduced;
    told ||= reduced;
    const tiled = tiles ? wireTiles(tiles) : null;
    if (changed('tiles', JSON.stringify(tiled))) msg.tiles = tiled;
    if (changed('tileBudget', JSON.stringify(tileBudget ?? null))) msg.tileBudget = tileBudget ?? null;
    if (inputs.timed) msg.timed = true;
    if (changed('extra', extraCommands)) msg.extraCommands = extraCommands ? [...extraCommands] : null;
    const ghosts = inputs.ghosts && inputs.ghosts.length > 0 ? inputs.ghosts.map(([id, a]): [string, number] => [id, a]) : null;
    const ghostsKey = JSON.stringify(ghosts);
    if (ghostsKey !== ghostsHeld) {
      ghostsHeld = ghostsKey;
      msg.ghosts = ghosts;
    }
    return msg;
  }
}
