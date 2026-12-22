import {
  contentBoxOf,
  type Scene,
  SceneViewCanvas,
  type SceneViewCanvasProps,
  type SceneViewDrawOne,
  screenToWorld,
  type View,
  viewToTransform,
} from '@weasel-js/core';
import { loupeInnerView } from '@weasel-js/loupe';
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
  /** `useFrameSchedule`'s. Given, a camera passed as a thunk is watched every visible frame while a lens is attached,
   *  and the lenses re-render when it moves. */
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
  const box = contentBoxOf(host);
  const aim = {
    x: (request.reticle.x - box.left) / box.scale.x,
    y: (request.reticle.y - box.top) / box.scale.y,
  };
  const [wx, wy] = screenToWorld(aim.x, aim.y, viewToTransform(outer));
  const { width, height } = request.size;
  return loupeInnerView({ x: wx, y: wy }, outer, { x: 0, y: 0, width, height }, request.factor);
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
    return (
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
  });
  const status = () => (ready() ? true : NO_SCENE);
  if (!onFrame) return { ...source, status };
  let seen: View | null = null;
  // Runs while any lens is attached, whatever the spec holds now: it can turn back into a camera thunk later.
  const follow = () => {
    if (source.cells().size === 0) {
      seen = null;
      return;
    }
    const s = spec();
    if (s && typeof s.view === 'function') {
      const now = s.view();
      if (!seen || !sameView(seen, now)) {
        // A copy: a host can move one view object in place each frame.
        seen = { x: now.x, y: now.y, scale: { x: now.scale.x, y: now.scale.y } };
        source.refresh();
      }
    } else seen = null;
    onFrame(follow);
  };
  return {
    ...source,
    status,
    attach(slot, request) {
      const handle = source.attach(slot, request);
      onFrame(follow);
      return handle;
    },
  };
}
