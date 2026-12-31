import {
  type Scene,
  SceneCanvas,
  type SceneCanvasApi,
  type SceneCanvasProps,
} from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import { relayRef, useLatest } from '@weasel-js/react';
import {
  type ForwardedRef,
  forwardRef,
  type ReactElement,
  type Ref,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { RulersOption } from '../rulers/types';
import { useTrialHistory } from '../trial/trialHistory';
import { useTrialTitle } from '../trial/trialTitle';
import { editStampsOf, sceneTrialHistory, stampSceneEdits } from './sceneTrialHistory';
import { useSceneCamera } from './useSceneCamera';
import { useSceneRulers } from './useSceneRulers';
import { type TrialToolSlot, useSceneToolSlot } from './useSceneToolSlot';
import { useTrialSceneReset } from './useTrialSceneReset';

/** Props for {@link TrialSceneCanvas}: a `<SceneCanvas>`'s, sized by the trial. */
// Distributed, since an `Omit` of the page-or-worker union would merge its two branches.
export type TrialSceneCanvasProps<TData, TLayer extends string, TPose> = (SceneCanvasProps<
  TData,
  TLayer,
  TPose
> extends infer P
  ? P extends unknown
    ? Omit<P, 'width' | 'height' | 'scene'>
    : never
  : never) & {
  /** A live scene — `useTrialScene`'s, usually. */
  scene: Scene<TData, TLayer, TPose>;
  /** The trial it is mounted in, as `render` is handed it. */
  trial: TrialToolSlot;
  /** Whether the trial's Undo and Redo step the scene's history. Default
   *  `true`; the buttons appear unless the instrument declares `undo: false`. */
  history?: boolean;
  /** Rulers along the canvas and the guides dragged off them, offered to the trial as a `canvas`'s are: its Guides
   *  menu turns them on. Placing, moving and removing a guide is a step of the scene's history. */
  rulers?: RulersOption;
};

function TrialSceneCanvasInner<TData, TLayer extends string, TPose>(
  {
    scene,
    trial,
    history = true,
    rulers,
    onToolsCreated,
    ...rest
  }: TrialSceneCanvasProps<TData, TLayer, TPose>,
  ref: ForwardedRef<SceneCanvasApi>,
) {
  const stamps = editStampsOf(scene);
  useEffect(() => stampSceneEdits(scene, stamps), [scene, stamps]);
  useTrialHistory(
    useMemo(() => (history ? sceneTrialHistory(scene, stamps) : null), [history, scene, stamps]),
  );
  const toolsReported = useSceneToolSlot(trial, onToolsCreated, rest.defaultActiveTool);
  const title = useTrialTitle();
  const api = useRef<SceneCanvasApi | null>(null);
  const host = useRef<HTMLDivElement | null>(null);
  // A controlled view with no one to hear a change ignores every write, the lab's zoom's included.
  const camera = rest as { view?: unknown; onViewChange?: unknown };
  useSceneCamera(
    api,
    host,
    rest.viewport?.zoom,
    camera.view !== undefined && camera.onViewChange === undefined,
  );
  // How the canvas opened, which a Reset returns it to: the path it opened (read once, as the canvas reads it) and
  // the view it opened on, taken as its handle attaches, before any input. With no path, a host may own what is open,
  // so it is left alone; with a controlled view the host decides the camera.
  const [openingPath] = useState(() => rest.defaultPathEdit);
  const openingView = useRef<View | null>(null);
  const ownsCamera = useLatest(camera.view === undefined);
  useTrialSceneReset(scene, () => {
    const canvas = api.current;
    if (!canvas) return;
    if (openingPath) canvas.setPathEdit(openingPath);
    if (!ownsCamera.current || !openingView.current) return;
    canvas.stopViewAnimation();
    canvas.setView(openingView.current);
  });
  const guided = useSceneRulers(rulers, rest);
  // The rulers add one layer, entry and source to what was given, so the props keep the branch they were in.
  const props = {
    ...rest,
    ambient: guided.ambient,
    layers: guided.layers,
    snap: guided.snap,
    layerOrder: guided.layerOrder,
  } as typeof rest;
  const both = useCallback(
    (v: SceneCanvasApi | null) => {
      api.current = v;
      if (v && !openingView.current) openingView.current = v.getView();
      return relayRef(ref, v, () => {
        api.current = null;
      });
    },
    [ref],
  );
  return (
    <div className="lk-trial-scene" ref={host}>
      <SceneCanvas
        aria-label={title ?? undefined}
        {...props}
        ref={both}
        scene={scene}
        onToolsCreated={toolsReported}
      />
      {guided.chrome}
    </div>
  );
}

/**
 * A `<SceneCanvas>` that fills an instrument's trial and takes part in it: the
 * trial's tool slot and the canvas's active tool are one value, and the
 * trial's Undo and Redo — buttons and Mod+Z alike — step the scene's history.
 *
 * Render it from an instrument that declares no `canvas` or `stage`: the scene
 * then owns every pointer, wheel and key gesture over it, its own pan and zoom
 * included, and its view is the trial's camera, which the lab's zoom drives. The trial already mounts
 * the kit's providers isolated from the trial beside it, so it needs no
 * `<WeaselProvider>` of its own.
 */
export const TrialSceneCanvas = forwardRef(TrialSceneCanvasInner) as <
  TData,
  TLayer extends string,
  TPose,
>(
  props: TrialSceneCanvasProps<TData, TLayer, TPose> & { ref?: Ref<SceneCanvasApi> },
) => ReactElement;
