import type { SurfaceContribution } from '@weasel-js/core';
import type { Yoke } from '@weasel-js/routing/react';
import { watchResize, useLatest } from '@weasel-js/react';
import { type CSSProperties, type ReactNode, useEffect, useMemo, useRef } from 'react';
import type { ViewTransform2D } from '../instrument/types';
import { normalize2DView } from '../state/view';
import { useSurfaceOptional } from '../surface/useSurfaceTile';
import { CameraInput, CameraScope, useCameraView, useCameraViewId } from './CameraInput';
import { type CameraGestures, resolveGestures, touchMode } from './cameraGestures';
import { CameraProvider } from './cameraScope';
import { layoutSize } from './hostBox';
import { LinkedCursor } from './LinkedCursor';
import { TransformChangesContext, useTransformSource } from './transformChanges';
import { DEFAULT_FRAME, type ViewportSize } from './worldSpec';

/** Props for `<Stage>`. */
export interface StageProps {
  /** The content's own size in CSS pixels, at zoom 1. */
  size: ViewportSize;
  view: ViewTransform2D;
  onViewChange: (v: ViewTransform2D) => void;
  minZoom?: number;
  maxZoom?: number;
  /** Fired whenever the stage's viewport is measured at a non-zero size, in
   *  its layout px: what the content is drawn and panned in under a scaled
   *  ancestor. */
  onResize?: (viewport: ViewportSize) => void;
  /** Handed the viewport element, for a consumer tracking the pointer over it. */
  hostRef?: { current: HTMLDivElement | null };
  /** Drawn over the content in viewport pixels, outside the camera. */
  overlay?: ReactNode;
  children?: ReactNode;
  /** A yoke to join, from `useYoke()`: cameras on one yoke share their tool
   *  and gesture in flight. Omitted, this one keeps its own. */
  yoke?: Yoke;
  /** Which gestures the camera takes; the rest reach the page. Omitted, all
   *  but `home`. */
  gestures?: CameraGestures;
  /** Returns the camera to where it opened; what the `home` gesture runs. */
  onHome?: () => void;
  /** As `<CameraInput contributions>`: weasel contributions whose input the camera routes. */
  contributions?: readonly SurfaceContribution[];
}

/**
 * The camera a stage opens at: the content centered in its viewport, shrunk to
 * fit if it has to be and never enlarged past its own size.
 */
export function fitStage(size: ViewportSize, viewport: ViewportSize): ViewTransform2D {
  if (!(size.width > 0 && size.height > 0 && viewport.width > 0 && viewport.height > 0)) {
    return { zoom: 1, pan: { x: 0, y: 0 } };
  }
  const zoom = Math.min(1, viewport.width / size.width, viewport.height / size.height);
  return {
    zoom,
    pan: {
      x: (viewport.width - size.width * zoom) / 2,
      y: (viewport.height - size.height * zoom) / 2,
    },
  };
}

/**
 * DOM content of a fixed size, panned and zoomed by a camera — what
 * `<CanvasStack>` is for layers drawn to a canvas. Pan and zoom route through
 * weasel's gesture dispatcher (`<CameraInput>`). The content is laid out at
 * its own size and transformed, so everything inside keeps its layout and a
 * measurement of any element in it reports where it is actually drawn.
 */
export function Stage({
  size,
  view: viewProp,
  onViewChange,
  minZoom,
  maxZoom,
  onResize,
  hostRef,
  overlay,
  children,
  yoke,
  gestures,
  onHome,
  contributions,
}: StageProps) {
  const view = normalize2DView(viewProp);
  const host = useRef<HTMLDivElement | null>(null);
  const surface = useSurfaceOptional();
  const camera = useCameraView({
    view: viewProp,
    onViewChange,
    frame: DEFAULT_FRAME,
    hostRef: host,
    minZoom,
    maxZoom,
  });
  const viewId = useCameraViewId();
  const cameraCtx = useMemo(
    () => ({
      view: camera,
      frame: DEFAULT_FRAME,
      element: () => host.current,
      content: { x: 0, y: 0, width: size.width, height: size.height },
      viewId,
    }),
    [camera, size.width, size.height, viewId],
  );

  const onResizeRef = useLatest(onResize);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const measure = () => {
      const size = layoutSize(el);
      if (size) onResizeRef.current?.(size);
      // A viewport that resized cuts its tiles differently without moving one.
      surface?.invalidateRects();
    };
    measure();
    // The border box: `layoutSize` measures the padding box, and a padding or border change alone resizes that and
    // not the content box a default observer watches.
    return watchResize(el, measure, { box: 'border-box' });
  }, [onResizeRef, surface]);

  // A transform moves every tile inside the content without resizing anything,
  // and a ResizeObserver reports only resizes. So does a new content size: a tile placed against the content's right
  // or bottom edge moves with it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the camera and the content size are the trigger, not inputs — the effect re-measures whenever they change.
  useEffect(() => {
    surface?.invalidateRects();
  }, [surface, view.zoom, view.pan.x, view.pan.y, size.width, size.height]);

  // A zoom rescales everything inside without resizing it: a canvas stack in the content measures its density again.
  const transform = useTransformSource();
  // biome-ignore lint/correctness/useExhaustiveDependencies: the zoom is the trigger, not an input.
  useEffect(() => {
    transform.changed();
  }, [transform, view.zoom]);

  // The camera changes every frame of a pan, and a transform has nowhere to
  // live but the element's own style: set as custom properties the stylesheet
  // reads.
  const cameraVars = {
    ['--lk-stage-x' as string]: `${view.pan.x}px`,
    ['--lk-stage-y' as string]: `${view.pan.y}px`,
    ['--lk-stage-zoom' as string]: String(view.zoom),
    ['--lk-stage-w' as string]: `${size.width}px`,
    ['--lk-stage-h' as string]: `${size.height}px`,
  } as CSSProperties;

  // On what the camera draws, not the host: `touch-action` intersects down the tree, so a policy on the host would
  // reach every overlay control too.
  const touch = touchMode(resolveGestures(gestures));

  return (
    <CameraScope yoke={yoke} own>
      <CameraProvider value={cameraCtx}>
        <CameraInput
          hostRef={host}
          camera={camera}
          frame={DEFAULT_FRAME}
          gestures={gestures}
          onHome={onHome}
          contributions={contributions}
          viewId={viewId}
        />
        <div
          ref={(el) => {
            host.current = el;
            if (hostRef) hostRef.current = el;
          }}
          className="lk-stage"
        >
          <div className="lk-stage__underlay" data-lk-touch={touch} />
          <div className="lk-stage__content" data-lk-touch={touch} style={cameraVars}>
            <TransformChangesContext.Provider value={transform.changes}>
              {children}
            </TransformChangesContext.Provider>
          </div>
          <LinkedCursor />
          {overlay}
        </div>
      </CameraProvider>
    </CameraScope>
  );
}
