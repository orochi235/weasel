import type { CanvasExtensionApi, SurfaceContribution } from '@weasel-js/core';
import {
  defineAction, type Action, type ActionDeps, type ImmediateParams, type InvocationCtx,
} from '@weasel-js/routing';
import { ANY_MODS, hitPredicate, type ClaimableGesture, type TargetPredicate } from '@weasel-js/gestures';
import { attachStyledHud, hudStyleFor, type AttachHudOptions, type HudStyle } from './attach';
import { createValueStore, type ValueStore } from '@weasel-js/registry';
import { loupeAimActions, loupePressEdges, surfaceKey } from './loupe/loupeRoutes';
import type { Hud } from './hud';
import { viewToTransform, worldToScreen } from '@weasel-js/core';
import { claimsOf, type Widget, type HudPointerEvent } from './widget';
import { createOpenPresses, onHud, type OpenPresses } from './openPresses';
import type { HudWheelParams } from './actionParamSchema';

/** What the HUD layer's `hitTest` resolves and hands to the actions below. */
export interface HudHitPayload {
  /** The topmost widget hit, which receives hover. */
  widget: Widget;
  /** For each gesture a widget at the point claims, the topmost widget claiming it: the one that gesture goes to.
   *  A gesture the top widget declines goes to a widget beneath that claims it, or to the scene where none does. */
  claimants: Readonly<Partial<Record<ClaimableGesture, Widget>>>;
  /** The HUD the widgets are on. */
  hud?: Hud;
}

/** Affordance kind `<SceneCanvas>` stamps on a hit from the HUD's layer:
 *  `layer:<RenderLayer.id>`, and the HUD's layer id is `weasel-hud`. */
export const HUD_AFFORDANCE_KIND = 'layer:weasel-hud';

function isHudHit(hit: unknown): boolean {
  return (hit as { kind?: string } | null | undefined)?.kind === HUD_AFFORDANCE_KIND;
}

function isObject(v: unknown): v is object {
  return typeof v === 'object' && v !== null;
}

/** The widget `gesture` goes to on the HUD hit `affordance`. */
function widgetIn(affordance: unknown, gesture: ClaimableGesture): Widget | null {
  return (affordance as { payload?: HudHitPayload } | null | undefined)?.payload?.claimants[gesture] ?? null;
}

function hudIn(affordance: unknown): Hud | undefined {
  return (affordance as { payload?: HudHitPayload } | null | undefined)?.payload?.hud;
}

/** Whether `widget`, hit on `hud`, is still there to end a press: not disposed, and still on `hud` when known. */
function present(widget: Widget, hud: Hud | undefined): boolean {
  return hud ? onHud(hud, widget) : widget.disposed !== true;
}

/** Whether `widget`, hit on `hud`, can still hear the pointer: present, and not hidden. */
function live(widget: Widget, hud: Hud | undefined): boolean {
  return !widget.hidden && present(widget, hud);
}

/** Ends a press on `widget` with an `up` at screen (`x`, `y`), or a `cancel` once it is hidden: a hidden
 *  widget must not activate, but its press still has to end. Nothing for a widget no longer present. */
function endPress(widget: Widget, hud: Hud | undefined, x: number, y: number): void {
  if (!present(widget, hud)) return;
  widget.onPointer(widget.hidden
    ? { type: 'cancel', native: null } satisfies HudPointerEvent
    : { type: 'up', x, y, native: null } satisfies HudPointerEvent);
}

/** The affordance's widget for `gesture` when it can still hear the pointer; the
 *  affordance may have been resolved before the widget left its HUD. */
function liveWidgetIn(affordance: unknown, gesture: ClaimableGesture): Widget | null {
  const widget = widgetIn(affordance, gesture);
  return widget && live(widget, hudIn(affordance)) ? widget : null;
}

/** A target matching a HUD hit only when the widget under it consumes this
 *  gesture. Without the claim half, a widget that declines a kind would still
 *  win it: declining leaves the claim non-exclusive, which puts the scene's
 *  binding and the HUD's own in contention at once. */
function hudHitClaiming(gesture: ClaimableGesture): TargetPredicate {
  return hitPredicate((hit) => {
      if (!isHudHit(hit)) return false;
      const widget = liveWidgetIn(hit, gesture);
      return widget !== null && claimsOf(widget).includes(gesture);
  });
}

/** World → screen, the space widgets lay themselves out in. Reads the `view`
 *  dep; without it (no viewport wired) world coords pass through. */
function toScreen(deps: ActionDeps, x: number, y: number): [number, number] {
  const view = deps.view?.get();
  if (!view) return [x, y];
  return worldToScreen(x, y, viewToTransform(view));
}

// `HudPointerEvent.native` is `PointerEvent | null` precisely because of this
// path: the dispatcher hands actions normalized input, not the originating
// `PointerEvent`, so there is nothing truer to pass than `null`. Widgets read
// the normalized `x` / `y` and the event `type`.

