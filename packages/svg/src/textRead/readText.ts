/** Reading `<text>` and its `<tspan>` runs. */

import type { Matrix, SvgNode, SvgTextNode } from '../types';
import { resolveScreenLength } from '@weasel-js/core';
import {
  DEFAULT_TEXT_STYLE, type StyledRun, type TextStyle, type TextPaint, layoutRuns, resolveRuns, resolveTextStyle,
} from '@weasel-js/text';
import { multiply, isIdentity } from '../geometry/transform';
import { transformOf } from '../cssAnimation/cssGeometry';
import { nested } from '../read/nestingLimit';
import { shownText } from './nestedTspans';
import { ownOf } from '../cascade/own';
import { anchorOffset } from '../text/textAnchor';
import { placeNode } from '../geometry/placeBox';
import { readFirstLength } from '../properties/lengths';
import { DEFAULT_FONT_SIZE, fontSizeOf } from '../properties/fontSize';
import { ALIGN_ATTR, DEFAULT_LINE_HEIGHT, DIRECTION_ATTR, LINE_HEIGHT_ATTR, LineTracker, writtenByWeasel } from '../text/tspanLines';
import { LAID_ATTR } from '../text/laidLines';
import { breaksIn, splitAtBreaks } from '../text/hardBreaks';
import { readRuns } from './readRuns';
import { inheritedLang } from './textLang';
import { shiftInEms } from '../properties/properties';
import { mapFillPaint } from '../paint/fillPaint';
import { fillThroughMatrix } from '../geometry/paintThroughMatrix';
import { scaleRuns, scaleStroke, scaleTextStyle } from '../geometry/metricScale';
import { carryUserScale } from '../geometry/userScale';
import type { GradientTable } from '../paint/readGradients';
import {
  deriveStyle, ownValue, styleValue, type StyleContext,
} from '../cascade/cascade';
import { readStroke, isNonScalingStroke, coreStroke, coreTextFill } from '../paint/readPaint';
import { hasPrivateMarkers, withOutlinedStroke } from '../stroke/strokeOutlineSvg';

/** Average glyph advance as a fraction of the em. Sans-serif Latin runs
 *  0.5–0.6; erring wide is the safer miss. */
const ESTIMATED_GLYPH_ADVANCE_EM = 0.6;

/**
 * Width of an external `<text>`'s longest line, through the same layout
 * `kit:text` paints with. With no registered font able to measure it, the
 * layout reports nothing, and the width is estimated from the em instead.
 */
function laidOutWidth(runs: readonly StyledRun[], style: TextStyle, plain: string): number {
  const resolved = resolveTextStyle(style);
  const { bounds } = layoutRuns(resolveRuns(runs.length > 0 ? runs : [{ text: plain }], resolved), {
    maxWidth: Infinity,
    lineHeight: resolved.lineHeight,
    align: resolved.align,
    direction: resolved.direction,
    tabSize: resolved.tabSize,
  });
  if (bounds.width > 0) return bounds.width;
  return estimatedWidth(runs.length > 0 ? runs : [{ text: plain }], resolved);
}

/** The widest line of `runs` at an estimated advance per glyph and its letter spacing, each run at its own size and
 *  spacing over the node's. */
function estimatedWidth(runs: readonly StyledRun[], node: { fontSize: number; letterSpacing: number }): number {
  let widest = 0;
  let line = 0;
  const split = splitAtBreaks(runs.map((run) => run.text));
  runs.forEach((run, k) => {
    const size = run.fontSize != null ? resolveScreenLength(run.fontSize, 1) : node.fontSize * (run.fontScale ?? 1);
    const spacing = run.letterSpacing != null ? resolveScreenLength(run.letterSpacing, 1) : node.letterSpacing;
    split[k]!.lines.forEach((part, i) => {
      if (i > 0) {
        widest = Math.max(widest, line);
        line = 0;
      }
      line += Array.from(part).length * (size * ESTIMATED_GLYPH_ADVANCE_EM + spacing);
    });
  });
  return Math.max(widest, line);
}

/** The first absolute `font-size`, above zero, set by a descendant of `el` that holds text SVG lays out. */
function firstRunSize(el: Element): number | undefined {
  return nested(undefined, () => {
    for (const e of Array.from(el.children)) {
      if (shownText(e) === '') continue;
      const own = ownValue(e, 'font-size')?.fontSize;
      const size = own != null && own > 0 ? own : firstRunSize(e);
      if (size !== undefined) return size;
    }
    return undefined;
  });
}

