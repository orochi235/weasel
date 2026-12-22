import { viewScreenToWorld, viewWorldToScreen, type RenderLayer, type SceneCanvasApi, type View } from '@weasel-js/core';
import type { DrawCommand } from '@weasel-js/core/renderer';
import { createLoupeModel, type LoupeAimMode, type LoupeMode, type LoupeModel, type LoupeSurface } from '@weasel-js/loupe';
import type { Hud } from '../hud';
import type { WindowShapeKind, WindowWidget } from '../widgets/window/window';
import type { HudContentCtx, WidgetBounds } from '../widget';
import { createContentWatch } from './contentWatch';
import { createLoupeColors } from './loupeColors';
import { lensAimInput } from './aimInput';
import { createPixelReadback } from './pixelReadback';
import { createVectorLens } from './vectorLens';
import { registerLoupe } from './loupeRoutes';
import { addLoupeControls } from './lensControls';
import type { GlyphSource } from '../glyph';
import type { IconSpec } from '@weasel-js/icons';
import type { Rect } from '@weasel-js/geom';
import { solidFill } from '@weasel-js/paint';

export type { LoupeAimMode, LoupeMode };

/** Options for `createLoupe` shared by a plain lens and an interactive one. */
export interface LoupeBaseOptions {
  hud: Hud;
  /** The canvas pixel mode reads back from. Supplies the GL context and the
   *  drawing-buffer dimensions. */
  canvas: HTMLCanvasElement;
  /** The element the aim's client coords are measured against: the one the
   *  canvas's dispatcher listens on. Defaults to `canvas`, which is right
   *  whenever the canvas is also the thing under the pointer. */
  input?: HTMLElement;
  /** The rect of `canvas` the magnified picture occupies, in its CSS px — the
   *  one the aim is relative to. Pass `CanvasExtensionApi.getSurfaceRect` for
   *  a pane painted into a shared canvas. Defaults to `views.getSurfaceRect`
   *  when the lens is a view, and to the whole canvas otherwise. */
  region?: () => Rect;
  requestRedraw: () => void;
  /**
   * The version of what the canvas paints, read on every landed frame: when it moves, a lens whose aim has not
   * reads the framebuffer and the color under it again. Pass `CanvasExtensionApi.getPaintedVersion`. Defaults to
   * `views.getPaintedVersion` when the lens is a view. Without one the lens follows an edit under a parked aim
   * only in vector mode, or when told through `refresh()`; a camera move it follows either way.
   */
  contentVersion?: () => number;
  /** The canvas's camera, read live, which a pin holds its world point through. Pass `CanvasExtensionApi.getView`.
   *  Without one, the camera the lens last drew through, a frame behind a pan. */
  camera?: () => View;
  mode?: LoupeMode;
  /** What the aim follows: the pointer, or a pin on the content. Default `'follow'`. */
  aimMode?: LoupeAimMode;
  factor?: number;
  /**
   * The lens's outline. `'round'`, the default, is a bare circle moved by its interior (or, for an `interactive`
   * lens, a grip ring inside its rim) and resized from its rim, with no titlebar or close box. `'rect'` is the older
   * titled window; prefer the round lens unless the lens must carry a title or be closed from its own chrome.
   */
  shape?: WindowShapeKind;
  /** Ring the lens with a zoom, a Vector | Pixel switch and a pin, shown while the pointer is near it. Default `true`. */
  controls?: boolean;
  /** The factors the zoom stops at, ascending. Default `LOUPE_FACTOR_STOPS`, 1× to 64× in doublings. */
  zoomStops?: readonly number[];
  /** Where the icons in `modeIcons` are drawn from: the app's icon registry. */
  icons?: GlyphSource;
  /** An icon for each mode, set before its caption on the mode switch. */
  modeIcons?: Partial<Record<LoupeMode, IconSpec>>;
  /** The pin's icon on the ring, from `icons`; without one a plain needle is drawn. */
  pinIcon?: IconSpec;
  /** Called when the lens's own pin pins its aim or lets it follow again. */
  onAimModeChange?: (mode: LoupeAimMode) => void;
  /** Called when the lens's own switch changes its mode. */
  onModeChange?: (mode: LoupeMode) => void;
  /** Called when the lens's own zoom changes its factor. */
  onFactorChange?: (factor: number) => void;
  /** Where the lens starts. A round lens takes the smaller side and stays square. */
  bounds?: WidgetBounds;
  title?: string;
  /** For a `'rect'` lens, draw the window's titlebar and close box. Default `true`. Pass `false`
   *  for a bare lens; the interior then doubles as the move handle, or, for an
   *  `interactive` lens, a grip strip across its top does. */
  titlebar?: boolean;
  /** Called with the hex color under the aim point whenever it changes.
   *  Vector mode with a `source` samples exactly: the source layers drawn
   *  again at the aim, at the canvas's own view and pixel ratio, so nothing
   *  painted over them answers. Otherwise — pixel mode, or a lens over the
   *  canvas's whole stack — it reads the framebuffer, chrome and all. `null`
   *  where nothing is drawn under the aim. */
  onColorChange?: (hex: string | null) => void;
  /** Fired when a click inside the lens picks a color — an eyedropper on the
   *  magnified surface. Where the color goes is the consumer's: the loupe
   *  reports the pick and nothing else. An `interactive` lens gives its clicks
   *  to the canvas, so only `pick()` reaches this. */
  onPick?: (hex: string) => void;
  /** Fired by the window's close box. The window does not hide itself —
   *  whoever owns the loupe's visibility decides what closing means. */
  onClose?: () => void;
  /** Backdrop painted behind the magnified content in both modes, so the
   *  outer canvas does not show through where the lens is empty. Defaults to
   *  the theme's surface color. */
  background?: string;
}