function pressAction(presses: OpenPresses): Action {
  return defineAction({
    id: 'hud.press',
    label: 'HUD — press widget',
    requires: ['view'],
    invoker: {
      timing: 'immediate' as const,
      run: (deps, params) => {
        const by = params?.affordance;
        const widget = liveWidgetIn(by, 'pointer');
        if (!widget || !isObject(by) || !params?.world) return;
        if (!presses.opened(widget, hudIn(by), by)) return;
        const [x, y] = toScreen(deps, params.world.x, params.world.y);
        widget.onPointer({ type: 'down', x, y, native: null } satisfies HudPointerEvent);
      },
    },
  });
}

function releaseAction(presses: OpenPresses): Action {
  return defineAction({
    id: 'hud.release',
    label: 'HUD — release widget',
    requires: ['view'],
    invoker: {
      timing: 'immediate' as const,
      run: (deps, params) => {
        const by = params?.affordance;
        const widget = widgetIn(by, 'pointer');
        if (!widget || !isObject(by) || !params?.world) return;
        if (!presses.closed(widget, by)) return;
        const [x, y] = toScreen(deps, params.world.x, params.world.y);
        endPress(widget, hudIn(by), x, y);
      },
    },
  });
}

function dragAction(presses: OpenPresses): Action {
  return {
    id: 'hud.drag',
    label: 'HUD — drag widget',
    requires: ['view'],
    invoker: {
      timing: 'ongoing' as const,
      start: (ctx: InvocationCtx) => {
        const by = ctx.drag?.affordance;
        const widget = widgetIn(by, 'pointer');
        // A gesture whose press `hud.press` turned away, another pointer's press being open there, drives nothing.
        if (!widget || !by || !presses.drives(widget, by)) return {};
        const hud = hudIn(by);
        // Captured here because the dispatcher builds move/end pump ctxs with
        // an empty dep bag: reading `view` off those silently skips the
        // world→screen conversion and the drag runs in the wrong space.
        const deps = ctx.deps;
        // No `down` here — `hud.press` already sent it at press time, from the
        // eager pointerdown dispatch that precedes this one.
        return {
          onMove: (moveCtx: InvocationCtx) => {
            if (!live(widget, hud)) return;
            const [x, y] = toScreen(deps, moveCtx.world.x, moveCtx.world.y);
            widget.onPointer({ type: 'move', x, y, native: null } satisfies HudPointerEvent);
          },
          onEnd: (endCtx: InvocationCtx, reason: 'commit' | 'cancel') => {
            if (!presses.closed(widget, by)) return;
            if (reason === 'cancel') {
              if (present(widget, hud)) widget.onPointer({ type: 'cancel', native: null } satisfies HudPointerEvent);
              return;
            }
            const [x, y] = toScreen(deps, endCtx.world.x, endCtx.world.y);
            endPress(widget, hud, x, y);
          },
        };
      },
    },
  };
}

/** The three point gestures share a shape: resolve the widget, convert the
 *  world point to screen, deliver one event. */
function pointAction(
  id: 'hud.doubleClick' | 'hud.contextMenu' | 'hud.longPress',
  label: string,
  type: 'doubleclick' | 'contextmenu' | 'longpress',
  gesture: 'doubleClick' | 'contextMenu' | 'longPress',
): Action {
  return defineAction({
    id,
    label,
    requires: ['view'],
    invoker: {
      timing: 'immediate' as const,
      run: (deps, params) => {
        const widget = liveWidgetIn(params?.affordance, gesture);
        if (!widget || !params?.world) return;
        const [x, y] = toScreen(deps, params.world.x, params.world.y);
        widget.onPointer({ type, x, y, native: null } satisfies HudPointerEvent);
      },
    },
  });
}

function wheelAction(): Action {
  return defineAction({
    id: 'hud.wheel',
    label: 'HUD — wheel over widget',
    requires: ['view'],
    invoker: {
      timing: 'immediate' as const,
      run: (deps, params?: HudWheelParams & Pick<ImmediateParams, 'world'>) => {
        const widget = liveWidgetIn(params?.affordance, 'wheel');
        if (!widget || !params) return undefined;
        const { world, clientX, clientY } = params;
        if (!world && (clientX === undefined || clientY === undefined)) return undefined;
        const [x, y] = world ? toScreen(deps, world.x, world.y) : [clientX!, clientY!];
        return widget.onPointer({
          type: 'wheel',
          x, y,
          deltaX: params.deltaX ?? 0, deltaY: params.deltaY ?? 0,
          native: null,
        } satisfies HudPointerEvent);
      },
    },
  });
}

