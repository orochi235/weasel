import { roundRectPath, type Path, type Rect } from '@weasel-js/geom';
import { parseColor } from '@weasel-js/paint';
import type { DrawCommand } from './DrawCommand';

/** A shadow a box casts, as CSS `box-shadow` measures one: offset, blur, and how far it grows past the box. */
export interface DropShadow {
  x: number;
  y: number;
  /** How wide the falloff is; 0 is a hard edge. */
  blur: number;
  spread?: number;
}

// A blurred shadow is nested rounded rects reaching blur / 2 either side of its edge,
// whose overlap builds the falloff.
const BLUR_LAYERS = 7;
const BLUR_LAYER_ALPHA = 0.16;

/** The layers of a shadow, outermost first, and the opacity each is filled at. */
export interface DropShadowLayers {
  paths: Path[];
  /** One per path. Stacked in a color of the alpha passed, they cover the shadow's interior at that alpha and
   *  fall off linearly to its edge. */
  alphas: number[];
  /** @deprecated One opacity for every path, which leaves a blurred shadow's interior at about 70% of its
   *  color; fill each path at its own entry in `alphas` instead. */
  alpha: number;
}

/**
 * The corner radius of a box whose corners are `radius`, grown by `by` on every side (shrunk, for a negative `by`), as
 * CSS spreads a shadow: a corner sharper than the growth stays sharper, so a square box casts a square shadow.
 */
export function spreadRadius(radius: number, by: number): number {
  if (by <= 0 || radius >= by) return Math.max(0, radius + by);
  return Math.max(0, radius + by * (1 + (radius / by - 1) ** 3));
}

/**
 * The shadow `box` casts with corner `radius`, as the shapes to fill and the
 * opacity of each: one hard-edged shape for no blur, else stacked translucent
 * ones whose overlap builds the falloff. No blur pass, so it costs a few fills.
 * A spread that leaves the box no width or height casts nothing, blurred or not.
 * `colorAlpha` is the alpha of the color they are filled in, which the stack's
 * interior reaches and stays at, as a hard-edged shadow does; 1 when omitted.
 */
export function dropShadowLayers(
  box: Rect,
  radius: number,
  s: DropShadow,
  colorAlpha = 1,
): DropShadowLayers {
  const spread = s.spread ?? 0;
  if (!(box.width + 2 * spread > 0 && box.height + 2 * spread > 0)) return { paths: [], alphas: [], alpha: 1 };
  // A corner past half a side draws as half of it, so it spreads as that too.
  const spreadR = spreadRadius(Math.max(0, Math.min(radius, box.width / 2, box.height / 2)), spread);
  const rect = (e: number): Path | null => {
    const w = box.width + e * 2;
    const h = box.height + e * 2;
    return w > 0 && h > 0 ? roundRectPath(box.x + s.x - e, box.y + s.y - e, w, h, Math.max(0, spreadR + e - spread)) : null;
  };
  if (s.blur <= 0) {
    const p = rect(spread);
    return p ? { paths: [p], alphas: [1], alpha: 1 } : { paths: [], alphas: [], alpha: 1 };
  }
  const paths: Path[] = [];
  const step = s.blur / (BLUR_LAYERS - 1);
  for (let i = 0; i < BLUR_LAYERS; i++) {
    const p = rect(spread + s.blur / 2 - i * step);
    if (p) paths.push(p);
  }
  // Over the i layers outside it, coverage is a·i / n; this layer takes it to a·(i + 1) / n. Counted over the layers
  // a small box leaves, so the deepest one still reaches the color's own alpha.
  const n = paths.length;
  const a = Math.min(1, Math.max(0, colorAlpha));
  const alphas = paths.map((_, i) => 1 / (n - a * i));
  return { paths, alphas, alpha: BLUR_LAYER_ALPHA };
}

/** A color matrix that paints coverage in `color`: its rgb wherever anything is drawn, its alpha scaling the coverage. */
function coverageColor([r, g, b, alpha]: readonly [number, number, number, number]): number[] {
  return [0, 0, 0, 0, r, 0, 0, 0, 0, g, 0, 0, 0, 0, b, 0, 0, 0, alpha, 0];
}

/**
 * {@link dropShadowLayers} as a draw command, filled in `color`. A stack is built as opaque coverage and colored once,
 * as a whole, by its group's color matrix: a faint layer on its own can round to nothing in an 8-bit buffer.
 */
export function dropShadowCommand(
  box: Rect,
  radius: number,
  s: DropShadow,
  color: string,
): DrawCommand {
  const { paths, alphas } = dropShadowLayers(box, radius, s);
  const stacked = paths.length > 1;
  const fill = { paint: { kind: 'solid' as const, color: stacked ? '#000000' : color } };
  return {
    kind: 'group',
    ...(stacked ? { isolate: true, colorMatrix: coverageColor(parseColor(color)) } : {}),
    children: paths.map((path, i): DrawCommand => {
      const cmd = { kind: 'path' as const, path, fill };
      return alphas[i] < 1 ? { kind: 'group', alpha: alphas[i], children: [cmd] } : cmd;
    }),
  };
}
