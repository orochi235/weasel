import { SINGULAR_RATIO, type View } from '@weasel-js/geom';
import { ActionDisabledReason, defineAction, type Action, type ActionParamsOf, type BoundGesture } from '@weasel-js/routing';
import type { ViewApi } from '../depTypes/depSchema';
import { axisZoomFactor, holdViewToAxis, widenZoomClamp, zoomAt, type ZoomAxis } from 'core/viewport/zoomAt';
import { wheelZoomFactor } from 'core/viewport/wheelHandler';
import { DEFAULT_MIN_ZOOM, DEFAULT_MAX_ZOOM } from 'core/viewport/zoomBounds';
import { viewToTransform } from 'core/viewport/view';
import { screenToWorld } from 'core/viewport/viewTransform';
import type { ViewAnimationOptions } from 'core/viewport/useViewAnimation';
import { fitViewToBounds } from 'core/viewport/fitViewToBounds';
import { axisAlignedBounds } from 'core/geometry/unionBounds';
import { resetView } from 'core/viewport/homeView';
import type {} from '../params/actionParamSchema';
import { VIEWPORT_GROUP } from '../params/actionGroups';

// Multiplicative step for keyboard zoom (matches useKeyboardZoomTool default).
const KEY_STEP = 1.25;

/** Keyboard-zoom anchor: the host center when the view dep can measure it,
 *  else the canvas top-left origin. */
function keyAnchor(view: ViewApi): { x: number; y: number } {
  const size = view.hostSize?.();
  return size ? { x: size.width / 2, y: size.height / 2 } : { x: 0, y: 0 };
}

/**
 * Tuning for the animated form of the discrete zoom steps.
 */
export interface ViewportZoomAnimateOptions extends ViewAnimationOptions {
  /** Duration for the whole-view steps, Cmd+0 reset and Cmd+Alt+0 Fit Content. Defaults to `ms`. */
  resetMs?: number;
}

/**
 * Tuning for {@link createViewportZoomAction}.
 */
export interface ViewportZoomOptions {
  /**
   * Which wheel gesture triggers zoom.
   * - `'mod'` (default): Cmd/Ctrl+wheel — coexists with plain-wheel pan
   *   (`viewport.wheelPan`).
   * - `'plain'`: bare wheel, no modifier. Pair with `viewport.pan: false`,
   *   since plain wheel otherwise drives pan and the two would compete.
   */
  wheel?: 'plain' | 'mod';
  /** Lower clamp on the resulting view scale, forwarded to `zoomAt`. Default 0.1. A view a fit left below it is not
   *  brought up by a zoom out: the zoom holds its scale, and a zoom in rises from there. */
  min?: number;
  /** Upper clamp on the resulting view scale, forwarded to `zoomAt`. Default 8. Likewise, a view above it is not
   *  brought down by a zoom in. */
  max?: number;
  /** Hold wheel, trackpad-pinch, key zoom, and Fit Content to one axis; the other
   *  keeps its scale and its translation, even a scale outside `min`–`max`. Default `'both'`. Cmd+0 still resets both;
   *  a Fit Content with nothing to fit goes to Cmd+0's view along the zoomed axis only, unless the view's `recenter`
   *  sets the view itself and returns nothing, which leaves no target to hold. */
  axis?: ZoomAxis;
  /**
   * Glide the discrete steps (Cmd+=, Cmd+-, Cmd+0, Cmd+Alt+0) instead of jumping.
   * `true` uses the kit defaults; an object tunes them. Wheel and pinch never
   * animate — their input already samples every frame. Requires a `view` dep
   * that implements `animate`; without one this is ignored.
   */
  animate?: boolean | ViewportZoomAnimateOptions;
}

/** The gestures `viewport.zoom` answers: the configurable wheel trigger, then
 *  the fixed pinch and key bindings. */
