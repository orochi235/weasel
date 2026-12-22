import { type GlMat3, mat3, type Path, transformPath } from '@weasel-js/geom';
import { type CommandFill, type CommandStroke, fillHasInk, strokeHasInk, type Stroke } from '@weasel-js/paint';
import type { GroupDrawCommand, PathDrawCommand, TextDrawCommand } from '@weasel-js/renderer';
import { glyphOutlineAt, glyphTurn, type PlacedGlyph, SYNTHETIC_ITALIC_RADIANS } from '@weasel-js/text';
import { strokeToPath } from '@weasel-js/stroke';
import type { DrawState, PageCtx } from './drawCommands';
import { resolveStroke } from './strokeOps';

const SPACE_SEPARATOR = /^\p{Zs}$/u;
/** The one space separator that draws a mark. */
const OGHAM_SPACE_MARK = 0x1680;

/** Word breaks a reader copies and searches by, the narrow and no-break ones included: written as
 *  glyphs where the face has one, and never ink. */
export function isSpace(cp: number): boolean {
  return cp !== OGHAM_SPACE_MARK && SPACE_SEPARATOR.test(String.fromCodePoint(cp));
}

const BLANK = /^[\s\p{Default_Ignorable_Code_Point}]$/u;

export function isSilentBlank(cp: number): boolean {
  return cp !== OGHAM_SPACE_MARK && !isSpace(cp) && BLANK.test(String.fromCodePoint(cp));
}

export function codepointLabel(cp: number): string {
  return `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`;
}

export function skipGlyph(ctx: PageCtx, g: PlacedGlyph, why: string): void {
  const { family, weight, style } = g.resolved.resolved;
  ctx.skipped.push({ kind: 'glyph', detail: `${codepointLabel(g.cp)} in ${family} ${weight} ${style} ${why}` });
}

/** A glyph with no outline: the source has none for it, or it threw, and this is the message. */
export interface NoOutline {
  threw?: string;
}

/** Records a glyph left out for having no outline: `why`, or what its font source threw. */
export function skipNoOutline(ctx: PageCtx, g: PlacedGlyph, none: NoOutline, why: string): void {
  skipGlyph(ctx, g, none.threw === undefined ? why : `has no outline: its font source threw "${none.threw}"`);
}

/** The glyph's outline where the renderer's outline tier places it, faked bold and oblique as it fakes them. */
export function placedOutline(ctx: PageCtx, g: PlacedGlyph, dx: number, dy: number): Path | NoOutline {
  const { family, weight, style } = g.resolved.resolved;
  let d: string | null;
  try {
    // A shaped code point draws its cluster's glyphs, not the one its code point maps to.
    d = g.shaped ? g.shaped.d : ctx.opts.fonts.outline(family, weight, style, g.cp);
  } catch (e) {
    return { threw: e instanceof Error ? e.message : String(e) };
  }
  if (d === null) return {};
  return glyphOutlineAt(d, g, dx, dy);
}

export function hasOutline(p: Path | NoOutline): p is Path {
  return 'kind' in p;
}

/**
 * The synthetic italic shear about `g`'s pen, in the frame its outline is placed in: the renderer
 * strokes a glyph before it shears it, so the ribbon leans with the glyph.
 */
function slantAt(g: PlacedGlyph, dx: number, dy: number): GlMat3 {
  const t = Math.tan(SYNTHETIC_ITALIC_RADIANS);
  const [c, s] = glyphTurn(g.rotate);
  const [a, b, cc, d] = [1 + t * s * c, t * s * s, -t * c * c, 1 - t * s * c];
  const [px, py] = [g.x + dx, g.baselineY + dy];
  return mat3.fromAffine([a, b, cc, d, px - (a * px + cc * py), py - (b * px + d * py)]);
}

/**
 * The glyph as a command painted as its run paints it (or only stroked), or why there is no outline for it.
 * Synthetic italic shears the glyph and its ribbon in the text paint frame.
 */
export function outlineCommand(
  ctx: PageCtx,
  g: PlacedGlyph,
  cmd: TextDrawCommand,
  dx: number,
  dy: number,
  state: DrawState,
  paint: 'all' | 'stroke' = 'all',
): PathDrawCommand | GroupDrawCommand | NoOutline {
  const run = cmd.runs[g.run];
  const slanted = g.resolved.synthetic.italic && strokeHasInk(run.stroke);
  const upright = slanted ? { ...g, resolved: { ...g.resolved, synthetic: { ...g.resolved.synthetic, italic: false } } } : g;
  const path = placedOutline(ctx, upright, dx, dy);
  if (!hasOutline(path)) return path;
  const slant = slanted ? slantAt(g, dx, dy) : undefined;
  const shear = slant && mat3.toAffine(slant);
  const out: PathDrawCommand = { kind: 'path', path: shear ? transformPath(path, shear) : path };
  if (paint !== 'stroke' && fillHasInk(run.fill)) out.fill = run.fill as CommandFill;
  if (strokeHasInk(run.stroke)) {
    // The renderer strokes a glyph's outline with no heads, so none are drawn on it here either.
    const { markerStart: _s, markerMid: _m, markerEnd: _e, ...line } = run.stroke as CommandStroke;
    if (slant && shear) {
      const transform = mat3.multiply(Float64Array.from(state.transform), slant);
      const { stroke, spaces } = resolveStroke(path, line, { ...state, transform });
      const ribbon = transformPath(strokeToPath(path, stroke as Stroke, { spaces }), shear);
      const strokeInk: PathDrawCommand = { kind: 'path', path: ribbon, fill: { paint: line.paint! } };
      return out.fill ? { kind: 'group', children: [out, strokeInk] } : strokeInk;
    }
    out.stroke = line;
  }
  return out;
}
