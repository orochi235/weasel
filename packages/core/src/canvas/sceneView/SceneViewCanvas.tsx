/**
 * `<SceneViewCanvas>` — read-only render of a `Scene` at a given `View` into
 * its own `<canvas>` DOM element. It owns that surface and a renderer context
 * on it, whose API follows `backend` (a WebGPU view holds no WebGL 2 context).
 * It runs no gestures of its own: `input` is for a host that takes the pointer
 * through `canvasRef`.
 *
 * It paints through `useFrameLoop` rather than from React: a render and an
 * override commit both just mark the surface dirty. The mount paint is
 * synchronous, so the first frame the user sees is the scene, and nothing
 * paints while the canvas is off screen or the tab is hidden.
 */
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import type { Ref } from 'react';
import { prefersReducedMotion, relayRef } from '@weasel-js/react';
import { viewToMat3 } from '@weasel-js/geom';
import { useCanvasSurface } from '../backend/useCanvasSurface';
import { cachedCanvasRenderer, type CanvasBackend, type CanvasRendererLease } from '../backend/canvasRenderer';
import { SurfaceCanvas } from '../surface/SurfaceCanvas';
import { useSurfaceSize, type SurfaceSizeProps } from '../surface/useSurfaceSize';
import { sceneViewFrame } from './sceneViewRender';
import { defaultDrawOne, paintBoundsFor } from '../nodeDraw/defaultDrawOne';
import { paintOverrideSources } from '../nodeDraw/paintOverrides';
import { createSceneViewTiles } from './sceneViewTiles';
import { createLodState, type LodState } from '../lod/lodState';
import type { LodOptions } from '../lod/lodWalk';
import { frameTileHost, tileHostOf } from './tileHosts';
import { useTiledAlphas } from './useTiledAlphas';
import type { TileBudgetOptions, TileOptions, WorkerTileOptions } from '../../core/layers/tiles';
import { subscribeToSources, type RedrawSource } from '../../core/layers/render';
import type { RenderSceneToCanvasArgs, SceneViewDrawOne, SceneViewLayers } from './sceneViewRender';
import type { DrawCommand } from '@weasel-js/renderer';
import { normalizeView, type View } from '../../core/viewport/view';
import type { Scene } from '../../core/scene/types';
import type { Animator } from '@weasel-js/animator';
import { WorkerSceneView, type WorkerCanvasHandle } from '../renderWorker/stack/WorkerSceneView';
import type { FollowedClock } from '../renderWorker/page/startSceneRenderWorker';

/** What `<SceneViewCanvas>` takes whether the page or a worker paints it. */
export interface SceneViewCanvasCommon<TData, TLayer extends string, TPose> extends SurfaceSizeProps {
  /** Scene to render. The component subscribes to it and repaints when it
   *  changes. */
  scene: Scene<TData, TLayer, TPose>;
  /** Camera. Applied to scene + `extraCommands` via the renderer's group
   *  transform. */
  view: View;
  /** Optional per-id alpha multiplier, mirroring `<SceneCanvas>`'s scene-slot
   *  `alphaFor`. Pass the same function the main canvas uses to keep a
   *  scoping-dim treatment consistent across both. Defaults to `() => 1`. A
   *  worker view calls it on the page and sends the alphas that changed. */
  alphaFor?: (id: string) => number;
  /** External state the paint reads that the scene does not carry, typically what `alphaFor`
   *  consults, as on `<SceneCanvas redrawOn>`. Each source is subscribed while mounted and
   *  repaints the view when it notifies. Pass the main canvas's sources with its `alphaFor`. */
  redrawOn?: readonly RedrawSource[];
  /** Optional extra commands appended after scene commands, inside the same
   *  view transform — a world-space annotation over the scene. */
  extraCommands?: ReadonlyArray<DrawCommand>;
  /** Hide scene layers in this view only, keyed `scene:<layerId>` as on
   *  `<SceneCanvas>` — pass the main canvas's map to keep the two in step. */
  layerVisibility?: SceneViewLayers['layerVisibility'];
  /** Paint order for this view, keyed as `layerVisibility`. */
  layerOrder?: SceneViewLayers['layerOrder'];
  /** Skip nodes and commands that cannot reach this view — the scene slot's
   *  `cull`. Off by default; worth it when the view shows a small part of a
   *  large scene. */
  cull?: boolean;
  /** Level of detail for the scene's groups, as a `<SceneCanvas>` scene slot's `lod`. Painters with a `ladder`, and
   *  nodes with a `lod`, switch by their size in this view whether or not it is set. */
  lod?: LodOptions;
  /** Device-pixel ratio. Defaults to `window.devicePixelRatio`, read per paint. */
  dpr?: number;
  /** Optional CSS class for the `<canvas>`. Its size is `width` × `height`
   *  unless a rule on this class sizes it. */
  className?: string;
  /** Forwarded ref to the underlying `<canvas>`. Consumers attach their own
   *  pointer listeners or call `toBlob` for snapshots through this. */
  canvasRef?: Ref<HTMLCanvasElement>;
  /** Whether the consumer takes pointer input on the canvas, which keeps touch from the page's own panning and
   *  zoom, as on a kit canvas. Default `false`. */
  input?: boolean;
}