/**
 * The HUD's input routing as a `Contribution` — bindings and actions, no
 * focus. It declares `claimed` eligibility: the HUD is chrome floating over
 * whatever tool is active, live only for input its own layer claimed.
 *
 * ```tsx
 * const hud = useHud();
 * const hudEntry = useHudContribution(hud);
 * <SceneCanvas ambient={[hudEntry]} … />
 * ```
 *
 * Given a HUD, the entry's `attach` binds it to the canvas the entry is
 * installed on. Without one, the entry routes input only, for a HUD attached
 * some other way (`attachHud`, or `useHud(ref)`).
 *
 * The press protocol alone spans three gesture kinds:
 *
 * - `pointerDown` sends `down` at press time, before the dispatcher knows
 *   whether this becomes a click or a drag. A button that highlights on press
 *   has to know then, not on release.
 * - `click` sends the `up` for a press that never crossed the drag threshold —
 *   the common case for a button.
 * - `drag` pumps `move` and closes with `up` / `cancel`.
 * - A press neither closes (a long-press spent it, a second finger took it
 *   for a pinch, the browser canceled the pointer) gets a `cancel` once the
 *   pointer is released or lost.
 *
 * The other four are one binding each. Every binding gates on both the
 * affordance kind and the hit widget's claim set, so it fires only for input
 * the HUD's own layer claimed *and* the widget under it consumes.
 *
 * It also carries `@weasel-js/loupe`'s `loupe.aim` and `loupe.leave`, which
 * hear every hover and drive each `createLoupe` lens on the HUD: on `hud`, or,
 * without one, on whichever HUD is attached to the canvas the entry is
 * installed on. Those lenses also hear where each press on the canvas begins
 * and ends, which no hover reports.
 */
export function createHudContribution(hud?: Hud, options?: AttachHudOptions): SurfaceContribution {
  return createStyledHudContribution(hud, options?.font, createValueStore(hudStyleFor(options ?? {})));
}

/** {@link createHudContribution} attaching `hud` to draw with what `style` holds, which a theme change writes in place. */
export function createStyledHudContribution(
  hud: Hud | undefined, font: AttachHudOptions['font'], style: ValueStore<HudStyle>,
): SurfaceContribution {
  const surfaces = new Set<object>();
  const presses = createOpenPresses();
  return {
    id: 'weasel-hud',
    attach: (api: CanvasExtensionApi) => {
      const detach = hud ? attachStyledHud(api, hud, font, style) : null;
      const key = surfaceKey(api);
      surfaces.add(key);
      const win = api.element?.ownerDocument.defaultView ?? (typeof window === 'undefined' ? null : window);
      const unwatch = win ? presses.watch(win, hud, loupePressEdges(hud, api)) : null;
      if (hud) api.requestRedraw();
      return () => { surfaces.delete(key); unwatch?.(); detach?.(); };
    },
    eligibility: { claimed: true },
    actions: [
      ...loupeAimActions(hud, surfaces),
      pressAction(presses), releaseAction(presses), dragAction(presses),
      pointAction('hud.doubleClick', 'HUD — double-click widget', 'doubleclick', 'doubleClick'),
      pointAction('hud.contextMenu', 'HUD — right-click widget', 'contextmenu', 'contextMenu'),
      pointAction('hud.longPress', 'HUD — long-press widget', 'longpress', 'longPress'),
      wheelAction(),
    ],
    bindings: [
      { spec: { kind: 'pointerDown', target: { kindOf: hudHitClaiming('pointer') }, mods: ANY_MODS }, actionId: 'hud.press', opts: { id: 'weasel-hud.press' } },
      { spec: { kind: 'click', target: { kindOf: hudHitClaiming('pointer') }, mods: ANY_MODS }, actionId: 'hud.release', opts: { id: 'weasel-hud.release' } },
      { spec: { kind: 'drag', target: { kindOf: hudHitClaiming('pointer') }, mods: ANY_MODS }, actionId: 'hud.drag', opts: { id: 'weasel-hud.drag' } },
      { spec: { kind: 'doubleClick', target: { kindOf: hudHitClaiming('doubleClick') }, mods: ANY_MODS }, actionId: 'hud.doubleClick', opts: { id: 'weasel-hud.doubleClick' } },
      { spec: { kind: 'contextMenu', target: { kindOf: hudHitClaiming('contextMenu') }, mods: ANY_MODS }, actionId: 'hud.contextMenu', opts: { id: 'weasel-hud.contextMenu' } },
      { spec: { kind: 'longPress', target: { kindOf: hudHitClaiming('longPress') }, mods: ANY_MODS }, actionId: 'hud.longPress', opts: { id: 'weasel-hud.longPress' } },
      { spec: { kind: 'wheel', target: { kindOf: hudHitClaiming('wheel') }, mods: ANY_MODS }, actionId: 'hud.wheel', opts: { id: 'weasel-hud.wheel' } },
    ],
  };
}