/** Options for `createLoupe`. */
export type LoupeOptions = LoupeBaseOptions & (
  | {
      /** Layers re-rendered through the magnified inner view in vector mode. */
      source: RenderLayer<unknown>[];
      views?: undefined;
      interactive?: false;
    }
  | {
      /**
       * The canvas, as a host for views. The lens becomes a view on it: vector
       * mode paints the canvas's own stack — scene and selection chrome — and
       * the lens can take input. It magnifies the camera of whatever view is
       * under its aim: aimed over a `<CanvasView>` panel, it shows and edits
       * that panel's world at the panel's zoom times its own factor, painting
       * and picking only the layers the panel does. A host without `viewAt`
       * gets the canvas's camera and stack wherever it aims.
       */
      views: Pick<SceneCanvasApi, 'addView' | 'getSurfaceRect'> & Partial<Pick<SceneCanvasApi, 'getPaintedVersion' | 'viewAt'>>;
      /** Narrows what vector mode paints. Defaults to the canvas's stack. */
      source?: RenderLayer<unknown>[];
      /**
       * Route input inside the lens to what it shows: a press selects the node
       * magnified under the pointer, and a drag moves it by the pointer travel
       * divided by the magnification. Default `false` — the window keeps its
       * interior, and a click there picks a color.
       */
      interactive?: boolean;
    }
);

const backdropOf = (ctx: HudContentCtx, color: string): DrawCommand => ({
  kind: 'path',
  path: { kind: 'rect', ...ctx.rect },
  fill: solidFill(color),
});

/** What the loupe model reads of the window it magnifies into. `changed` hears that the model changed what the lens
 *  shows; `camera` is the canvas's, which a pin is held in the world of. */
function createLensSurface(
  win: WindowWidget, sample: LoupeSurface['sample'], changed: () => void, subscribeFrame: Hud['subscribeFrame'],
  camera: () => View,
): LoupeSurface {
  return {
    worldAt: (p) => viewScreenToWorld(camera(), p),
    pointFor: (w) => viewWorldToScreen(camera(), w),
    lens: () => win.contentRect,
    covers: (p) => win.hitTest(p.x, p.y) || (win.passes?.(p.x, p.y) ?? false),
    sample,
    hidden: () => win.hidden,
    gone: () => win.disposed === true,
    changed,
    subscribeFrame,
  };
}

/** Control surface for a live loupe: where it is aimed, how it magnifies,
 *  what color it is over, and the window it lives in. */