/** The page paints the view: `drawOne` and the props beside it are functions it calls. */
export interface PagePaintedView<TData, TLayer extends string, TPose> {
  /** Per-node draw callback. See `SceneViewDrawOne`. Default `defaultDrawOne`, the registered node
   *  painters `<SceneCanvas>` paints with when it is given none. */
  drawOne?: SceneViewDrawOne<TData, TLayer, TPose>;
  /** Where `drawOne`'s output for a node can reach — the scene slot's
   *  `paintBounds`. Defaults to `defaultPaintBounds` when `drawOne` is
   *  `defaultDrawOne`. */
  paintBounds?: RenderSceneToCanvasArgs<TData, TLayer, TPose>['paintBounds'];
  /** Optional animator, as on `<SceneCanvas>`: the view repaints on its ticks
   *  and paints its `colorOverrides` and `trimOverrides`. Pass the main canvas's
   *  animator so both show the same colors and trims. */
  animator?: Animator;
  /** The GPU API the canvas paints with; see `CanvasBackend`. Read once, when
   *  its first renderer is built. Default the nearest `CanvasBackendProvider`'s,
   *  else `'webgl2'`. */
  backend?: CanvasBackend;
  /** The camera a parallax layer is placed from. Default `view`, as on screen; `null` draws every layer, a
   *  parallax plane included, at its world pose, as an overview of the whole scene does. */
  camera?: View | null;
  /** Scene layers this view keeps as tile pyramids, by layer id, as `<SceneCanvas tiles>`. The tiles are this
   *  view's own, baked by its renderer and freed with it: no two canvases share one.
   *  They hold what `drawOne` painted, so a new `drawOne` bakes them all again: keep it stable across renders,
   *  and give a custom one its `paintBounds`, without which an edit bakes every tile again too. */
  tiles?: Readonly<Partial<Record<TLayer, TileOptions>>>;
  /** What this view's tiled layers share each frame, as `<SceneCanvas tileBudget>`. Each view of a scene has a
   *  budget of its own, so a page of many views gives each fewer `bytes`. */
  tileBudget?: TileBudgetOptions;
  /** The record this view writes of what it drew each node as, for a pick over it (`scenePickSource`'s `lod`) to
   *  agree with. Give each view one of its own. Default one it keeps to itself. */
  lodState?: LodState;
  worker?: undefined;
  workerRef?: undefined;
  workerTimeout?: undefined;
  clock?: undefined;
}

/** A worker paints the view into this canvas, handed to it with `transferControlToOffscreen`:
 *  the page sends it only what changed in the scene. */
export interface WorkerPaintedView<TLayer extends string = string> {
  /** Scene layers the worker keeps as tile pyramids, by layer id, baked by its own renderer a few a frame. Data
   *  only: its copy of the scene says where they reach and what changed. */
  tiles?: Readonly<Partial<Record<TLayer, WorkerTileOptions>>>;
  /** What those layers share each frame, as `<SceneCanvas tileBudget>`. */
  tileBudget?: TileBudgetOptions;
  /** Start the worker, whose module calls `serveSceneRender` from `@weasel-js/core/render-worker`
   *  — `() => new Worker(new URL('./render.worker.ts', import.meta.url), { type: 'module' })`.
   *  Called once per mount; the worker is stopped on unmount. A function cannot cross to a
   *  worker, so what paints a node (`drawOne`, the node shapes, fonts and shaders it needs)
   *  is the worker module's to set up. So is an animation: the worker runs its own animator,
   *  and the page plays its programs through `workerRef`, so `animator` does not apply. */
  worker: () => Worker;
  /** Reads what the worker's canvas shows, in place of `toBlob` on the canvas, and reaches the
   *  worker's animator, which plays the programs the worker module registered by key. Its
   *  `status` says when the worker has failed, and `restart` starts a new one. */
  workerRef?: Ref<WorkerCanvasHandle>;
  /** Milliseconds a frame, snapshot or id read waits for the worker before it settles as missing;
   *  a worker silent for twice this fails as `unresponsive`. Default 10 000; `Infinity` waits. */
  workerTimeout?: number;
  /** A page clock the worker's animator follows: its pause, rate and seeks reach the
   *  animations. Without one they run on the page's frame times. */
  clock?: FollowedClock;
  drawOne?: undefined;
  paintBounds?: undefined;
  animator?: undefined;
  /** A worker's canvas paints with WebGL 2. */
  backend?: undefined;
  /** A worker places parallax layers from `view`. */
  camera?: undefined;
  /** The worker keeps the record: `workerRef`'s `lodSkips` reads it. */
  lodState?: undefined;
}

