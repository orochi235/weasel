import { useCallback, useRef, useState, type ForwardedRef, type MutableRefObject } from 'react';
import { relayRef } from '@weasel-js/react';
import type { ViewAnimationApi } from 'core/viewport/useViewAnimation';
import type { CanvasViewProps } from '../CanvasView';
import type { CanvasExtensionApi, CanvasViewHandle, SceneCanvasApi } from '../canvasExtension';
import { IDENTITY_VIEW } from 'core/viewport/view';
import { useOptionalViewRegistry } from '../viewRegistry';

/** Views added through the handle rather than declared as props or children. */
export function useAddedViews(): {
  views: readonly CanvasViewProps[];
  addView: SceneCanvasApi['addView'];
  viewAt: SceneCanvasApi['viewAt'];
  aimOf: SceneCanvasApi['aimOf'];
  setAim: SceneCanvasApi['setAim'];
} {
  const surfaceViewRegistry = useOptionalViewRegistry();
  const [views, setViews] = useState<readonly CanvasViewProps[]>([]);
  /** Each id's latest add, so a handle a re-add replaced neither draws nor removes its successor, even one re-adding the same props. */
  const owners = useRef(new Map<string, object>());
  const addView = useCallback((props: CanvasViewProps): CanvasViewHandle => {
    const token = {};
    owners.current.set(props.id, token);
    setViews((list) => [...list.filter((v) => v.id !== props.id), props]);
    const layer = () => (owners.current.get(props.id) === token
      ? surfaceViewRegistry?.list().find((r) => r.id === props.id)?.layer
      : undefined);
    return {
      id: props.id,
      draw: (data, outer, dims) => layer()?.draw(data, outer, dims) ?? [],
      content: (data, outer, dims) => layer()?.content(data, outer, dims) ?? null,
      remove: () => {
        if (owners.current.get(props.id) !== token) return;
        owners.current.delete(props.id);
        setViews((list) => list.filter((v) => v.id !== props.id));
      },
    };
  }, [surfaceViewRegistry]);
  const viewAt = useCallback<SceneCanvasApi['viewAt']>((at, opts) => (
    surfaceViewRegistry?.viewAt(at, opts) ?? { id: null, view: IDENTITY_VIEW, rect: { x: 0, y: 0, width: 0, height: 0 } }
  ), [surfaceViewRegistry]);
  const aimOf = useCallback<SceneCanvasApi['aimOf']>(
    (id) => surfaceViewRegistry?.aimOf(id) ?? null, [surfaceViewRegistry]);
  const setAim = useCallback<SceneCanvasApi['setAim']>(
    (id, aim) => surfaceViewRegistry?.setAim(id, aim) ?? false, [surfaceViewRegistry]);
  return { views, addView, viewAt, aimOf, setAim };
}

/**
 * The ref callback `<SceneCanvas>` hands `<Canvas>`. It extends the
 * primitive's handle into the `SceneCanvasApi` the consumer's ref receives,
 * and keeps the canvas's own copies of the element and the handle current.
 */
export function useSceneCanvasHandle(args: {
  ref: ForwardedRef<SceneCanvasApi>;
  /** Written with the canvas element, for the input listeners. */
  elementRef: MutableRefObject<HTMLElement | null>;
  /** Written with the extended handle, for `requestRedraw` and point conversion. */
  apiRef: MutableRefObject<CanvasExtensionApi | null>;
  /** Told the element whenever it attaches or detaches. */
  onElement: (element: HTMLElement | null) => void;
  ingest: SceneCanvasApi['ingest'];
  resolveAll: SceneCanvasApi['resolveAll'];
  viewAnimation: Pick<ViewAnimationApi, 'animate' | 'animateToBounds' | 'stop' | 'isAnimating' | 'target'>;
  camera: SceneCanvasApi['camera'];
  addView: SceneCanvasApi['addView'];
  viewAt: SceneCanvasApi['viewAt'];
  aimOf: SceneCanvasApi['aimOf'];
  setAim: SceneCanvasApi['setAim'];
  setPathEdit: SceneCanvasApi['setPathEdit'];
}): {
  handleRef: (node: CanvasExtensionApi | null) => (() => void) | undefined;
  /** Whether the handle is attached, as state: an effect needing the handle
   *  keys off this instead of assuming when React attaches it. */
  ready: boolean;
} {
  const { ref, elementRef, apiRef, onElement, ingest, resolveAll, viewAnimation, camera, addView, viewAt, aimOf, setAim, setPathEdit } = args;
  const [ready, setReady] = useState(false);
  const adopt = useCallback(
    (node: CanvasExtensionApi | null): SceneCanvasApi | null => {
      elementRef.current = node?.element ?? null;
      onElement(elementRef.current);
      const extended: SceneCanvasApi | null = node
        ? {
            ...node,
            ingest,
            resolveAll,
            animateView: viewAnimation.animate,
            animateViewToBounds: (bounds, opts) => {
              const { width, height } = node.getSurfaceRect();
              return viewAnimation.animateToBounds(bounds, { width, height }, opts);
            },
            stopViewAnimation: viewAnimation.stop,
            isViewAnimating: viewAnimation.isAnimating,
            viewAnimationTarget: viewAnimation.target,
            camera,
            addView,
            viewAt,
            aimOf,
            setAim,
            setPathEdit,
          }
        : null;
      apiRef.current = extended;
      setReady(extended !== null);
      return extended;
    },
    [elementRef, apiRef, ingest, resolveAll, viewAnimation, camera, addView, viewAt, aimOf, setAim, setPathEdit, onElement],
  );
  const handleRef = useCallback(
    (node: CanvasExtensionApi | null) => relayRef(ref, adopt(node), () => { adopt(null); }),
    [ref, adopt],
  );
  return { handleRef, ready };
}
