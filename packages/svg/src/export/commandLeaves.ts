/**
 * The SVG leaves a painter's text and image commands are written as: a text
 * command as a text node, which `serializeSvg` writes as `<text>`, and an image
 * or sprite command as image nodes, which it writes as `<image>`.
 */
import {
  bitmapSrc, laidOutText, SPRITE_STRIDE,
  type ImageDrawCommand, type LaidOutText, type SpritesDrawCommand, type TextDrawCommand,
} from '@weasel-js/core';
import {
  inkedUnits, resolveTextStyle,
  type ResolvedRun, type StyledRun, type TextStyle,
} from '@weasel-js/text';
import type { Rect } from '@weasel-js/geom';
import { clampedPieces, type SampledQuad } from '@weasel-js/renderer';
import { clampedRasterPlan, normalizeSampledQuad } from '@weasel-js/renderer/internal';
import { clampedHref } from './clampedHref';
import { fadeRun } from '../paint/fadePaint';
import { measuredLate } from '../text/lateBox';
import type { SvgImageNode, SvgTextNode } from '../types';

/**
 * `cmd` as a text node, its draws faded by `alpha`; `null` for one that draws no text. The node's runs are the command's resolved ones stated in full, so
 * they resolve back to the runs the canvas draws. With no box to align in, the
 * box is the one its lines take up.
 */
export function textLeafOf(cmd: TextDrawCommand, alpha: number): SvgTextNode | null {
  // Laid out first: that brings the runs up to the faces loaded since the command was built.
  const { laid } = laidOutText(cmd);
  const own = resolveTextStyle(cmd.style);
  const inked = cmd.inkCells && inkedUnits(cmd.runs, cmd.inkCells);
  const runs = cmd.runs.flatMap((r, i) => styledRuns(r, own.fontSize, inked?.[i])).map((r) => fadeRun(r, alpha));
  if (runs.length === 0) return null;
  const width = cmd.width ?? cmd.maxWidth;
  const align = cmd.justify ? 'justify' : cmd.align;
  // The runs carry what these resolved to: the text is already transformed and set in its small capitals.
  const { textTransform: _t, fontVariantCaps: _c, script: _s, ...kept } = cmd.style;
  const style: TextStyle = {
    ...kept,
    // A node's rules are drawn under every run, those that put no ink down included.
    ...(inked ? { underline: false, strikethrough: false, overline: false } : {}),
    ...(align !== undefined ? { align } : {}),
    ...(cmd.direction !== undefined ? { direction: cmd.direction } : {}),
    wrap: cmd.maxWidth !== undefined && Number.isFinite(cmd.maxWidth),
  };
  const text = runs.map((r) => r.text).join('');
  const stated = width !== undefined && cmd.height !== undefined;
  const box = stated ? { x: cmd.x, width, height: cmd.height! } : linesBox(cmd, laid, width);
  const node: SvgTextNode = {
    kind: 'text', x: box.x, y: cmd.y, width: box.width, height: box.height, text, runs, style,
    ...(cmd.verticalAlign && cmd.height !== undefined ? { verticalAlign: cmd.verticalAlign } : {}),
  };
  return stated ? node : measuredLate(node, () => linesBox(cmd, laidOutText(cmd).laid, width));
}

/** The box `cmd`'s lines take up, at the box width it states, else spanning its lines. */
function linesBox(
  cmd: TextDrawCommand, laid: LaidOutText['laid'], width: number | undefined,
): { x: number; width: number; height: number } {
  const height = cmd.height ?? laid.bounds.height;
  if (width !== undefined) return { x: cmd.x, width, height };
  const lines = laid.lines.filter((l) => l.x1 > l.x0);
  if (lines.length === 0) return { x: cmd.x, width: 0, height };
  const left = Math.min(...lines.map((l) => l.x0));
  return { x: cmd.x + left, width: Math.max(...lines.map((l) => l.x1)) - left, height };
}

/**
 * The styled runs that resolve to `run` under a node whose own size is `size`:
 * every field stated, so nothing is left for the node's style to supply. A run
 * whose glyphs are drawn at more than one size (synthesized small capitals) is
 * a run per size. With `inked`, which says it of each unit of the text, so is
 * each stretch that puts no ink down, painted with nothing.
 */