/** A finite number attribute, or `undefined`. */
function numberAttr(el: Element, name: string): number | undefined {
  const n = parseFloat(el.getAttribute(name) ?? '');
  return Number.isFinite(n) ? n : undefined;
}

/** Take a text node built in its element's own coordinates through `m`,
 *  along with the lengths and user-space paints inside its box. */
export function placeTextNode(node: SvgTextNode, m: Matrix, onWarn: (m: string) => void): void {
  const cx = node.x + node.width / 2;
  const cy = node.y + node.height / 2;
  const scale = placeNode(node, 'text', m, false, onWarn);
  // Where the box's own contents went: the rotation rides `node.rotation`.
  const inBox: Matrix = [
    scale, 0, 0, scale,
    node.x + node.width / 2 - scale * cx, node.y + node.height / 2 - scale * cy,
  ];
  if (isIdentity(inBox)) return;
  if (Math.abs(scale - 1) > 1e-9) {
    node.style = scaleTextStyle(node.style, scale);
    if (node.runs) node.runs = scaleRuns(node.runs, scale);
    if (node.stroke) node.stroke = scaleStroke(node.stroke, scale);
  }
  if (node.fill) node.fill = mapFillPaint(node.fill, (p) => fillThroughMatrix(p, inBox));
  if (node.stroke?.paint) {
    node.stroke = carryUserScale(node.stroke, { ...node.stroke, paint: fillThroughMatrix(node.stroke.paint, inBox) });
  }
  if (node.runs) {
    node.runs = node.runs.map((r) => {
      if (!r.fill && !r.stroke?.paint) return r;
      const out = { ...r };
      if (r.fill) out.fill = mapFillPaint(r.fill, (p) => fillThroughMatrix(p, inBox));
      if (r.stroke?.paint) out.stroke = carryUserScale(r.stroke, { ...r.stroke, paint: fillThroughMatrix(r.stroke.paint, inBox) });
      return out;
    });
  }
}

/**
 * Parse an SVG `<text>` element into an `SvgTextNode`. Reads geometry
 * from x/y plus optional `data-weasel-width` / `data-weasel-height`
 * (preserved across weasel→SVG round-trips); falls back to font-metric
 * estimates when those attrs are absent (external SVG sources).
 *
 * Child `<tspan>` elements with their own font/fill attrs become
 * `StyledRun`s on the node. Plain text without `<tspan>` produces no
 * `runs` and the node's `text` is the raw text content.
 */
