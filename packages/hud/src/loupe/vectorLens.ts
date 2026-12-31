import {
  createViewportLayer, planCommandSample, type CanvasViewHandle, type LayerSamplePlan, type RenderLayer,
  type SceneCanvasApi, type ViewAt,
} from '@weasel-js/core';
import { viewScreenToWorld, type View } from '@weasel-js/geom';
import type { DrawCommand } from '@weasel-js/renderer';
import { loupeInnerView, type LoupePoint } from '@weasel-js/loupe';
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
  /** The picture last drawn, without what is behind it, to be sampled at canvas point `p`; null before one is drawn. */
  shownAt(p: LoupePoint): LayerSamplePlan | null;
  /** {@link shownAt} where that picture shows the canvas's point `at`; null where it shows it nowhere. */
  showing(at: LoupePoint): LayerSamplePlan | null;
  /** The lens interior. */
  draw(ctx: HudContentCtx): DrawCommand[];
  /** Takes the lens's view off its canvas. */
  remove(): void;
}

/** How a vector lens is set up; read once, as it is made. */
export interface VectorLensSetup {
  /** The canvas the lens becomes a view on; without one it draws `source` itself. */
  host: LensHost | undefined;
  /** With a `host`, the ids of the layers it narrows the view under the aim to. */
  source: RenderLayer<unknown>[] | undefined;
  interactive: boolean;
  win: WindowWidget;
  aim: () => { x: number; y: number };
  factor: () => number;
  /** The command painting what is behind the magnified content. */
  backdrop: (ctx: HudContentCtx) => DrawCommand;
}

export function createVectorLens(setup: VectorLensSetup): VectorLens {
  const { host, source, interactive, win, aim, factor, backdrop } = setup;
  // The window's id is unique to its loupe, so two lenses on one canvas never
  // take each other's view.
  const viewId = `${win.id}:lens`;
  const aimedView = () => host?.viewAt?.(aim(), { except: viewId }) ?? null;
  const innerView = (outer: View, rect: WidgetBounds): View => lensCamera(aim(), aimedView(), outer, rect, factor());

  const named = source && new Set(source.map((l) => l.id));
  let lens: CanvasViewHandle | null = host ? host.addView({
    id: viewId,
    label: 'Loupe',
    bounds: () => (win.hidden || win.disposed === true ? NO_RECT : win.contentRect),
    view: (outer) => innerView(outer, win.contentRect),
    paint: false,
    interactive,
    ...(win.shape ? { shape: win.shape } : {}),
    follows: () => aimedView()?.id ?? null,
    ...(named ? { layers: (painted) => painted.filter((l) => named.has(l.id)) } : {}),
  }) : null;

  /** The picture's commands, in canvas CSS px. */
  const pictureOf = (ctx: HudContentCtx): DrawCommand[] => {
    if (host) return lens?.draw(ctx.data, ctx.view, ctx.dims) ?? [];
    // A fresh lens per frame: CreateViewportLayerOptions.view is static, and the
    // inner view moves with the pointer.
    return createViewportLayer<unknown>({
      id: viewId,
      label: 'Loupe content',
      source: source ?? [],
      view: innerView(ctx.view, ctx.rect),
      bounds: () => ctx.rect,
      ...(win.shape ? { shape: win.shape } : {}),
    }).draw(ctx.data, ctx.view, ctx.dims);
  };

  /** What the last frame drew, and how. */
  let shown: { commands: DrawCommand[]; ctx: HudContentCtx; aim: LoupePoint; factor: number } | undefined;
  const shownAt = (p: LoupePoint): LayerSamplePlan | null => {
    // A drawn picture is at least its viewport's group: with none, the view has not mounted.
    if (!shown?.commands.length) return null;
    const { commands, ctx } = shown;
    return planCommandSample(() => commands, { view: ctx.view, dims: ctx.dims, point: p });
  };
  return {
    aimedView,
    shownAt,
    showing(at) {
      if (!shown) return null;
      const { rect } = shown.ctx;
      const dx = (at.x - shown.aim.x) * shown.factor, dy = (at.y - shown.aim.y) * shown.factor;
      if (Math.abs(dx) >= rect.width / 2 || Math.abs(dy) >= rect.height / 2) return null;
      return shownAt({ x: rect.x + rect.width / 2 + dx, y: rect.y + rect.height / 2 + dy });
    },
    draw(ctx) {
      const commands = pictureOf(ctx);
      shown = { commands, ctx, aim: aim(), factor: factor() };
      return [backdrop(ctx), ...commands];
    },
    remove() {
      lens?.remove();
      lens = null;
      shown = undefined;
    },
  };
}