function zoomBindings(wheel: ViewportZoomOptions['wheel']): BoundGesture<ActionParamsOf<'viewport.zoom'>>[] {
  // 'plain': bare wheel (omitting `mods` forbids any modifier — see the
  // matcher's strict modifier check). 'mod': Cmd/Ctrl+wheel.
  const wheelSpec =
    wheel === 'plain'
      ? { kind: 'wheel' as const }
      : { kind: 'wheel' as const, mods: { mod: true } };
  return [
    {
      spec: wheelSpec,
      opts: { id: 'viewport.zoom.wheel', params: { kind: 'wheel' } },
    },
    // Trackpad pinch, which the browser delivers as ctrl+wheel. Distinct from
    // the `mod` binding on mac (`mod` is metaKey there), so without its own
    // binding nothing claims it and the page zooms instead. Elsewhere it
    // duplicates `mod`, and `matchBest` picks a single winner.
    {
      spec: { kind: 'wheel' as const, mods: { ctrl: true } },
      opts: { id: 'viewport.zoom.trackpad', params: { kind: 'wheel' } },
    },
    // Safari's trackpad pinch, reported as a scale rather than a wheel. Safari
    // may send the same pinch as ctrl+wheel too; the dispatcher swallows that
    // copy while a claimed gesture is live.
    {
      spec: { kind: 'pinch' as const },
      opts: { id: 'viewport.zoom.pinch', params: { kind: 'pinch' } },
    },
    // Cmd+= → zoom in. Cmd+Shift+= types '+', as do a layout's own + key and the numpad's.
    {
      spec: { kind: 'key', key: ['=', '+'], mods: { mod: true, shift: 'optional' } },
      opts: { id: 'viewport.zoom.in', params: { kind: 'in' } },
    },
    {
      spec: { kind: 'key', key: '-', mods: { mod: true } },
      opts: { id: 'viewport.zoom.out', params: { kind: 'out' } },
    },
    {
      spec: { kind: 'key', key: '0', mods: { mod: true } },
      opts: { id: 'viewport.zoom.reset', params: { kind: 'reset' } },
    },
    {
      spec: { kind: 'key', key: '0', code: 'Digit0', mods: { mod: true, alt: true } },
      opts: { id: 'viewport.zoom.fit', params: { kind: 'fit' } },
    },
  ];
}

/**
 * Build a `viewport.zoom` Action descriptor with a configurable wheel trigger
 * and scale clamp. The keyboard bindings (Cmd+=/-/0) and the two trackpad
 * pinch bindings are fixed. A wheel or pinch sample zooms about its focal
 * point, which `zoomAt` expects in the view's own pixels.
 */
