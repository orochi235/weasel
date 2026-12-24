import {
  createViewportLayer, viewScreenToWorld,
  type CanvasViewHandle, type LayerSampleArgs, type RenderLayer, type SceneCanvasApi, type View, type ViewAt,
} from '@weasel-js/core';
import type { DrawCommand } from '@weasel-js/core/renderer';
import { loupeInnerView } from '@weasel-js/loupe';
import type { WindowWidget } from '../widgets/window/window';
import type { HudContentCtx, WidgetBounds } from '../widget';

/** The canvas a lens can be a view on. */
export type LensHost = Pick<SceneCanvasApi, 'addView' | 'getSurfaceRect'> & Partial<Pick<SceneCanvasApi, 'getPaintedVersion' | 'viewAt'>>;

/** Where an interactive lens routes while its window is hidden or gone: nowhere. */
const NO_RECT = { x: 0, y: 0, width: 0, height: 0 };

/** The lens camera aimed at `aim`: magnifying the view under it, or the
 *  canvas's own camera `outer` where no view is. */
function lensCamera(
  aim: { x: number; y: number }, under: ViewAt | null, outer: View, rect: WidgetBounds, factor: number,
): View {
  if (under && under.id !== null) {
    const world = viewScreenToWorld(under.view, { x: aim.x - under.rect.x, y: aim.y - under.rect.y });
    return loupeInnerView(world, under.view, rect, factor);
  }
  return loupeInnerView(viewScreenToWorld(outer, aim), outer, rect, factor);
}

/** What a vector-mode lens shows: the canvas's layers drawn again through a magnified camera. */
export interface VectorLens {
  /** The view under the aim, the lens's own aside; null where none is or the host cannot say. */
  aimedView(): ViewAt | null;
  exactAt(at: { x: number; y: number }): LayerSampleArgs | null;
  /** The lens interior. */
  draw(ctx: HudContentCtx): DrawCommand[];
  /** Takes the lens's view off its canvas. */
  remove(): void;
}

/** How a vector lens is set up; read once, as it is made. */
export interface VectorLensSetup {
  /** The canvas the lens becomes a view on; without one it draws `source` itself. */
  host: LensHost | undefined;
  source: RenderLayer<unknown>[] | undefined;
  interactive: boolean;
  win: WindowWidget;
  aim: () => { x: number; y: number };
  factor: () => number;
  /** The color behind the magnified content, and the command painting it. */
  background: (ctx: HudContentCtx) => string;
  backdrop: (ctx: HudContentCtx) => DrawCommand;
}

export function createVectorLens(setup: VectorLensSetup): VectorLens {
  const { host, source, interactive, win, aim, factor, background, backdrop } = setup;
  // The window's id is unique to its loupe, so two lenses on one canvas never
  // take each other's view.
  const viewId = `${win.id}:lens`;
  const aimedView = () => host?.viewAt?.(aim(), { except: viewId }) ?? null;
  const innerView = (outer: View, rect: WidgetBounds): View => lensCamera(aim(), aimedView(), outer, rect, factor());

  let lens: CanvasViewHandle | null = host ? host.addView({
    id: viewId,
    label: 'Loupe',
    bounds: () => (win.hidden || win.disposed === true ? NO_RECT : win.contentRect),
    view: (outer) => innerView(outer, win.contentRect),
    paint: false,
    interactive,
    follows: () => aimedView()?.id ?? null,
    ...(source ? { layers: () => source } : {}),
  }) : null;

  let frame: HudContentCtx | undefined;
  return {
    aimedView,
    exactAt(at) {
      if (!source || !frame) return null;
      const { rect, view, data, dims } = frame;
      const stack = lens?.content(data, view, dims);
      if (host && !stack) return null;
      const center = aim();
      return {
        layers: stack?.layers ?? source,
        data: stack ? stack.data : data,
        view: stack?.view ?? innerView(view, rect),
        dims: { width: stack?.size.width ?? rect.width, height: stack?.size.height ?? rect.height, dpr: dims.dpr },
        point: { x: rect.width / 2 + (at.x - center.x) * factor(), y: rect.height / 2 + (at.y - center.y) * factor() },
      };
    },
    draw(ctx) {
      frame = ctx;
      if (host) return lens ? [backdrop(ctx), ...lens.draw(ctx.data, ctx.view, ctx.dims)] : [backdrop(ctx)];
      // A fresh lens per frame: CreateViewportLayerOptions.view is static, and the
      // inner view moves with the pointer.
      const picture = createViewportLayer<unknown>({
        id: viewId,
        label: 'Loupe content',
        source: source ?? [],
        view: innerView(ctx.view, ctx.rect),
        bounds: () => ctx.rect,
        background: background(ctx),
      });
      return picture.draw(ctx.data, ctx.view, ctx.dims);
    },
    remove() {
      lens?.remove();
      lens = null;
    },
  };
}
