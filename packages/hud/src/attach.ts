import type { Hud } from './hud';
import type { HudHost } from './host';
import { recordHudOn } from './loupe/loupeRoutes';
import type { CanvasExtensionApi, RenderLayer, LayerHit } from '@weasel-js/core';
import type { ClaimableGesture } from '@weasel-js/gestures';
import type { View } from '@weasel-js/geom';
import { viewToTransform } from '@weasel-js/core';
import { worldToScreen } from '@weasel-js/core';
import { DEFAULT_FONT_FAMILY, type FontAtlasUrls } from './fonts/registerDefaultFont';
import { onDefaultFont } from './fonts/defaultFontWaiters';
import { claimsOf, cursorOf, type Widget, type HudDrawCtx } from './widget';
import type { HudHitPayload } from './tool';
import { resolveTheme, weaselTheme, type ColorSourceContext, type ResolvedTheme } from '@weasel-js/theme';
import { createValueStore, type ValueStore } from '@weasel-js/registry';
import type { InlineDirection } from '@weasel-js/ui-logic';
import type { ColorSource } from '@weasel-js/paint';
import { hudColor } from './colors';
import { wireFocus } from './domFocus';
import { createHover } from './hover';
import { onHud } from './openPresses';
import { createLayerDeps } from './layerDeps';
import { createLayerDraw } from './layerDraw';

/** Options for `attachHud`. */
export interface AttachHudOptions {
  /** Resolved theme the widgets draw with. Defaults to the built-in theme's
   *  default mode; pass `useTheme().resolved` to follow a live theme. */
  readonly theme?: ResolvedTheme;
  /** What a widget's color sources resolve against: a theme, the tint list a
   *  numeric `tint` indexes, and a palette — `useTheme()`'s value is one.
   *  Defaults to the built-in theme and its list, resolved against `theme`. */
  readonly tints?: ColorSourceContext;
  /**
   * Where the text a widget draws without naming a family comes from.
   *
   * - A family name: that family, already registered by the host. The HUD
   *   fetches nothing.
   * - A `{ metricsUrl, atlasUrl }` pair: the HUD's own family, registered from
   *   the host's copy of the atlas rather than the bundled one.
   *
   * Unset, the bundled atlas is fetched and registered.
   *
   * The pair and the bundled atlas register one family that every HUD on a
   * page shares, so `attachHud` throws where another HUD registered it from
   * other URLs.
   */
  readonly font?: string | FontAtlasUrls;
  /** Which way the HUD reads. Unset, it reads the way the canvas element does, as CSS computes its `direction`, asked
   *  each time the canvas draws. */
  readonly direction?: InlineDirection;
}

/** The theme a bound HUD draws with, and the color resolution its widgets' color sources go through. */
export interface HudStyle {
  readonly tokens: ResolvedTheme;
  readonly color: (source: ColorSource) => string | undefined;
  /** Unset, the canvas element's own. */
  readonly direction?: InlineDirection;
}

/** The style `options` give: their theme and tints, else the built-in theme's, and their direction. */
export function hudStyleFor(options: Pick<AttachHudOptions, 'theme' | 'tints' | 'direction'>): HudStyle {
  const tokens = options.theme ?? resolveTheme(weaselTheme);
  return {
    tokens, color: hudColor(options.tints ?? { theme: weaselTheme, resolved: tokens }),
    ...(options.direction ? { direction: options.direction } : {}),
  };
}

/** `style`, reading the way `element` does where it names no direction. */
function directedStyle(style: ValueStore<HudStyle>, element: Element | null | undefined): { get(): Required<HudStyle> } {
  const computed = element?.ownerDocument.defaultView?.getComputedStyle(element);
  let last: HudStyle | null = null;
  let held: Required<HudStyle> | null = null;
  return {
    get() {
      const now = style.get();
      const direction = now.direction ?? (computed?.direction === 'rtl' ? 'rtl' : 'ltr');
      if (held === null || now !== last || held.direction !== direction) {
        last = now;
        held = { ...now, direction };
      }
      return held;
    },
  };
}

