import { useCallback, useInsertionEffect, useMemo, useReducer, useRef } from 'react';
import { useAnimator } from '@weasel-js/animator/react';
import { useViewAnimationOn, type ViewAnimationApi } from 'core/viewport/useViewAnimation';
import { sameView, type View } from 'core/viewport/view';
import type { Dims } from 'core/layers/render';
import type { SceneCanvasApi } from '../extension/canvasExtension';
import { useCanvasView, type CanvasViewState } from '../viewWiring/useCanvasView';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import { sceneViewBounds, type SceneCameraProps } from './sceneViewBounds';

/**
 * The canvas's camera: the view `<Canvas>` looks through, the runner behind
 * `animateView`, and the target and animator it runs on.
 */
export function useCanvasCamera(opts: SceneCameraProps & {
  /** The size the camera looks through, which `viewBounds` clamps against.
   *  Read live: a filling canvas learns it only once measured. */
  dims: () => Dims;
  requestRedraw: () => void;
}): {
  viewState: CanvasViewState;
  viewAnimation: ViewAnimationApi;
  camera: SceneCanvasApi['camera'];
  /** Sets what `viewBounds: 'content'` reads as the content, once the scene's picking and gestures exist. */
  publishContent: (read: () => Bounds | null) => void;
} {
  const { view, defaultView, onViewChange, dims, requestRedraw } = opts;
  const contentBoundsRef = useRef<() => Bounds | null>(() => null);
  const animationRef = useRef<ViewAnimationApi | null>(null);
  /** The runner has written a frame since the canvas last rendered. */
  const runnerWroteRef = useRef(false);
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const viewState = useCanvasView({
    view,
    defaultView,
    onViewChange,
    // Every write to the view is heard here, so it is the runner's one
    // interrupt feed; kept off `onViewChange`, whose absence says a controlled write goes nowhere.
    onWrite: (next) => { animationRef.current?.stopIfExternal(next); },
    viewBounds: sceneViewBounds(opts.viewBounds, () => contentBoundsRef.current()),
    dims,
    requestRedraw,
  });

  // The camera runs on its own animator, never the `animator` prop's: that prop
  // is the consumer's scene animator, and their `cancelAll()` or `pause()` must
  // not strand a zoom half-finished or freeze the camera.
  const animator = useAnimator();
  const { viewRef, setViewFromInput, controlled } = viewState;
  const lastControlledRef = useRef(controlled);
  const channel = useMemo(
    () => ({
      get: () => viewRef.current,
      set: (next: View) => {
        runnerWroteRef.current = true;
        setViewFromInput(next);
        // Batched with the consumer's answer when there is one, so a frame they drop still renders and is let go.
        if (lastControlledRef.current) rerender();
      },
    }),
    [viewRef, setViewFromInput, rerender],
  );
  const viewAnimation = useViewAnimationOn(channel, animator);
  useInsertionEffect(() => { animationRef.current = viewAnimation; });

  // A controlled consumer writing `view` in their own state never passes
  // through `onViewChange`. Their handling of a frame cannot be told from such
  // a write by value, since they may clamp or round what they are handed, so it
  // is told by order: the render after a frame is written is that frame's answer, whether it moves the prop,
  // keeps it or rounds it away, and any other move is theirs. One that lands in the same render as a frame's is missed.
  useInsertionEffect(() => {
    const was = lastControlledRef.current;
    lastControlledRef.current = controlled;
    const answered = runnerWroteRef.current;
    runnerWroteRef.current = false;
    if (!controlled || !was || sameView(was, controlled)) return;
    if (!answered) viewAnimation.stopIfExternal();
  });
  const camera = useMemo(() => ({ target: viewAnimation.viewTarget, animator }), [viewAnimation, animator]);
  const publishContent = useCallback((read: () => Bounds | null) => { contentBoundsRef.current = read; }, []);
  return { viewState, viewAnimation, camera, publishContent };
}
