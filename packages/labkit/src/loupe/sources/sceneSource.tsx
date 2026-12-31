import {
  type Scene,
  SceneViewCanvas,
  type SceneViewCanvasProps,
  type SceneViewDrawOne,
  screenToWorld,
  viewToTransform,
} from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import { loupeInnerView } from '@weasel-js/loupe';
import { lensAimIn, mirrorTransform } from './lensAim';
import type { LensSourceRequest } from './lensSource';
import { createRenderSource, type RenderSource } from './renderSource';

/** A `@weasel-js/core` scene to magnify: what a lens over a host with no `<CanvasStack>` of its own re-renders. */
export interface SceneViewSource<TData, TLayer extends string, TPose> {
  scene: Scene<TData, TLayer, TPose>;
  /** The board's own current camera. A thunk is read fresh at every render, as a host's camera moves outside
   *  React — the same contract `CameraHeldViewProps.view` uses elsewhere in core. */
  view: View | (() => View);
  drawOne: SceneViewDrawOne<TData, TLayer, TPose>;
  extraCommands?: SceneViewCanvasProps<TData, TLayer, TPose>['extraCommands'];
  paintBounds?: SceneViewCanvasProps<TData, TLayer, TPose>['paintBounds'];
}

/** Options for {@link createSceneSource}. */
export interface SceneSourceOptions<TData, TLayer extends string, TPose> {
  /** The scene, read live; null while there is none. */
  spec: () => SceneViewSource<TData, TLayer, TPose> | null;
  /** The element the scene is drawn in, which a reticle is measured against. */
  host: () => HTMLElement | null;
  /** A frame scheduler that keeps attached lenses in sync with the current scene and camera. */
  onFrame?: (run: () => void) => void;
}

/** Why a scene source cannot answer: its `spec` has no scene yet. */
export const NO_SCENE = 'no scene to render';

const viewOf = (view: View | (() => View)): View => (typeof view === 'function' ? view() : view);

const sameView = (a: View, b: View): boolean =>
  a.x === b.x && a.y === b.y && a.scale.x === b.scale.x && a.scale.y === b.scale.y;

/** The zoomed camera a lens of `request` shows `outer` through, centered on the reticle's world point. */
export function sceneLensView<C>(
  outer: View,
  host: HTMLElement,
  request: LensSourceRequest<C>,
): View {
  const { aim, factor } = lensAimIn(host, request);
  const [wx, wy] = screenToWorld(aim.x, aim.y, viewToTransform(outer));
  const { width, height } = request.size;
  const scale = { x: outer.scale.x * factor.x, y: outer.scale.y * factor.y };
  return loupeInnerView({ x: wx, y: wy }, { ...outer, scale }, { x: 0, y: 0, width, height }, 1);
}

/**
 * A Live source over a bare `@weasel-js/core` scene: each lens re-renders the scene's own layers through a second,
 * zoomed `View` into a `<canvas>` of its own, so it stays sharp at any factor. It renders through
 * `<RenderSourcePortals>`, which its owner mounts.
 */
export function createSceneSource<C, TData, TLayer extends string, TPose>({
  spec,
  host,
  onFrame,
}: SceneSourceOptions<TData, TLayer, TPose>): RenderSource<C> {
  const ready = () => {
    const s = spec();
    const el = host();
    return s && el ? { s, el } : null;
  };
  const source = createRenderSource<C>((request) => {
    const current = ready();
    if (!current) return null;
    const { s, el } = current;
    const { width, height } = request.size;
    const flip = mirrorTransform(lensAimIn(el, request).mirrored);
    const lens = (
      <SceneViewCanvas
        scene={s.scene}
        view={sceneLensView(viewOf(s.view), el, request)}
        drawOne={s.drawOne}
        extraCommands={s.extraCommands}
        paintBounds={s.paintBounds}
        width={width}
        height={height}
        dpr={request.dpr}
        className="lk-loupe__canvas"
      />
    );
    return flip ? <div style={{ width, height, transform: flip }}>{lens}</div> : lens;
  });
  const status = () => (ready() ? true : NO_SCENE);
  if (!onFrame) return { ...source, status };
  let seen: { view: View; el: HTMLElement; scene: Scene<TData, TLayer, TPose> } | null | undefined;
  let pending = false;
  const schedule = () => {
    if (pending) return;
    pending = true;
    onFrame(follow);
  };
  // Runs while any lens is attached, whatever the spec holds now: it can turn back into a camera thunk later.
  const follow = () => {
    pending = false;
    if (source.cells().size === 0) {
      seen = undefined;
      return;
    }
    const current = ready();
    if (current) {
      const { s, el } = current;
      const now = viewOf(s.view);
      if (!seen || seen.el !== el || seen.scene !== s.scene || !sameView(seen.view, now)) {
        seen = { el, scene: s.scene, view: { x: now.x, y: now.y, scale: { ...now.scale } } };
        source.refresh();
      }
    } else if (seen !== null) {
      seen = null;
      source.refresh();
    }
    schedule();
  };
  return {
    ...source,
    status,
    attach(slot, request) {
      const handle = source.attach(slot, request);
      schedule();
      return handle;
    },
  };
}