/** Props for `<SceneViewCanvas>`. */
export type SceneViewCanvasProps<TData, TLayer extends string, TPose> = SceneViewCanvasCommon<TData, TLayer, TPose>
  & (PagePaintedView<TData, TLayer, TPose> | WorkerPaintedView<TLayer>);

function PageSceneView<TData, TLayer extends string, TPose>(
  props: SceneViewCanvasCommon<TData, TLayer, TPose> & PagePaintedView<TData, TLayer, TPose>,
) {
  const {
    scene, drawOne = defaultDrawOne, extraCommands, alphaFor, layerVisibility, layerOrder,
    animator, className, canvasRef, cull, paintBounds, dpr, tileBudget, lod,
  } = props;
  const tiles = props.tiles as Readonly<Record<string, TileOptions>> | undefined;
  const view = normalizeView(props.view);

  // Subscribe to scene version. The snapshot value isn't used directly —
  // we only need React to re-render the component when the scene mutates.
  useSyncExternalStore(scene.subscribe, scene.getVersion, scene.getVersion);

  const localRef = useRef<HTMLCanvasElement | null>(null);

  const setCanvasRef = useCallback((el: HTMLCanvasElement | null) => {
    localRef.current = el;
    return relayRef(canvasRef, el, () => { localRef.current = null; });
  }, [canvasRef]);
  const { width, height } = useSurfaceSize(props, localRef);

  const [viewTiles] = useState(createSceneViewTiles);
  const [ownLodState] = useState(createLodState);
  const lodState = props.lodState ?? ownLodState;
  useTiledAlphas(scene, alphaFor, props.redrawOn, tiles ? viewTiles.repaint : undefined);

  const paint = (lease: CanvasRendererLease, paintAgain: () => void): boolean => {
    const canvas = localRef.current;
    if (!canvas || width === 0 || height === 0) return false;
    const size = { width, height, dpr };
    const renderer = tiles ? lease.bind(canvas, size) : null;
    if (tiles && !renderer) return false;
    const host = renderer ? frameTileHost(renderer, Object.values(tiles!).map((t) => ({ tiles: t })), tileBudget) : undefined;
    let commands: DrawCommand[];
    try {
      commands = sceneViewFrame({
        scene,
        view,
        width,
        height,
        drawOne,
        extraCommands: extraCommands as DrawCommand[] | undefined,
        alphaFor,
        layerVisibility,
        layerOrder,
        overrides: animator,
        cull,
        paintBounds,
        dpr,
        camera: props.camera,
        lod: { state: lodState, clock: { now: performance.now(), reducedMotion: prefersReducedMotion }, ...(lod ? { options: lod } : {}) },
        ...(host ? { tiled: viewTiles.frame(host, tiles!, { scene, drawOne, paintBounds: paintBounds ?? paintBoundsFor(drawOne), alphaFor, overrides: animator, camera: props.camera, ...(lod ? { lod } : {}) }) } : {}),
      });
    } catch (e) {
      // The retry bakes with a whole budget, and the layers this build never reached keep their tiles.
      host?.abandonFrame?.();
      throw e;
    }
    if (lodState.fading?.()) paintAgain();
    if (renderer) {
      host?.endFrame();
      renderer.render(commands, viewToMat3(view));
      if (host?.owesFrame()) paintAgain();
      return true;
    }
    const painted = lease.paint(canvas, commands, view, size);
    // A view that stopped tiling frees what it held.
    const bound = painted && cachedCanvasRenderer(canvas);
    if (bound) tileHostOf(bound)?.endFrame();
    return painted;
  };
  const { requestRedraw } = useCanvasSurface(paint, {
    target: localRef, onCommit: 'paint', size: { width, height }, dpr, backend: props.backend, redrawOn: props.redrawOn,
  });

  // Override writes never bump the scene version, so the version subscription
  // above cannot see them.
  useEffect(() => scene.overrides.subscribe(requestRedraw), [scene, requestRedraw]);
  useEffect(() => scene.scroll?.subscribe(requestRedraw), [scene, requestRedraw]);
  useEffect(() => animator?.onTick(requestRedraw), [animator, requestRedraw]);
  useEffect(() => subscribeToSources(paintOverrideSources(animator))(requestRedraw), [animator, requestRedraw]);

  return (
    <SurfaceCanvas
      ref={setCanvasRef}
      width={props.width}
      height={props.height}
      className={className}
      input={props.input}
    />
  );
}

/**
 * Read-only scene view. It runs no gestures and attaches no event listeners;
 * a host that takes the pointer attaches its own through `canvasRef` and sets
 * `input`. `canvasRef` is a plain prop because
 * `forwardRef` erases the component's generics. `width` and `height` are CSS
 * pixels and size the drawing buffer; a `className` rule that sizes the
 * element stretches that buffer to fit. Given neither, it fills its parent.
 */
export function SceneViewCanvas<TData, TLayer extends string, TPose>(
  props: SceneViewCanvasProps<TData, TLayer, TPose>,
) {
  return props.worker ? <WorkerSceneView {...props} worker={props.worker} /> : <PageSceneView {...props} />;
}