function styledRuns(run: ResolvedRun, size: number, inked?: readonly boolean[]): StyledRun[] {
  const base: StyledRun = {
    text: run.text,
    fontFamily: run.fontFamily,
    fontWeight: run.fontWeight,
    italic: run.fontStyle === 'italic',
    fill: run.fill,
    ...(run.stroke ? { stroke: run.stroke } : {}),
    letterSpacing: run.letterSpacing,
    underline: run.underline,
    strikethrough: run.strikethrough,
    overline: run.overline,
    ...(run.baselineShift !== 0 && size !== 0 ? { baselineShift: run.baselineShift / size } : {}),
    ...(run.rotate !== undefined ? { rotate: run.rotate } : {}),
    ...(run.lang !== undefined ? { lang: run.lang } : {}),
    // The face's own small capitals: the text is still lowercase, and the run asks for them again.
    ...(run.fontFeatures?.includes('smcp') ? { fontVariantCaps: 'small-caps' as const } : {}),
  };
  // A size relative to the node's holds its line open at the node's, as the resolved run's strut does.
  const sized = (from: StyledRun, text: string, fontSize: number): StyledRun => (
    run.strutSize !== undefined && run.strutSize !== 0
      ? { ...from, text, fontScale: fontSize / run.strutSize }
      : { ...from, text, fontSize });
  const { stroke: _s, ...unstroked } = base;
  const blank: StyledRun = { ...unstroked, fill: null, underline: false, strikethrough: false, overline: false };
  const out: StyledRun[] = [];
  let start = 0;
  for (let i = 1; i <= run.text.length; i++) {
    if (i < run.text.length && run.sizeMap?.[i] === run.sizeMap?.[start] && inked?.[i] === inked?.[start]) continue;
    out.push(sized(inked?.[start] === false ? blank : base, run.text.slice(start, i), run.sizeMap?.[start] ?? run.fontSize));
    start = i;
  }
  return out;
}

/** `cmd`'s quads as image nodes, faded by `alpha`: one for an image command, one a sprite for a sprite command, and more
 *  for a quad whose source leaves the bitmap, whose edge pixels fill the rest as the renderer's clamp does. */
export function imageLeavesOf(cmd: ImageDrawCommand | SpritesDrawCommand, alpha: number): SvgImageNode[] {
  const href = bitmapSrc(cmd.image);
  const { width: bw, height: bh } = cmd.image;
  const leaf = ({ x, y, width, height, flipX, flipY }: Omit<SampledQuad, 'source'>, opacity: number, source?: Rect, uri = href, w = bw, h = bh): SvgImageNode => {
    const k = opacity * alpha;
    return {
      kind: 'image', href: uri, x, y, width, height,
      ...(source && w > 0 && h > 0
        ? { source: { x: source.x / w, y: source.y / h, width: source.width / w, height: source.height / h } }
        : {}),
      ...(flipX ? { flipX } : {}),
      ...(flipY ? { flipY } : {}),
      ...(cmd.sampling === 'nearest' ? { sampling: 'nearest' as const } : {}),
      ...(k !== 1 ? { opacity: k } : {}),
    };
  };
  const sampled = (quad: SampledQuad, opacity: number): SvgImageNode[] => {
    const normal = normalizeSampledQuad(quad);
    const plan = clampedRasterPlan(normal, bw, bh);
    const padded = plan && clampedHref(cmd.image, plan);
    if (padded && plan) return [leaf(plan.quad, opacity, plan.quad.source, padded, plan.width, plan.height)];
    return clampedPieces(normal, bw, bh).map((piece) => leaf(piece, opacity, piece.source));
  };
  if (cmd.kind === 'image') {
    const opacity = cmd.opacity ?? 1;
    const { source } = cmd;
    return source ? sampled({ ...cmd, source }, opacity) : [leaf(cmd, opacity)];
  }
  const out: SvgImageNode[] = [];
  const s = cmd.sprites;
  for (let i = 0; i + SPRITE_STRIDE <= s.length; i += SPRITE_STRIDE) {
    const [dx, dy, dw, dh, sx, sy, sw, sh, opacity] = s.subarray(i, i + SPRITE_STRIDE) as unknown as number[];
    const source = { x: sx!, y: sy!, width: sw!, height: sh! };
    out.push(...sampled({ x: dx!, y: dy!, width: dw!, height: dh!, source }, opacity!));
  }
  return out;
}
