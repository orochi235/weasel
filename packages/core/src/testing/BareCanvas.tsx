/**
 * `<Canvas>` with a camera of its own, for a test that mounts the primitive
 * without `<SceneCanvas>`, which is what makes its camera otherwise.
 */
import { forwardRef, useCallback, useRef } from 'react';
import type React from 'react';
import { relayRef, useLatest } from '@weasel-js/react';
import type { CanvasProps, CameraProps } from '@weasel-js/core';
import { Canvas as CanvasSurface } from '../canvas/surface/Canvas';
import type { CanvasExtensionApi } from '../canvas/extension/canvasExtension';
import { useCanvasView } from '../canvas/viewWiring/useCanvasView';

type WithoutViewState<P> = P extends unknown ? Omit<P, 'viewState'> : never;

export type BareCanvasProps<TPose = unknown> = WithoutViewState<CanvasProps<TPose>> & CameraProps;

function BareCanvas<TPose>(
  props: BareCanvasProps<TPose>,
  ref: React.ForwardedRef<CanvasExtensionApi>,
) {
  const { view, defaultView, onViewChange, viewBounds, ...rest } = props;
  const apiRef = useRef<CanvasExtensionApi | null>(null);
  const size = useLatest({ width: rest.width ?? 0, height: rest.height ?? 0 });
  const viewState = useCanvasView({
    view,
    defaultView,
    onViewChange,
    viewBounds,
    dims: () => apiRef.current?.getSurfaceRect() ?? size.current,
    requestRedraw: () => { apiRef.current?.requestRedraw(); },
  });
  const setApi = useCallback((api: CanvasExtensionApi | null) => {
    apiRef.current = api;
    return relayRef(ref, api, () => { apiRef.current = null; });
  }, [ref]);
  return <CanvasSurface<TPose> {...rest} viewState={viewState} ref={setApi} />;
}

export const Canvas = forwardRef(BareCanvas) as <TPose = unknown>(
  props: BareCanvasProps<TPose> & { ref?: React.ForwardedRef<CanvasExtensionApi> },
) => ReturnType<typeof BareCanvas>;
