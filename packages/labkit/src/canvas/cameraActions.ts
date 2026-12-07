/** The actions a 2D camera registers for the gestures it takes: pan, zoom, pinch, tap, and home. */
import {
  type Action,
  type ActionsRegistry,
  contextMenuAction,
  createTouchZoomAction,
  createViewportZoomAction,
  defineAction,
  type OngoingInvoker,
  useLatest,
  viewportDragPanAction,
} from '@weasel-js/core';
import { useEffect, useMemo } from 'react';
import type {} from '../actionParamSchema';
import type { Point } from '../instrument/types';
import type { CameraView } from './CameraInput';

const TAP_ID = 'camera.tap';
const HOME_ID = 'camera.home';
// A trial pans on a plain drag; the kit action binds none of its own.
const DRAG_PAN = {
  ...viewportDragPanAction,
  defaultBinding: [{ spec: { kind: 'drag' }, opts: { id: `${viewportDragPanAction.id}.drag` } }],
} as Action;

/**
 * Core's two-finger zoom, clamped to the camera's range as it stands when each
 * pinch starts. The pinch clamps about where the fingers were and then pans,
 * so a pinch at a bound still pans.
 */
const TOUCH_ZOOM: Action = {
  ...createTouchZoomAction(),
  invoker: {
    timing: 'ongoing',
    start: (ctx, opts) => {
      const range = (ctx.deps.view as Partial<CameraView> | undefined)?.zoomRange?.();
      return (createTouchZoomAction(range).invoker as OngoingInvoker).start(ctx, opts);
    },
  },
};

/** What {@link useCameraActions} registers, and what its tap and home actions call. */
export interface CameraActionOptions {
  gestures: {
    drag: boolean;
    wheel: 'plain' | 'mod' | false;
    padPinch: boolean;
    touchPinch: boolean;
    taps: boolean;
    homes: boolean;
  };
  /** Whether the lab's context menus are in scope, so a right click opens one. */
  labMenu: boolean;
  /** A tap, at the frame-local world point it landed on. */
  onTap: (world: Point) => void;
  onHome: () => void;
}

/** Registers on `registry`, while mounted, the actions for the gestures a 2D camera takes. */
export function useCameraActions(registry: ActionsRegistry, options: CameraActionOptions): void {
  const on = useLatest({ onTap: options.onTap, onHome: options.onHome });
  const { drag, wheel, padPinch, touchPinch, taps, homes } = options.gestures;
  const { labMenu } = options;
  const actions = useMemo<Action[]>(() => {
    // Unclamped here: `camera.set` clamps, to a range widened around the
    // zooms it was placed at, and anchors the clamp where the wheel was. The
    // pinch is the exception: each step zooms and pans at once, which `set`
    // cannot tell apart, so it clamps to the camera's range itself.
    const unclamped = { min: 1e-9, max: Number.POSITIVE_INFINITY };
    const zoom = createViewportZoomAction({ wheel: wheel || 'plain', ...unclamped });
    // The wheel and the trackpad's two pinch forms (ctrl+wheel, WebKit's
    // gesture events), in that order: the zoom keys listen on the window, and
    // every trial on a page would take them at once.
    const [wheelBinding, ...trackpadPinch] = (
      zoom.defaultBinding as { spec: { kind: string } }[]
    ).filter((b) => b.spec.kind === 'wheel' || b.spec.kind === 'pinch');
    const zoomBindings = [...(wheel ? [wheelBinding] : []), ...(padPinch ? trackpadPinch : [])];
    const tap: Action = defineAction({
      id: TAP_ID,
      label: 'Tap the canvas',
      defaultBinding: [{ spec: { kind: 'click' }, opts: { id: `${TAP_ID}.click` } }],
      invoker: {
        timing: 'immediate',
        run: (_deps, params) => {
          const world = params?.world;
          if (!world) return;
          on.current.onTap(world);
        },
      },
    });
    const goHome: Action = {
      id: HOME_ID,
      label: 'Reset view',
      defaultBinding: [{ spec: { kind: 'doubleClick' }, opts: { id: `${HOME_ID}.doubleClick` } }],
      invoker: { timing: 'immediate', run: () => on.current.onHome() },
    };
    return [
      ...(labMenu ? [contextMenuAction] : []),
      ...(drag ? [DRAG_PAN] : []),
      ...(zoomBindings.length > 0
        ? [{ ...zoom, defaultBinding: zoomBindings as Action['defaultBinding'] }]
        : []),
      ...(touchPinch ? [TOUCH_ZOOM] : []),
      ...(taps ? [tap] : []),
      ...(homes ? [goHome] : []),
    ];
  }, [on, drag, wheel, padPinch, touchPinch, taps, homes, labMenu]);

  useEffect(() => {
    const offs = actions.map((a) => registry.register(a));
    return () => {
      for (const off of offs) off();
    };
  }, [registry, actions]);
}
