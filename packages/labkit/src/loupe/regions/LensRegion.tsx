import { useLatest } from '@weasel-js/core';
import type { LoupeMode } from '@weasel-js/loupe';
import {
  createContext,
  type ReactNode,
  type RefObject,
  useContext,
  useEffect,
  useMemo,
  useRef,
} from 'react';
import { CameraContext } from '../../canvas/CameraInput';
import { CanvasStackContext } from '../../canvas/CanvasStackContext';
import { fromCameraView } from '../../canvas/cameraView';
import type { ViewTransform2D } from '../../instrument/types';
import type { LensSource, LensSources } from '../lens/lensSource';
import { useFrameSchedule } from '../lens/useFrameSchedule';
import type { LoupeSource } from '../sourceLens';
import { createPixelSource } from '../sources/pixelSource';
import { createRenderSource, domLensContent, RenderSourcePortals } from '../sources/renderSource';
import { createSceneSource, type SceneViewSource } from '../sources/sceneSource';
import { createStackSource } from '../sources/stackSource';
import type { LoupeRenderArgs } from '../types';
import { useFollowed } from '../useFollowed';
import type { LensRegions } from './lensRegions';

/** The regions a lab's lenses route through, provided by the lab around its trials. */
export const LensRegionsContext = createContext<LensRegions<unknown> | null>(null);

/** Declares `sources` for the element `ref` names, while mounted inside a {@link LensRegionsContext}. */
export function useLensRegion<C>(
  ref: RefObject<HTMLElement | null>,
  sources: LensSources<C> | null,
): void {
  const regions = useContext(LensRegionsContext) as LensRegions<C> | null;
  useEffect(() => {
    const el = ref.current;
    if (!regions || !el || !sources) return;
    return regions.register(el, sources);
  }, [regions, ref, sources]);
}

/** Props for `<LensRegion>`. */
export interface LensRegionProps<TData = unknown, TLayer extends string = string, TPose = unknown> {
  /** Draws the region's DOM content again at a magnified camera: a lens over it shows that. */
  render?: (args: LoupeRenderArgs) => ReactNode;
  /** A bare `@weasel-js/core` scene, re-rendered through a zoomed view. */
  sceneView?: SceneViewSource<TData, TLayer, TPose>;
  /** A canvas whose pixels a lens enlarges. Beside `render` or `sceneView`, it is what the eyedropper samples. */
  source?: LoupeSource;
  /** With none of the above, inside a `<CanvasStack>`: `pixel` has a Live lens enlarge the stack's pixels rather than
   *  re-run its layers. */
  mode?: LoupeMode;
  /** The camera `render` composes its magnification onto. Defaults to the stack's or camera's around it. */
  view?: ViewTransform2D;
  className?: string;
  children?: ReactNode;
}

const IDENTITY: ViewTransform2D = { zoom: 1, pan: { x: 0, y: 0 } };

/** `live`, sampling through `pixels`: a Live source beside a canvas only samples that canvas's color. */
function sampledThrough<C>(live: LensSource<C>, pixels: LensSource<C>): LensSource<C> {
  return { ...live, sample: pixels.sample };
}

/**
 * Says what a lens over its children shows, in place of the lab's copy of the DOM: `render`'s content again,
 * `sceneView`'s scene re-rendered, or `source`'s pixels. The declaration replaces `TrialLoupe`'s painter props.
 */
export function LensRegion<TData = unknown, TLayer extends string = string, TPose = unknown>({
  render,
  sceneView,
  source,
  mode = 'vector',
  view,
  className,
  children,
}: LensRegionProps<TData, TLayer, TPose>) {
  const ref = useRef<HTMLDivElement | null>(null);
  const stack = useContext(CanvasStackContext);
  const camera = useContext(CameraContext);
  const onFrame = useFrameSchedule();
  const domCamera = render && !view && !stack?.view ? camera : null;
  const followed = useFollowed(
    domCamera ? () => fromCameraView(domCamera.view.get(), domCamera.frame) : undefined,
  );
  const latest = useLatest({
    render,
    sceneView,
    source,
    stack,
    view: view ?? stack?.view ?? followed ?? IDENTITY,
    frame: stack?.frame ?? camera?.frame,
  });

  const hasRender = !!render;
  const hasScene = !!sceneView;
  const hasSource = !!source;
  const overStack = !hasRender && !hasScene && !hasSource && !!stack?.surface;
  const built = useMemo(() => {
    const host = () => ref.current;
    const scene = hasScene
      ? createSceneSource<unknown, TData, TLayer, TPose>({
          spec: () => latest.current.sceneView ?? null,
          host,
          onFrame,
        })
      : null;
    const dom =
      !scene && hasRender
        ? createRenderSource<unknown>(
            domLensContent({
              host,
              view: () => latest.current.view,
              frame: () => latest.current.frame,
              render: (args) => latest.current.render?.(args) ?? null,
            }),
          )
        : null;
    const pixels = hasSource
      ? createPixelSource<unknown>({
          source: () => resolveSource(latest.current.source),
          host,
          onFrame,
        })
      : null;
    const stackOf = () => latest.current.stack;
    const live =
      scene ??
      dom ??
      (overStack ? createStackSource<unknown>({ onFrame, stack: stackOf, mode }) : null);
    const pixelsShown =
      pixels ??
      (overStack ? createStackSource<unknown>({ onFrame, stack: stackOf, mode: 'pixel' }) : null);
    const sources: LensSources<unknown> = {};
    if (live) sources.live = pixels && (scene || dom) ? sampledThrough(live, pixels) : live;
    if (pixelsShown) sources.pixels = pixelsShown;
    return { sources, portals: scene ?? dom };
  }, [hasRender, hasScene, hasSource, overStack, mode, onFrame, latest]);

  useLensRegion(ref, built.sources);
  // Whatever a render source's content read besides its request may have changed with this render.
  useEffect(() => built.portals?.refresh());

  return (
    <div ref={ref} className={className ? `lk-lens-region ${className}` : 'lk-lens-region'}>
      {children}
      {built.portals && <RenderSourcePortals source={built.portals} />}
    </div>
  );
}

/** A `source` prop as the pixel source reads it: a getter's answer, or the target itself. */
function resolveSource(source: LoupeSource | undefined) {
  if (!source) return null;
  return typeof source === 'function' ? source() : source;
}