export function parseTextElement(
  el: Element,
  ctm: Matrix,
  style: StyleContext,
  gradients: GradientTable,
  onWarn: (m: string) => void,
): SvgNode | null {
  const num = (raw: string | null, fallback: number): number => {
    if (raw == null) return fallback;
    const n = parseFloat(raw);
    return Number.isFinite(n) ? n : fallback;
  };
  const localTransform = transformOf(el, onWarn);
  // The box is built in the element's own coordinates and then taken through
  // the whole transform at once, by `placeNode`.
  const leafStyle = deriveStyle(style, el);
  const ax = readFirstLength(el, 'x', 0, onWarn, fontSizeOf(leafStyle));
  const ay = readFirstLength(el, 'y', 0, onWarn, fontSizeOf(leafStyle));

  const textStyle = readTextStyle(leafStyle, onWarn);
  // A zero size is no em for the runs' scales and shifts to be in, so the node takes a run's size, its runs a scale of 0.
  if (textStyle.fontSize === 0) textStyle.fontSize = firstRunSize(el) ?? DEFAULT_FONT_SIZE;
  // weasel states the default family on every text it writes, so stating it says nothing of its own.
  if (writtenByWeasel(el) && textStyle.fontFamily === DEFAULT_TEXT_STYLE.fontFamily) delete textStyle.fontFamily;
  const lang = inheritedLang(el);
  if (lang) textStyle.lang = lang;
  const textPaint = readTextPaint(el, leafStyle, gradients, onWarn, isNonScalingStroke(el, 'text'));
  const fontSize = resolveScreenLength(textStyle.fontSize ?? 16, 1);

  const dominantBaseline = styleValue(leafStyle, 'dominant-baseline', onWarn);
  // Laid-out lines sit on their own baselines, and `y` stays the box top.
  const laid = el.hasAttribute(LAID_ATTR);
  const explicitTopAnchor = laid || dominantBaseline === 'text-before-edge'
    || dominantBaseline === 'text-top' || dominantBaseline === 'hanging';
  const centered = !laid && (dominantBaseline === 'middle' || dominantBaseline === 'central');
  // `baseline-shift` is legal and inheritable on <text> itself, and unlike
  // every other run key it has no node-level home to be read into — so a bare
  // text child would drop it. Seed those children with it instead; a <tspan>
  // naming its own still wins, as the SVG cascade says.
  const textShift = ownOf(el, 'text', 'baseline-shift', onWarn, fontSizeOf(leafStyle));
  const inheritedShift = textShift ? shiftInEms(textShift, fontSize) : {};
  // A share of a zero size is no shift at the size standing in for it.
  if (fontSizeOf(leafStyle) === 0 && textShift?.px == null) delete inheritedShift.baselineShift;

  const tracker = new LineTracker(el, onWarn, fontSizeOf(leafStyle));
  const { runs, lead, firstX, runsFrom } = readRuns(el, tracker, inheritedShift, textStyle, gradients, leafStyle, onWarn);
  const plain = runs.map((r) => r.text).join('');
  // If serialized by us, `y` is already the top edge. Otherwise SVG's
  // default is `y` = baseline of the first line — shift up by one
  // line of cap-height so weasel's box top approximates the cap-line.
  // Laid-out lines are placed under `y`; otherwise the first glyph's move
  // places the first line.
  const firstY = laid ? ay : tracker.firstBaseline ?? ay;
  const topY = explicitTopAnchor ? firstY : centered ? firstY - fontSize / 2 : firstY - fontSize;
  const stated = numberAttr(el, LINE_HEIGHT_ATTR);
  const pitched = laid ? stated : tracker.lineHeight(fontSize, stated);
  if (pitched !== undefined) textStyle.lineHeight = pitched;
  const lineHeight = textStyle.lineHeight ?? DEFAULT_LINE_HEIGHT;

  // An absent `direction` is `ltr` in SVG and the text's own in this model, so
  // only text weasel wrote, which says `ltr` when it means it, keeps it absent.
  if (textStyle.direction === undefined && !writtenByWeasel(el)) {
    textStyle.direction = 'ltr';
  }
  const tabSize = Number(el.getAttribute('data-weasel-tab-size') ?? NaN);
  if (Number.isFinite(tabSize)) textStyle.tabSize = tabSize;

  // data-weasel-* attrs win; otherwise the box is what the text lays out to.
  const dataW = num(el.getAttribute('data-weasel-width'), NaN);
  const dataH = num(el.getAttribute('data-weasel-height'), NaN);
  const width = Number.isFinite(dataW) ? dataW : laidOutWidth(runs, textStyle, plain);
  const lines = breaksIn(plain).length + 1;
  const height = Number.isFinite(dataH) ? dataH : fontSize * lineHeight * lines;

  const opacity = ownOf(el, 'text', 'opacity');
  const node: SvgTextNode = {
    kind: 'text',
    // Laid-out lines place each line by its own `x`, and the text's `x` stays the box's.
    x: (laid ? ax : firstX ?? ax) + lead - anchorOffset(textStyle, width, plain),
    y: topY,
    width,
    height,
    text: plain,
  };
  // Only attach `runs` when at least one run carries non-default styling —
  // single-run plain text is cleaner without it. `runsToPlainText(runs)`
  // must equal `text` per kit invariants, so the array must match exactly.
  //
  // "Any key but `text`" rather than an enumeration of the styling keys:
  // `readTspanRun` sets a field only when it parsed one, so the two are
  // equivalent, and the enumerated form silently dropped every run whose
  // only styling was a key added later — which is exactly how `stroke`
  // arrived and vanished.
  const hasStyling = runs.some(
    (r) => Object.entries(r).some(([k, v]) => k !== 'text' && v !== undefined),
  );
  if (hasStyling) {
    node.runs = runs;
    if (runsFrom) node.runsAnimatedFrom = runsFrom;
  }
  if (el.getAttribute('data-weasel-wrap') === 'true') textStyle.wrap = true;
  // Read after the box is placed, so it stays where the written direction put it.
  const align = el.getAttribute(ALIGN_ATTR);
  if (align === 'justify' || align === 'start' || align === 'end') textStyle.align = align;
  if (writtenByWeasel(el) && el.getAttribute(DIRECTION_ATTR) === 'auto') delete textStyle.direction;
  const va = el.getAttribute('data-weasel-vertical-align');
  if (va === 'center' || va === 'bottom') node.verticalAlign = va;
  if (Object.keys(textStyle).length > 0) node.style = textStyle;
  // `!== undefined`, not `!= null`: `null` is the document saying `fill="none"`.
  if (textPaint.fill !== undefined) node.fill = textPaint.fill;
  if (textPaint.stroke != null) node.stroke = textPaint.stroke;
  if (opacity != null) node.opacity = opacity;
  placeTextNode(node, multiply(ctm, localTransform), onWarn);
  return node;
}