/**
 * Bind a HUD to a canvas: register its render layer, route pointer input to
 * the widget under the cursor, and register the default font. Returns
 * the detach function, which ends this attachment alone: called again, it does nothing.
 *
 * Throws if the HUD is already attached — a HUD belongs to one canvas at a
 * time — or if its `font` pair differs from the one another HUD registered.
 */
export function attachHud(
  api: CanvasExtensionApi,
  hud: Hud,
  options: AttachHudOptions = {},
): () => void {
  return attachStyledHud(api, hud, options.font, createValueStore(hudStyleFor(options)));
}

/** {@link attachHud} drawing with what `style` holds, read each frame: a new style restyles the HUD in place,
 *  keeping its focus, open menus, and edits, where a re-attach would clear them. */
export function attachStyledHud(
  api: CanvasExtensionApi, hud: Hud, font: AttachHudOptions['font'], style: ValueStore<HudStyle>,
): () => void {
  const detach = bindHud(api, hud, font, style);
  // Recorded so a HUD entry built without this HUD finds its loupes.
  const forget = recordHudOn(api, hud);
  let over = false;
  return () => {
    // A second call would tear down whatever the HUD is attached to by then.
    if (over) return;
    over = true;
    forget();
    detach();
  };
}

/** What lies under a point: the topmost widget that takes any gesture there, and for each gesture, the topmost
 *  widget that claims it. */
interface HudHits {
  top: Widget;
  claimants: Partial<Record<ClaimableGesture, Widget>>;
}

/** The widgets under `(sx, sy)`, walking down from the top: a gesture one widget declines goes on to the widgets
 *  beneath it. Null where none takes a gesture there, or where a widget lets the point pass before one does. */
function hitsAt(hud: Hud, sx: number, sy: number): HudHits | null {
  const list = hud.widgets();
  let top: Widget | null = null;
  const claimants: Partial<Record<ClaimableGesture, Widget>> = {};
  for (let i = list.length - 1; i >= 0; i--) {
    const w = list[i];
    if (w.hidden) continue;
    if (w.passes?.(sx, sy)) break;
    // Decoration is skipped rather than downgraded: a hit at all would let
    // `hud.press` consume the press, and the walk has to keep descending to
    // whatever is beneath — another widget, or the scene.
    const claims = claimsOf(w);
    if (claims.length === 0 || !w.hitTest(sx, sy)) continue;
    top ??= w;
    for (const kind of claims) claimants[kind] ??= w;
  }
  return top && { top, claimants };
}

