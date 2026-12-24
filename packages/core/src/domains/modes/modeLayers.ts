import { viewWorldToScreen, type Rect, type View } from '@weasel-js/geom';
import type { ModeDecorations, ReadonlyModeRegistry, WorkspaceVisual } from '@weasel-js/modes';
import type { DrawCommand } from '@weasel-js/renderer';
import type { RenderLayer } from 'core/layers/render';

/** Options for {@link createWorkspaceTintLayer}. */
export interface WorkspaceTintLayerOptions {
  registry: ReadonlyModeRegistry;
  /** The page, in world coordinates. When given, the tint covers only the
   *  workspace around it, each strip fading toward the page edge if the mode
   *  names a gradient. Without it the tint covers the whole canvas. */
  page?: () => Rect | null;
  /** Every page of the document, in world coordinates, `page` among them or not. The tint leaves each one
   *  uncovered, a strip keeping the gradient it has around `page`. Absent, only `page` is left uncovered. */
  pages?: () => readonly Rect[];
  /** Opacity for every mode's tint, in place of its `workspace.intensity`. */
  intensity?: number;
  /** The tint shown in a mode with none of its own, and what announces a change to it. */
  fallback?: { visual: () => WorkspaceVisual | null; subscribe: (fn: () => void) => () => void };
  id?: string;
  label?: string;
}

const DEFAULT_INTENSITY = 0.12;

type Point = { x: number; y: number };
/** A screen box by its edges, which the cuts keep exact where a width would round. */
interface Box { l: number; t: number; r: number; b: number }
/** A box to tint, and the gradient's ends, which stay where its strip put them however it is cut. */
interface TintPiece { box: Box; from: Point; to: Point }

const nonEmpty = (box: Box): boolean => box.r > box.l && box.b > box.t;

/** `rect` within the `W` × `H` canvas, as a screen box in `view`, either way round; null where nothing shows. */
function screenBoxOf(view: View, rect: Rect, W: number, H: number): Box | null {
  const a = viewWorldToScreen(view, rect);
  const c = viewWorldToScreen(view, { x: rect.x + rect.width, y: rect.y + rect.height });
  const box = {
    l: Math.max(0, Math.min(a.x, c.x)), t: Math.max(0, Math.min(a.y, c.y)),
    r: Math.min(W, Math.max(a.x, c.x)), b: Math.min(H, Math.max(a.y, c.y)),
  };
  return nonEmpty(box) ? box : null;
}

/** What is left of `box` once `hole` is cut from it: at most four boxes, none overlapping. */
function subtractBox(box: Box, hole: Box): Box[] {
  const l = Math.max(box.l, hole.l), t = Math.max(box.t, hole.t);
  const r = Math.min(box.r, hole.r), b = Math.min(box.b, hole.b);
  if (r <= l || b <= t) return [box];
  return [
    { l: box.l, t: box.t, r: box.r, b: t },
    { l: box.l, t: b, r: box.r, b: box.b },
    { l: box.l, t, r: l, b },
    { l: r, t, r: box.r, b },
  ].filter(nonEmpty);
}

/** The strips around the shown page `p`, each fading toward it; the whole canvas with no page in view. */
function stripsAround(p: Box | null, W: number, H: number, gradient: WorkspaceVisual['gradient']): TintPiece[] {
  if (!p) {
    const box = { l: 0, t: 0, r: W, b: H };
    return [gradient === 'top-down' ? { box, from: { x: 0, y: 0 }, to: { x: 0, y: H } } : { box, from: { x: 0, y: H }, to: { x: 0, y: 0 } }];
  }
  return [
    { box: { l: 0, t: 0, r: W, b: p.t }, from: { x: 0, y: 0 }, to: { x: 0, y: p.t } },
    { box: { l: 0, t: p.b, r: W, b: H }, from: { x: 0, y: H }, to: { x: 0, y: p.b } },
    { box: { l: 0, t: p.t, r: p.l, b: p.b }, from: { x: 0, y: 0 }, to: { x: p.l, y: 0 } },
    { box: { l: p.r, t: p.t, r: W, b: p.b }, from: { x: W, y: 0 }, to: { x: p.r, y: 0 } },
  ].filter((piece) => nonEmpty(piece.box));
}

/**
 * A screen-space layer painting the active mode's `WorkspaceVisual`, or the `fallback`'s in a
 * mode without one: a wash at `intensity`, else that visual's own, bottom-up or top-down when it
 * names a gradient. It covers the workspace, never a page.
 */
export function createWorkspaceTintLayer(opts: WorkspaceTintLayerOptions): RenderLayer<unknown> {
  const { registry } = opts;
  return {
    id: opts.id ?? 'mode-tint',
    label: opts.label ?? 'Mode tint',
    space: 'screen',
    subscribe: (repaint) => {
      const offMode = registry.subscribe(repaint);
      const offFallback = opts.fallback?.subscribe(repaint);
      return () => { offMode(); offFallback?.(); };
    },
    draw: (_data, view, dims) => {
      const own = registry.current().workspace;
      const ws = own?.tint && own.tint !== 'transparent' ? own : opts.fallback?.visual() ?? undefined;
      const tint = ws?.tint;
      if (!ws || !tint || tint === 'transparent') return [];
      const opacity = opts.intensity ?? ws.intensity ?? DEFAULT_INTENSITY;
      const { width: W, height: H } = dims;

      const page = opts.page?.();
      let pieces = stripsAround(page ? screenBoxOf(view, page, W, H) : null, W, H, ws.gradient);
      for (const other of opts.pages?.() ?? []) {
        const hole = screenBoxOf(view, other, W, H);
        if (hole) pieces = pieces.flatMap((piece) => subtractBox(piece.box, hole).map((box) => ({ ...piece, box })));
      }
      return pieces.map(({ box, from, to }): DrawCommand => ({
        kind: 'path',
        path: { kind: 'rect', x: box.l, y: box.t, width: box.r - box.l, height: box.b - box.t },
        fill: { paint: ws.gradient
          ? { kind: 'linear-gradient', from, to, stops: [{ offset: 0, color: tint }, { offset: 1, color: 'transparent' }], opacity }
          : { kind: 'solid', color: tint, opacity } },
      }));
    },
  };
}

/** A world-space layer drawing a `ModeDecorations`' active painter. It
 *  subscribes to the decorations, so a mode switch or a new painter repaints
 *  it. */
export function createModeDecorationLayer(
  decorations: ModeDecorations,
  opts: { id?: string; label?: string } = {},
): RenderLayer<unknown> {
  return {
    id: opts.id ?? 'mode-decorations',
    label: opts.label ?? 'Mode decorations',
    subscribe: decorations.subscribe,
    draw: () => decorations.paint() as DrawCommand[],
  };
}
