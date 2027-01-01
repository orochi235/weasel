import { depsUnchanged } from '@weasel-js/core';
import { faceGeneration } from '@weasel-js/font';
import { textEngineGeneration } from '@weasel-js/text';
import type { Hud } from './hud';
import { widgetShowing, type HudDrawCtx, type Widget } from './widget';

/** The focus ring the HUD draws around its focused widget, as that widget declares it now: both members can be getters. */
function ringOf(w: Widget | null): Widget['shape'] | false {
  return w !== null && widgetShowing(w) && w.focusRing !== false && (w.shape ?? 'rect');
}

/**
 * The HUD layer's `deps`: one array, held for as long as every widget would
 * draw what it drew last frame, so a canvas reuses the layer's commands and,
 * past its retain policy's size, keeps its pixels instead of walking them.
 *
 * Unchanged means the same widgets in the same order, each with the same
 * `hidden`, bounds and `deps`, under the same focus and focus ring, theme, colors, direction,
 * canvas size, faces and text engines (text measures differently once a face loads); the font is fixed for an attachment. A showing widget that declares no
 * `deps`, or paints `content` from the scene, changes every frame.
 *
 * The canvas compares these under the layer's id, which every HUD's layer shares, so the array also names this call:
 * no other attachment's deps equal it.
 */
export function createLayerDeps(hud: Hud): (ctx: HudDrawCtx) => readonly unknown[] {
  const own = {};
  let revision = 0;
  let hadContent = false;
  let held: readonly unknown[] = [own, revision];
  // What the last call saw, refilled in place.
  const widgets: Widget[] = [];
  const showing: boolean[] = [];
  const deps: (readonly unknown[] | undefined)[] = [];
  const bounds: number[] = [];
  let focused: Widget | null = null;
  let focusVisible = false;
  let ring: Widget['shape'] | false = false;
  let width = NaN, height = NaN;
  let tokens: HudDrawCtx['tokens'] | null = null;
  let color: HudDrawCtx['color'] | null = null;
  let direction: HudDrawCtx['direction'];
  let faces = NaN, engines = NaN;

  return (ctx) => {
    const list = hud.widgets();
    const ringNow = ringOf(hud.focused);
    const faceGen = faceGeneration(), engineGen = textEngineGeneration();
    let hasContent = false;
    let same = !hadContent && list.length === widgets.length && hud.focused === focused && hud.focusVisible === focusVisible && ringNow === ring
      && ctx.dims.width === width && ctx.dims.height === height && ctx.tokens === tokens && ctx.color === color && ctx.direction === direction
      && faceGen === faces && engineGen === engines;
    for (let i = 0; i < list.length; i++) {
      const w = list[i];
      const b = w.bounds;
      const visible = widgetShowing(w);
      if (visible && w.content) hasContent = true;
      if (visible && (!w.deps || hasContent)) same = false;
      const d = visible ? w.deps?.(ctx) : undefined;
      const k = i * 4;
      const prior = deps[i];
      const depsSame = d === undefined ? prior === undefined : prior !== undefined && depsUnchanged(prior, d);
      if (!depsSame) deps[i] = d?.slice();
      if (same && (!depsSame || w !== widgets[i] || visible !== showing[i]
        || b.x !== bounds[k] || b.y !== bounds[k + 1] || b.width !== bounds[k + 2] || b.height !== bounds[k + 3])) {
        same = false;
      }
      widgets[i] = w; showing[i] = visible;
      bounds[k] = b.x; bounds[k + 1] = b.y; bounds[k + 2] = b.width; bounds[k + 3] = b.height;
    }
    widgets.length = showing.length = deps.length = list.length;
    bounds.length = list.length * 4;
    focused = hud.focused; focusVisible = hud.focusVisible; ring = ringNow;
    width = ctx.dims.width; height = ctx.dims.height; tokens = ctx.tokens; color = ctx.color; direction = ctx.direction;
    faces = faceGen; engines = engineGen;
    hadContent = hasContent;
    if (!same) held = [own, ++revision];
    return held;
  };
}