export interface LoupeHandle {
  readonly window: WindowWidget;
  readonly mode: LoupeMode;
  readonly aimMode: LoupeAimMode;
  readonly factor: number;
  /** Where the lens is aimed, in screen-space CSS px relative to the canvas: the last aim, or where its pin stands
   *  now. */
  readonly aim: { x: number; y: number };
  /** Hex color under the aim point, on the first frame to land after the aim:
   *  drawn again from the source layers in vector mode with a `source`, otherwise
   *  read off the framebuffer. `null` until then, or when the GL context
   *  is unavailable. */
  readonly color: string | null;
  setMode(mode: LoupeMode): void;
  setFactor(factor: number): void;
  /** Pin the aim at the world point under it, held there as the camera moves; or let it follow the pointer again. A
   *  pin holds the canvas's own camera: over a `<CanvasView>` panel with a camera of its own, it follows the canvas's. */
  setAimMode(mode: LoupeAimMode): void;
  /** Pin the aim at the world point under screen point `p`. */
  pinAt(p: { x: number; y: number }): void;
  /** Aim at a screen point. Ignored while the point is over the window —
   *  that is the freeze rule that makes the borders reachable. */
  aimAt(p: { x: number; y: number }): void;
  /** Sample the color the lens is showing at `p` — a screen point inside the
   *  lens — and report it to `onPick`. Omit `p` to pick at the aim point.
   *  Returns the hex, or `null` when the framebuffer cannot answer for that
   *  point, including before any frame has landed. Leaves the aim, and
   *  `color`, alone. */
  pick(p?: { x: number; y: number }): string | null;
  /** Ask for a paint, and on the frame that lands read the picture and the color under the aim again: what is
   *  under the aim changed in a way no `contentVersion` reports. */
  refresh(): void;
  dispose(): void;
}

/** How opaque the magnified picture is while the lens is moved, or aimed where nothing is drawn. */
const SEE_THROUGH_ALPHA = 0.35;

/** Where a lens of each shape starts when told nothing. */
const DEFAULT_BOUNDS: Record<WindowShapeKind, WidgetBounds> = {
  // Clear of the canvas's edge by the ring of controls round it.
  round: { x: 48, y: 48, width: 200, height: 200 },
  rect: { x: 24, y: 24, width: 220, height: 200 },
};

/** The HUD window a lens lives in: titled or bare, round or not, its interior claimed for picking or passed through. */
function lensWindow(
  opts: LoupeOptions, interactive: boolean, content: (ctx: HudContentCtx) => DrawCommand[],
  resized: () => void, pick: (p: { x: number; y: number }) => void,
): WindowWidget {
  const shape = opts.shape ?? 'round';
  const b = opts.bounds ?? DEFAULT_BOUNDS[shape];
  return opts.hud.window({
    id: `weasel-loupe-${++loupeCount}`,
    x: b.x, y: b.y, width: b.width, height: b.height,
    title: opts.title ?? 'Loupe',
    shape,
    titlebar: opts.titlebar,
    content,
    interior: interactive ? 'pass' : 'claim',
    onResize: resized,
    ...(interactive ? {} : { onContentClick: pick }),
    ...(opts.onClose ? { onClose: opts.onClose } : {}),
  });
}

/** Numbers each loupe, so its window and lens view take ids of their own. */
let loupeCount = 0;

/**
 * Build a magnifier: a HUD window whose interior shows the canvas around an
 * aim point, enlarged. Adds the window to the HUD; `dispose` removes it again.
 * It follows the pointer through the HUD's contribution, whose `loupe.aim`
 * drives every loupe on the HUD.
 */
