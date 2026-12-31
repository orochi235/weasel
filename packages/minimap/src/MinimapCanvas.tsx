import { useCallback, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { Ref, RefObject } from 'react';
import { ActionsProvider, ActiveToolContextProvider, DepRegistryProvider } from '@weasel-js/routing/react';
import { relayRef } from '@weasel-js/react';
import { PointerProviderIfRoot, useDeviceProfile, usePublishPointer } from '@weasel-js/core';
import { usePointerPosition, useElementSize } from '@weasel-js/routing/react';
import { useMinimapInput } from './useMinimapInput';
import { createLinkedCursorLayer } from './layers';
import type { SurfaceSizeProps, ZoomClampOptions } from '@weasel-js/core';
import { SceneViewCanvas } from '@weasel-js/core';
import { computeIndicatorCommand } from './minimapMath';
import { useFitView } from './useFitView';
import { detachedMarkerCommands, detachedMarkerOutlines, sameMarkerOutlines, type DetachedMinimapMarker } from './markers';
import type { IndicatorStyle, MinimapFit } from './minimapMath';
import type { SceneViewDrawOne, SceneViewLayers } from '@weasel-js/core';
import type { DrawCommand } from '@weasel-js/renderer';
import { normalizeView } from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import type { Scene } from '@weasel-js/core';
import type { PoseDescriptor } from '@weasel-js/core';
import type { Animator } from '@weasel-js/animator';
import { AUTO_POSE_DESCRIPTOR } from '@weasel-js/core';
import { CHROME_COLORS, chromeColorOf, resolveChromeColor, accentColorOf, FALLBACK_ACCENT, watchThemeOf } from '@weasel-js/core';

/** Props for `<MinimapCanvas>`. */
export interface MinimapCanvasProps<TData, TLayer extends string, TPose> extends SurfaceSizeProps {
  /** Same scene the main canvas is rendering. */
  scene: Scene<TData, TLayer, TPose>;
  /** Main canvas's view — used to position the visible-window indicator and
   *  to preserve `scale` when the minimap recenters. */
  mainView: View;
  /** Main canvas's CSS-pixel dims. Used to compute the visible-window rect
   *  and the recenter offset. */
  mainViewDims: { width: number; height: number };
  /** Setter for the main view, called with the whole next `View`: on a press (recenter) and during a drag (continuous
   *  recenter), keeping `mainView`'s `scale` with `(x, y)` shifted so the pointer's world point lands at the main
   *  canvas's center; and on a wheel or pinch under `zoom`, with a new `scale` and the `(x, y)` that keeps the point
   *  under the cursor or between the fingers in place. Apply all three fields. */
  onMainViewChange: (next: View) => void;
  /** Consumer's draw callback. Applied through the derived fit view; same
   *  signature as `<SceneCanvas>`'s scene-slot `drawOne` so the consumer
   *  can reuse it, or pass a simplified one (just colored AABBs). Default
   *  `defaultDrawOne`, which `<SceneCanvas>` also paints with when given none. */
  drawOne?: SceneViewDrawOne<TData, TLayer, TPose>;
  /** Fit policy. Defaults to `"scene"` (AABB union of leaf poses). See
   *  `MinimapFit` for the full shape.
   *
   *  `"scene"` frames **document** poses, not `scene.overrides` — a node
   *  moved by an override paints where the override puts it, outside the
   *  frame if it goes there, rather than making the whole minimap rescale on
   *  every frame of a drag or a settle. `"live"` frames the overrides, and
   *  scrolled containers' content where the scroll shows it, too. */
  fit?: MinimapFit<TData, TLayer, TPose>;
  /** How to read poses. Default `AUTO_POSE_DESCRIPTOR`. */
  poseDescriptor?: PoseDescriptor<TPose>;
  /** Optional per-id alpha multiplier, mirroring `<SceneCanvas>`'s scene-slot
   *  `alphaFor`. Pass the same function the main canvas uses so a
   *  scoping-dim treatment shows up in the minimap too. */
  alphaFor?: (id: string) => number;
  /** Hide scene layers in the minimap, keyed `scene:<layerId>` as on
   *  `<SceneCanvas>` — pass the main canvas's map so both show the same set.
   *  The `"scene"` and `"live"` fits leave out what it hides. */
  layerVisibility?: SceneViewLayers['layerVisibility'];
  /** Paint order for the minimap, keyed as `layerVisibility`. */
  layerOrder?: SceneViewLayers['layerOrder'];
  /** Optional animator: the minimap repaints on its ticks and paints its
   *  `colorOverrides` and `trimOverrides`. Pass the main canvas's animator so
   *  both show the same colors and trims. */
  animator?: Animator;
  /** Visual tuning of the indicator stroke. */
  indicatorStyle?: IndicatorStyle;
  /** Other views to outline, each dragged by its own outline, as `createMinimapContribution`'s `markers`. The
   *  indicator already shows `mainView`. */
  markers?: readonly DetachedMinimapMarker[];
  /** CSS class for the canvas. Its size is `width` × `height` unless a rule
   *  on this class sizes it. Given neither, the minimap fills its parent and
   *  fits the scene to the box it measures, again on every resize. */
  className?: string;
  /** Forwarded ref to the underlying `<canvas>`. */
  canvasRef?: Ref<HTMLCanvasElement>;
  /** The view id this minimap publishes its pointer under. Default
   *  `'minimap'`. */
  id?: string;
  /** The wheel, a trackpad pinch and a two-finger touch pinch over the
   *  minimap zoom the main view about the world point under the cursor or
   *  between the fingers, which keeps its place in the main view. Default
   *  `true`, clamped to the kit's default zoom limits; pass the main view's own
   *  `{ min, max }` when it zooms further, or `false` to bind none of them and
   *  leave the wheel to the page. */
  zoom?: boolean | ZoomClampOptions;
}

const NO_ELEMENT: RefObject<HTMLElement | null> = { current: null };
const NO_MARKERS: readonly DetachedMinimapMarker[] = [];
const NO_OUTLINES: ReturnType<typeof detachedMarkerOutlines> = [];
const BEFORE_PAINT = { beforePaint: true };

function MinimapCanvasInner<TData, TLayer extends string, TPose>(
  props: MinimapCanvasProps<TData, TLayer, TPose>,
) {
  const {
    scene,
    mainView: mainViewProp,
    mainViewDims,
    onMainViewChange,
    drawOne,
    alphaFor,
    layerVisibility,
    layerOrder,
    animator,
    fit = 'scene',
    poseDescriptor,
    indicatorStyle,
    className,
    canvasRef,
    id = 'minimap',
    onResize,
    zoom = true,
    markers = NO_MARKERS,
  } = props;
  const localCanvasRef = useRef<HTMLCanvasElement | null>(null);
  // Measured as `<SceneViewCanvas>` measures it, in the resize callback, so the frame that paints a new size
  // paints it through the fit for that size.
  const fills = props.width === undefined || props.height === undefined;
  const measured = useElementSize(fills ? localCanvasRef : NO_ELEMENT, BEFORE_PAINT);
  const width = props.width ?? measured.width;
  const height = props.height ?? measured.height;
  const mainView = normalizeView(mainViewProp);

  const descriptor = (poseDescriptor ?? AUTO_POSE_DESCRIPTOR) as PoseDescriptor<TPose>;
  const fitView = useFitView(scene, width, height, fit, descriptor, { layerVisibility, layerOrder });

  const [accent, setAccent] = useState(FALLBACK_ACCENT);
  const [markerColor, setMarkerColor] = useState<string>(CHROME_COLORS.viewMarker.fallback);
  useLayoutEffect(() => {
    const read = () => {
      const el = localCanvasRef.current;
      setAccent(accentColorOf(el));
      setMarkerColor(resolveChromeColor(CHROME_COLORS.viewMarker, undefined, (token) => chromeColorOf(el, token, '')));
    };
    read();
    return watchThemeOf(() => localCanvasRef.current, read);
  }, []);

  const indicatorCmd = useMemo<DrawCommand>(() => {
    return computeIndicatorCommand(mainView, mainViewDims, indicatorStyle, fitView, accent);
  }, [mainView, mainViewDims, indicatorStyle, fitView, accent]);

  const clientToWorld = useMinimapInput({
    canvasRef: localCanvasRef, mainView, mainViewDims, onMainViewChange, fitView, size: { width, height }, zoom, markers,
  });

  usePublishPointer(localCanvasRef, (_pointer, cx, cy) => {
    const world = clientToWorld(cx, cy);
    return world && { world, viewId: id };
  });

  const pointer = usePointerPosition();
  const { dpr } = useDeviceProfile();
  const cursorLayer = useMemo(() => createLinkedCursorLayer({
    id: `${id}.cursor`,
    pointer: () => pointer,
    color: () => accent,
  }), [id, pointer, accent]);

  // An aim is read live, so a source's notice only asks for another render. Read in the render itself, unmemoized: a
  // source with no `subscribe` is then right whenever anything else renders.
  const [, markersMoved] = useReducer((n: number) => n + 1, 0);
  const markerCommands = detachedMarkerCommands(markers, fitView, { width, height, dpr }, markerColor);
  const drawnOutlines = markers.length > 0 ? detachedMarkerOutlines(markers, fitView, { width, height }) : NO_OUTLINES;
  // Subscribed before paint, and caught up with any notice that went out between this render and the subscription
  // (an earlier sibling's layout effect moving an aim), which nothing would otherwise deliver.
  useLayoutEffect(() => {
    const off = markers.map((m) => m.source.subscribe?.(markersMoved));
    if (!sameMarkerOutlines(detachedMarkerOutlines(markers, fitView, { width, height }), drawnOutlines)) markersMoved();
    return () => { for (const u of off) u?.(); };
    // Only a new subscription can miss a notice; the render that installed it is what it catches up against.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markers]);

  const chrome = useMemo<DrawCommand[]>(() => [
    indicatorCmd,
    ...cursorLayer.draw({ viewId: id }, fitView, { width, height, dpr }),
  ], [indicatorCmd, cursorLayer, id, fitView, width, height, dpr]);
  const extraCommands = markerCommands.length > 0 ? [...chrome, ...markerCommands] : chrome;

  // `<SceneViewCanvas>` doesn't expose its element except via `canvasRef`, so
  // we route both our internal ref and the consumer's ref through one setter.
  const setCanvasRef = useCallback((el: HTMLCanvasElement | null) => {
    localCanvasRef.current = el;
    return relayRef(canvasRef, el, () => { localCanvasRef.current = null; });
  }, [canvasRef]);

  return (
    <SceneViewCanvas
      scene={scene}
      view={fitView}
      width={props.width}
      height={props.height}
      onResize={onResize}
      drawOne={drawOne}
      extraCommands={extraCommands}
      alphaFor={alphaFor}
      layerVisibility={layerVisibility}
      layerOrder={layerOrder}
      animator={animator}
      className={className}
      canvasRef={setCanvasRef}
      input
      camera={null}
    />
  );
}

/**
 * Opinionated minimap on a canvas of its own. Renders the same `scene` the
 * main canvas is showing through a derived "fit" view, every layer at its
 * world position with no parallax, and overlays a dashed
 * indicator of where the main canvas is looking. Press anywhere in it to
 * recenter the main view on that world point; drag to pan continuously;
 * wheel or pinch to zoom the main view about the point under the cursor or
 * between the fingers.
 *
 * Its dispatcher, actions and deps are its own, so it never competes with
 * the main canvas for input. Put one `<PointerContextProvider>` around it and
 * the main canvas for linked cursors both ways.
 *
 * `forwardRef` is not used because the component is generic over
 * `<TData, TLayer, TPose>` and React's `forwardRef` erases generics. The
 * `canvasRef` prop is the plain-prop equivalent.
 */
export function MinimapCanvas<TData, TLayer extends string, TPose>(
  props: MinimapCanvasProps<TData, TLayer, TPose>,
) {
  return (
    <DepRegistryProvider>
      <ActionsProvider>
        <ActiveToolContextProvider>
          <PointerProviderIfRoot>
            <MinimapCanvasInner {...props} />
          </PointerProviderIfRoot>
        </ActiveToolContextProvider>
      </ActionsProvider>
    </DepRegistryProvider>
  );
}
