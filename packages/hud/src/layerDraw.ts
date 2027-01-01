import { widgetShowing } from './widget';
import { depsUnchanged, type RenderLayer } from '@weasel-js/core';
import type { DrawCommand } from '@weasel-js/core/renderer';
import { ellipsePath } from '@weasel-js/geom';
import { faceGeneration } from '@weasel-js/font';
import { textEngineGeneration } from '@weasel-js/text';
import type { ResolvedTheme } from '@weasel-js/theme';
import type { Hud } from './hud';
import type { HudDrawCtx, Widget, WidgetBounds } from './widget';
import type { HudStyle } from './attach';

/** The HUD layer's `draw`: each widget's layout, then its content, then every frame, then the focus ring, in `defaultFont` and
 *  the theme and colors `style` holds when it draws; the canvas size comes with each draw. */
export function createLayerDraw(
  hud: Hud, defaultFont: string, style: { get(): HudStyle },
): NonNullable<RenderLayer<unknown>['draw']> {
  // Keyed weakly, so a widget removed from the HUD takes its entry with it.
  const cache = new WeakMap<Widget, CachedFrame>();

  return (data, view, dims): DrawCommand[] => {
    const { tokens: theme, color, direction = 'ltr' } = style.get();
    const ctx = { dims, defaultFont, tokens: theme, color, direction, focusVisible: hud.focusVisible };
    const out: DrawCommand[] = [];
    // Pass 0: geometry, settled for this canvas before anything is painted, so a widget's content and frame agree.
    for (const w of hud.widgets()) if (!w.hidden) w.layout?.(dims);
    // Pass 1: interiors. All content precedes all frames so one window's
    // content can never paint over another window's border.
    for (const w of hud.widgets()) {
      if (!widgetShowing(w) || !w.content || !w.contentRect) continue;
      const rect = w.contentRect;
      if (rect.width <= 0 || rect.height <= 0) continue;
      const children = w.content({
        data, view, dims, rect, defaultFont, tokens: theme, color, direction,
      });
      if (children.length === 0) continue;
      out.push({
        kind: 'group',
        clip: w.shape === 'round' ? ellipsePath(circleBox(rect)) : { kind: 'rect', ...rect },
        children,
      });
    }
    // Pass 2: frames.
    const f = hud.focused;
    for (const w of hud.widgets()) {
      if (!widgetShowing(w)) continue;
      // `focusVisible` is the HUD's, which any widget's draw may read, focused or not.
      const focus = (f === w ? 1 : 0) + (hud.focusVisible ? 2 : 0);
      for (const cmd of cachedCommands(cache, w, ctx, focus)) out.push(cmd);
    }
    // Pass 3: the focus ring, over every frame so a neighbor can't hide it.
    if (f && hud.focusVisible && widgetShowing(f) && f.focusRing !== false) out.push(focusRing(f, theme['--wzl-focus-ring']));
    return out;
  };
}

/** `w`'s commands, reused from `cache` while nothing they are drawn from changed. */
function cachedCommands(
  cache: WeakMap<Widget, CachedFrame>, w: Widget, ctx: HudDrawCtx, focus: number,
): DrawCommand[] {
  if (!w.deps) {
    // A frame drawn uncached outdates the cached one: caching again must not hand that back.
    cache.delete(w);
    return w.draw(ctx);
  }
  const deps = w.deps(ctx);
  const b = w.bounds;
  // Text is measured by estimate until its face loads, and by whichever shaper and bidi engine are installed.
  const faces = faceGeneration(), engines = textEngineGeneration();
  const hit = cache.get(w);
  const depsSame = hit !== undefined && depsUnchanged(hit.deps, deps);
  if (hit && depsSame && hit.focus === focus && hit.tokens === ctx.tokens && hit.color === ctx.color && hit.font === ctx.defaultFont
    && hit.direction === ctx.direction && hit.faces === faces && hit.engines === engines
    && hit.canvasWidth === ctx.dims.width && hit.canvasHeight === ctx.dims.height
    && hit.x === b.x && hit.y === b.y && hit.width === b.width && hit.height === b.height) {
    return hit.cmds;
  }
  const snapshot = depsSame ? hit!.deps : deps.slice();
  const cmds = w.draw(ctx);
  if (!hit) {
    cache.set(w, {
      deps: snapshot, cmds, focus, tokens: ctx.tokens, color: ctx.color, font: ctx.defaultFont, direction: ctx.direction, faces, engines,
      canvasWidth: ctx.dims.width, canvasHeight: ctx.dims.height, x: b.x, y: b.y, width: b.width, height: b.height,
    });
    return cmds;
  }
  // Refilled in place, so a widget redrawn every frame leaves no entry behind.
  hit.deps = snapshot; hit.cmds = cmds; hit.focus = focus; hit.tokens = ctx.tokens; hit.color = ctx.color; hit.font = ctx.defaultFont; hit.direction = ctx.direction;
  hit.faces = faces; hit.engines = engines;
  hit.canvasWidth = ctx.dims.width; hit.canvasHeight = ctx.dims.height; hit.x = b.x; hit.y = b.y; hit.width = b.width; hit.height = b.height;
  return cmds;
}

/** One widget's last frame commands and every input they were built from. */
interface CachedFrame {
  deps: readonly unknown[];
  cmds: DrawCommand[];
  /** 1 when the widget was focused, plus 2 when the HUD showed focus. */
  focus: number;
  tokens: ResolvedTheme;
  color: HudDrawCtx['color'];
  font: string;
  direction: HudDrawCtx['direction'];
  /** The font and text-engine generations text was measured under. */
  faces: number; engines: number;
  canvasWidth: number; canvasHeight: number;
  x: number; y: number; width: number; height: number;
}

/** The square the circle inscribed in `r` fills: centered, its side `r`'s shorter one. */
function circleBox(r: WidgetBounds): WidgetBounds {
  const d = Math.min(r.width, r.height);
  return { x: r.x + (r.width - d) / 2, y: r.y + (r.height - d) / 2, width: d, height: d };
}

const RING_WIDTH = 2;
const RING_GAP = 2;

/** `w`'s outline stroked just outside its bounds, so the ring never covers the
 *  widget's own edge; a round widget's outline is the circle inscribed in them. */
function focusRing(w: Widget, color: string): DrawCommand {
  const { x, y, width: bw, height: h } = w.shape === 'round' ? circleBox(w.bounds) : w.bounds;
  const out = RING_GAP + RING_WIDTH / 2;
  const box = { x: x - out, y: y - out, width: bw + out * 2, height: h + out * 2 };
  return {
    kind: 'path',
    path: w.shape === 'round' ? ellipsePath(box) : { kind: 'rect', ...box },
    stroke: { paint: { kind: 'solid', color }, width: RING_WIDTH },
  };
}