export function createLoupe(opts: LoupeOptions): LoupeHandle {
  const { hud, canvas: element, requestRedraw } = opts;
  const host = opts.views;
  const interactive = host !== undefined && opts.interactive === true;
  const input = opts.input ?? element;
  let disposed = false;

  const shape = opts.shape ?? 'round';

  /** The canvas's camera, as the lens last drew through it. */
  let drewThrough: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
  const watch = createContentWatch(opts.contentVersion ?? host?.getPaintedVersion);
  let refreshAsked = false;
  let colorWanted = true;
  let colorPending = false;

  const content = (ctx: HudContentCtx): DrawCommand[] => {
    watch.drew(ctx.view);
    drewThrough = ctx.view;
    const picture = model.mode === 'vector' ? vector.draw(ctx) : pixels.draw(ctx, backdrop(ctx));
    // See-through while it moves, so what it is moved over shows, and while it has nothing under its aim to show.
    return win.moving || model.color === null ? [{ kind: 'group', alpha: SEE_THROUGH_ALPHA, children: picture }] : picture;
  };

  const backdropColor = (ctx: HudContentCtx): string =>
    opts.background ?? ctx.tokens['--wzl-surface'];
  const backdrop = (ctx: HudContentCtx): DrawCommand => backdropOf(ctx, backdropColor(ctx));

  const pixels = createPixelReadback(element, () => (opts.region ?? host?.getSurfaceRect)?.(), (later) => {
    if (later) model.resample();
    requestRedraw();
  });
  // `gl.readPixels` outside a landed paint returns the *previous* frame, so an
  // aim only marks the lens dirty; the read itself happens in the frame
  // subscriber below, on the frame that painted.
  const scheduleRefresh = () => {
    if (model.mode === 'pixel') pixels.want();
    else colorWanted = true;
  };

  const colors = createLoupeColors({
    pixel: pixels.pixel,
    exactAt: (at) => model.mode === 'vector' ? vector.exactAt(at) : null,
  });

  const win = lensWindow(opts, interactive, content, scheduleRefresh, (p) => { pick(p); });

  const surface = createLensSurface(
    win, colors.sample, () => { scheduleRefresh(); requestRedraw(); }, hud.subscribeFrame, opts.camera ?? (() => drewThrough),
  );

  // Subscribed ahead of the model, so the frame that lands first is already
  // readable by the time the model samples on it.
  let wasHidden = win.hidden;
  let capturedSize: { width: number; height: number } | undefined;
  const unsubscribeFrame = hud.subscribeFrame(() => {
    // A window taken off the HUD takes its loupe with it, on the frame its removal asks for.
    if (win.disposed === true) { model.dispose(); return; }
    pixels.land();
    // Shown or hidden, the lens reads its aim afresh: a hidden one reads nothing.
    const shownChanged = win.hidden !== wasHidden;
    wasHidden = win.hidden;
    if (watch.changed() || refreshAsked || shownChanged) {
      refreshAsked = false;
      scheduleRefresh();
      model.resample();
    }
    if (win.hidden) return;
    if (model.mode === 'vector') {
      if (!opts.source && colorWanted && !colorPending && !surface.covers(model.aim)) {
        colorWanted = false;
        colorPending = pixels.readColor(model.aim, () => {
          colorPending = false;
          if (model.mode !== 'vector' || win.hidden) return;
          if (colorWanted) requestRedraw();
          else model.resample();
        });
      }
      return;
    }
    const rect = win.contentRect;
    if (capturedSize?.width !== rect.width || capturedSize.height !== rect.height) pixels.want();
    if (!pixels.due()) return;
    capturedSize = rect;
    pixels.read(model.aim, rect.width, rect.height, model.factor);
  });

  const model: LoupeModel = createLoupeModel({
    surface,
    ...(opts.mode ? { mode: opts.mode } : {}),
    ...(opts.aimMode ? { aimMode: opts.aimMode } : {}),
    ...(opts.factor !== undefined ? { factor: opts.factor } : {}),
    onColorChange: (hex) => {
      requestRedraw();
      opts.onColorChange?.(hex);
    },
    ...(opts.onPick ? { onPick: opts.onPick } : {}),
    onDispose: () => teardown(),
  });

  const vector = createVectorLens({
    host, source: opts.source, interactive, win,
    aim: () => model.aim, factor: () => model.factor, background: backdropColor, backdrop,
  });

  const unregister = registerLoupe(hud, lensAimInput(input, {
    aimAt: (p) => model.aimAt(p),
    pointerAt: (p) => controls?.pointerAt(p),
    leave: () => controls?.leave(),
    holds: (p) => interactive && surface.covers(p),
  }));

  const controls = opts.controls === false ? null : addLoupeControls(opts, win, model, shape === 'round');

  const teardown = () => {
    disposed = true;
    controls?.remove();
    unsubscribeFrame();
    unregister();
    vector.remove();
    pixels.dispose();
    colors.dispose();
  };

  const pick = (p?: { x: number; y: number }) => {
    if (!p) return model.pick();
    if (disposed || win.disposed || win.hidden || win.zoneAt(p.x, p.y) !== 'content') return null;
    if (model.mode === 'vector') return model.pick(p);
    const rect = win.contentRect;
    const hex = pixels.pick({ x: (p.x - rect.x) / rect.width, y: (p.y - rect.y) / rect.height });
    if (hex !== null) opts.onPick?.(hex);
    return hex;
  };

  return handleOver(win, model, pick, () => {
    if (disposed) return;
    refreshAsked = true;
    requestRedraw();
  });
}

/** The handle a loupe hands out: its model, through its window. */
function handleOver(win: WindowWidget, model: LoupeModel, pick: LoupeHandle['pick'], refresh: () => void): LoupeHandle {
  return {
    window: win,
    get mode() { return model.mode; },
    get aimMode() { return model.aimMode; },
    get factor() { return model.factor; },
    get aim() { return model.aim; },
    get color() { return model.color; },
    setMode: model.setMode,
    setFactor: model.setFactor,
    setAimMode: model.setAimMode,
    pinAt: model.pinAt,
    aimAt: model.aimAt,
    pick,
    refresh,
    dispose() {
      // The window first: a drag of the lens's controls puts the model back as the window goes.
      win.dispose();
      model.dispose();
    },
  };
}