function readTextStyle(
  style: StyleContext,
  onWarn: (m: string) => void,
): TextStyle {
  const out: TextStyle = {};
  const size = styleValue(style, 'font-size', onWarn);
  if (size?.fontSize != null) out.fontSize = size.fontSize;
  const ff = styleValue(style, 'font-family', onWarn);
  if (ff) out.fontFamily = ff;
  const fw = styleValue(style, 'font-weight', onWarn);
  if (fw != null) out.fontWeight = fw;
  const fs = styleValue(style, 'font-style', onWarn);
  if (fs) out.fontStyle = fs;
  const direction = styleValue(style, 'direction');
  if (direction === 'rtl' || direction === 'ltr') out.direction = direction;
  // Read back as an absolute edge against the direction just parsed: SVG has
  // one relative pair where this model has a relative pair and an absolute
  // one, so the spelling cannot survive the trip — the rendered edge does.
  // SVG's initial `text-anchor` is `start`, which under `rtl` is the right
  // edge — while this model's default `align` is `left`. The two agree under
  // `ltr` and only there, so an absent anchor has to be written down when the
  // direction is what makes them disagree.
  const ltr = out.direction !== 'rtl';
  const anchor = styleValue(style, 'text-anchor') ?? (ltr ? undefined : 'start');
  if (anchor === 'start') out.align = ltr ? 'left' : 'right';
  else if (anchor === 'middle') out.align = 'center';
  else if (anchor === 'end') out.align = ltr ? 'right' : 'left';
  const ls = styleValue(style, 'letter-spacing', onWarn);
  if (ls != null) out.letterSpacing = ls;
  const decoration = styleValue(style, 'text-decoration-line', onWarn);
  if (decoration?.underline) out.underline = true;
  if (decoration?.strikethrough) out.strikethrough = true;
  if (decoration?.overline) out.overline = true;
  const transform = styleValue(style, 'text-transform', onWarn);
  if (transform && transform !== 'none') out.textTransform = transform;
  const variant = styleValue(style, 'font-variant', onWarn);
  if (variant === 'small-caps') out.fontVariantCaps = variant;
  const tabs = styleValue(style, 'tab-size', onWarn);
  if (tabs !== undefined) out.tabSize = tabs;
  // Read where the spaces are folded (`preservesSpace`); here it is only said what of it is not.
  styleValue(style, 'white-space', onWarn);
  // `lineHeight` is read from the lines' pitch and `data-weasel-line-height`
  // by the caller.
  // Edit-overlay-only chrome (`caretColor`, `selectionBackground`,
  // `selectionColor`) is intentionally not persisted — those are UI state,
  // not document content.
  return out;
}

/** Read a `<text>` element's glyph paint — the node's own fill and stroke,
 *  which are not typography and do not live in its `TextStyle`. */
function readTextPaint(
  el: Element,
  style: StyleContext,
  gradients: GradientTable,
  onWarn: (m: string) => void,
  nonScalingStroke = false,
): TextPaint {
  const out: TextPaint = {};
  if (style['fill'] != null || style['fill-opacity'] != null) out.fill = coreTextFill(style, gradients, onWarn);
  // Text strokes used to be dropped here with a warning: an SDF glyph is a
  // sampled field, with no geometry to stroke. The outline tier gave large
  // text real contours, so a stroke is now a paint like any other — and one
  // that stays in the document even at sizes that render it unstroked.
  const stroke = coreStroke(withOutlinedStroke(el, readStroke(style, gradients, onWarn, nonScalingStroke, hasPrivateMarkers(el))));
  if (stroke) out.stroke = stroke;
  return out;
}
