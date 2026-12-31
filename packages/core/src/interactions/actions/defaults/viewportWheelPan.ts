import { ActionDisabledReason, defineAction, type Action } from '@weasel-js/routing';
import { wheelPan } from 'core/viewport/wheelHandler';
import type {} from '../params/actionParamSchema';
import { VIEWPORT_GROUP } from '../params/actionGroups';

/** Tuning for {@link createViewportWheelPanAction}. */
export interface ViewportWheelPanOptions {
  /** Lock the pan to one axis, for every invocation: its bindings, a consumer's own, and `registry.trigger`. An
   *  `axis` passed in params outranks it. Default `'both'`. */
  axis?: 'both' | 'x' | 'y';
}

/**
 * Wheel and trackpad pan. Shift+wheel pans horizontally, by routing deltaY
 * into the x axis (`params.swapAxis`). The axis lock, `params.axis` else the
 * one configured, outranks `swapAxis`: a shift-wheel routed into a barred axis
 * moves nothing. `viewportWheelPanAction` is the unconfigured one.
 */
export function createViewportWheelPanAction(
  opts: ViewportWheelPanOptions = {},
): Action {
  const configured = opts.axis ?? 'both';
  return defineAction({
    id: 'viewport.wheelPan',
    label: 'Pan (wheel)',
    group: VIEWPORT_GROUP,
    /**
     * The matcher's strict modifier check keeps the bindings exclusive, and
     * leaves Cmd+wheel to `viewportZoomAction`: omitting `mods` forbids any
     * modifier, and `mods: { shift: true }` forbids the others.
     */
    defaultBinding: [
      { spec: { kind: 'wheel' }, opts: { id: 'viewport.wheelPan.wheel' } },
      { spec: { kind: 'wheel', mods: { shift: true } }, opts: { id: 'viewport.wheelPan.swapAxis', params: { swapAxis: true } } },
    ],
    requires: ['view', 'debug'],
    invoker: {
      timing: 'immediate',
      run(deps, params) {
        const view = deps.view;
        if (!view) return;
        // A camera input catches the view, as a drag-pan press does.
        view.stopDecay?.();
        const axis = params?.axis ?? configured;
        const deltaX = params?.deltaX ?? 0;
        const deltaY = params?.deltaY ?? 0;
        const from = view.get();
        const next = wheelPan(from, { deltaX, deltaY }, { axis, swapAxis: params?.swapAxis === true });
        deps.debug?.recordViewport('pan', from, next);
        view.set(next);
      },
    },
    enabled: (deps) => (deps?.view ? true : ActionDisabledReason.NotApplicable),
  });
}

/** The unconfigured `viewport.wheelPan`: both axes. Equivalent to `createViewportWheelPanAction()`. */
export const viewportWheelPanAction: Action = createViewportWheelPanAction();