function bindHud(api: CanvasExtensionApi, hud: Hud, font: AttachHudOptions['font'], style: ValueStore<HudStyle>): () => void {
  if (hud.attached) {
    throw new Error('weasel-hud: this HUD is already attached to a canvas.');
  }

  // Register the default font. It loads when a widget first lays out text,
  // which lays out as nothing until then. A named family is the host's to have
  // registered, so there is nothing to fetch and nothing to wait for.
  const defaultFont = typeof font === 'string' ? font : DEFAULT_FONT_FAMILY;
  const unwait = typeof font === 'string' ? () => {} : onDefaultFont(font, () => { api.requestRedraw(); });

  const hitAt = (sx: number, sy: number): Widget | null => hitsAt(hud, sx, sy)?.top ?? null;
  const hover = createHover(() => api.requestRedraw(), (w) => onHud(hud, w));

  const layerDeps = createLayerDeps(hud);
  const directed = directedStyle(style, api.element);
  const depsCtx: HudDrawCtx = { dims: { width: 0, height: 0 }, defaultFont, ...directed.get() };
  const layer: RenderLayer<unknown> = {
    id: 'weasel-hud',
    label: 'HUD',
    space: 'screen',
    deps: (_data, _view, dims) => {
      const { tokens, color, direction } = directed.get();
      depsCtx.direction = direction;
      depsCtx.dims = dims;
      depsCtx.tokens = tokens;
      depsCtx.color = color;
      depsCtx.focusVisible = hud.focusVisible;
      return layerDeps(depsCtx);
    },
    draw: createLayerDraw(hud, defaultFont, directed),
    hitTest: (worldX, worldY, _data, view, _dims): LayerHit | null => {
      // Convert world to screen so we can hit-test widget bounds.
      const t = viewToTransform(view);
      const [sx, sy] = worldToScreen(worldX, worldY, t);
      const hits = hitsAt(hud, sx, sy);
      if (!hits) return null;
      const cursor = cursorOf(hits.top, sx, sy);
      // Report which widget each gesture goes to. `<SceneCanvas>` folds this
      // into its `affordanceAt` thunk, so the hit reaches actions as an
      // `AffordanceHit` of kind `layer:weasel-hud` carrying this payload.
      // Exclusive and floating: hud chrome floats over the scene, so a press on it is not a press on whatever sits
      // underneath, even for a tool that reaches through the document's chrome.
      return {
        initialScratch: { widget: hits.top, claimants: hits.claimants, hud },
        strength: 'exclusive',
        floats: true,
        claimedKinds: Object.keys(hits.claimants) as ClaimableGesture[],
        ...(cursor !== undefined ? { cursor } : {}),
      } satisfies LayerHit<HudHitPayload>;
    },
    onUncapturedMove: (worldX, worldY, evt, view: View) => {
      const t = viewToTransform(view);
      const [sx, sy] = worldToScreen(worldX, worldY, t);
      hover.move(hitAt(sx, sy), sx, sy, evt);
    },
    onUncapturedLeave: () => { hover.leave(); },
  };

  const detachLayer = api.registerLayer(layer);
  const pressedAt = (cx: number, cy: number) => {
    // Through the canvas, as a press is routed: a hidden HUD, or one under another layer that takes the press, gets none.
    const at = api.clientToWorld(cx, cy);
    const payload = at && api.hitTestExtras(...at)?.hit.initialScratch as Partial<HudHitPayload> | undefined;
    return payload?.hud === hud ? payload.claimants?.pointer ?? null : null;
  };
  const detachFocus = api.element ? wireFocus(api.element, hud, pressedAt, () => api.isLayerPainted(layer)) : () => {};

  hud.bind(canvasHost(api));
  const unstyle = style.subscribe(() => { api.requestRedraw(); });

  return () => {
    unwait();
    unstyle();
    // Widgets outlive the attachment. Leaving one believing the pointer is
    // still over it strands it painted as hovered, and a re-attach starts
    // with nothing hovered so it never sees the leave.
    hover.clear();
    // Ahead of `detachFocus`, so the mirror, the live region, and a running composition hear the blur it makes.
    hud.unbind();
    detachFocus();
    detachLayer();
  };
}

/** The host a canvas gives its HUD: its redraw and frames, its element's CSS pixels as the HUD's space, and its window. */
function canvasHost(api: CanvasExtensionApi): HudHost {
  return {
    requestRedraw: api.requestRedraw,
    subscribeFrame: api.subscribeFrame,
    toCanvas: (client) => {
      const at = clientToHud(api, client.x, client.y);
      return at && { x: at[0], y: at[1] };
    },
    size: () => {
      const { width, height } = api.getSurfaceRect();
      return { width, height };
    },
    window: () => api.element?.ownerDocument.defaultView ?? null,
  };
}

/** A client point in the HUD's space, through the canvas's own `clientToWorld` (and any override it was given) and
 *  its view, as the layer's hit-test maps it. Null where the canvas maps it nowhere. */
function clientToHud(api: CanvasExtensionApi, clientX: number, clientY: number): [number, number] | null {
  const at = api.clientToWorld(clientX, clientY);
  return at && worldToScreen(at[0], at[1], viewToTransform(api.getView()));
}