export function createViewportZoomAction(
  opts: ViewportZoomOptions = {},
): Action {
  const clamp = { min: opts.min ?? DEFAULT_MIN_ZOOM, max: opts.max ?? DEFAULT_MAX_ZOOM };
  const axis = opts.axis ?? 'both';

  const rawAnimate: ViewportZoomAnimateOptions | null =
    opts.animate === true ? {} : (opts.animate || null);
  const { resetMs, ...animateRest } = rawAnimate ?? {};
  const tweenOpts: ViewAnimationOptions | null = rawAnimate ? animateRest : null;

  return defineAction({
    id: 'viewport.zoom',
    label: 'Zoom',
    group: VIEWPORT_GROUP,
    variants: [
      { key: 'in', label: 'Zoom In', params: { kind: 'in' } },
      { key: 'out', label: 'Zoom Out', params: { kind: 'out' } },
      { key: 'reset', label: 'Reset Zoom', params: { kind: 'reset' } },
      { key: 'fit', label: 'Fit Content', params: { kind: 'fit' } },
    ],
    defaultBinding: zoomBindings(opts.wheel),
    requires: ['view', 'debug'],
    invoker: {
      timing: 'immediate',
      run(deps, params) {
        const view = deps.view;
        if (!view) return undefined;
        // A trigger naming no kind zooms in one step, params or none. One carrying a wheel or pinch sample without
        // its kind is a binding that forgot it: zooming in on every tick of it, scrolling out included, is wrong, so
        // it passes, as an unknown kind does.
        const kind = params?.kind ?? (params?.deltaY === undefined && params?.scale === undefined ? 'in' : undefined);
        if (kind === undefined) return 'pass';
        // A camera input catches the view, as a drag-pan press does.
        view.stopDecay?.();
        const debug = deps.debug;
        const current = view.get();
        // Report a zoom about `anchor` (view-local px) from `from` to `to`.
        const record = (from: View, to: View, anchor: { x: number; y: number }) => {
          if (!debug) return;
          const [wx, wy] = screenToWorld(anchor.x, anchor.y, viewToTransform(from));
          debug.recordViewport('zoom', from, to, { x: wx, y: wy });
        };

        const canAnimate = tweenOpts !== null && typeof view.animate === 'function';
        const stepTo = (target: View, ms?: number) => {
          if (!canAnimate) { view.set(target); return; }
          view.animate!(target, { ...tweenOpts!, ms: ms ?? tweenOpts!.ms });
        };
        // Successive presses compound off where the camera is heading, not off
        // whichever frame the tween happens to be on.
        const stepFrom = (): View => (canAnimate && view.animationTarget?.()) || current;

        // A recenter that returns its target can be animated; one that
        // returns nothing dispatched the view itself and is already done.
        const reset = () => {
          const target = resetView(view);
          if (target) stepTo(target, resetMs);
        };
        // A fit with nothing to fit goes to the reset view along the zoomed axis only; a recenter that sets the view
        // itself leaves no target to hold.
        const resetAlongAxis = () => {
          const target = resetView(view);
          if (target) stepTo(holdViewToAxis(target, current, axis), resetMs);
        };

        const focal = () => ({
          x: params?.clientX ?? 0,
          y: params?.clientY ?? 0,
        });
        const scaleBy = (factor: number) => {
          if (!(factor > 0) || !Number.isFinite(factor)) return;
          // A scale a fit left past a limit is a limit of its own, so a zoom never moves against its direction.
          const next = holdViewToAxis(
            zoomAt(current, focal(), axisZoomFactor(factor, axis), widenZoomClamp(clamp, current)), current, axis,
          );
          record(current, next, focal());
          view.set(next);
        };

        switch (kind) {
          case 'wheel':
            scaleBy(wheelZoomFactor(params?.deltaY ?? 0));
            break;
          case 'pinch':
            scaleBy(params?.scale ?? Number.NaN);
            break;
          case 'in':
          case 'out': {
            const from = stepFrom();
            const step = axisZoomFactor(kind === 'in' ? KEY_STEP : 1 / KEY_STEP, axis);
            const anchor = keyAnchor(view);
            const target = holdViewToAxis(zoomAt(from, anchor, step, widenZoomClamp(clamp, from)), from, axis);
            record(from, target, anchor);
            stepTo(target);
            break;
          }
          case 'reset':
            reset();
            break;
          case 'fit': {
            const host = view.hostSize?.();
            if (!view.contentBounds || !host) break;
            const content = view.contentBounds();
            // The box the content draws in: what the fit reads, and what the axis hold reads too.
            const drawn = content && axisAlignedBounds(content);
            const fit = drawn && fitViewToBounds(drawn, host, current, {
              minScale: clamp.min, maxScale: clamp.max, ...(axis === 'both' ? {} : { mode: 'stretch' as const }),
            });
            // The view handed back unchanged: a host with no area, or a fit past the double range. Leave the camera.
            if (fit === current) break;
            const target = fit && drawn && holdFitToAxis(fit, current, drawn, host, axis);
            // Nothing to fit lands where Cmd-0 does, on the zoomed axis.
            if (!target) { resetAlongAxis(); break; }
            record(current, target, { x: host.width / 2, y: host.height / 2 });
            stepTo(target, resetMs);
            break;
          }
          default:
            return 'pass';
        }
        return undefined;
      },
    },
    enabled: (deps) => (deps?.view ? true : ActionDisabledReason.NotApplicable),
  });
}

/** A fit kept to `axis`: the other axis keeps its scale and translation. An
 *  axis the drawn box has no extent on keeps its scale and centers the content;
 *  "no extent" allows for the rounding a turn leaves, as on a line turned 90°. */
function holdFitToAxis(
  fit: View, current: View, drawn: { x: number; y: number; width: number; height: number },
  host: { width: number; height: number }, axis: ZoomAxis,
): View {
  if (axis === 'both') return fit;
  const flat = (extent: number) => extent <= SINGULAR_RATIO * Math.max(drawn.width, drawn.height);
  if (axis === 'x') {
    if (!flat(drawn.width)) return holdViewToAxis(fit, current, axis);
    return { ...current, x: drawn.x + drawn.width / 2 - host.width / (2 * current.scale.x) };
  }
  if (!flat(drawn.height)) return holdViewToAxis(fit, current, axis);
  return { ...current, y: drawn.y + drawn.height / 2 - host.height / (2 * current.scale.y) };
}

/**
 * Default `viewport.zoom` descriptor: Cmd/Ctrl+wheel zoom with the kit's
 * default 0.1–8 scale clamp. Equivalent to `createViewportZoomAction()`.
 */
export const viewportZoomAction: Action = createViewportZoomAction();
