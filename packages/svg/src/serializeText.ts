/** Writing `<text>` and its `<tspan>` runs. */

import { escapeAttr, lossesOf } from '@weasel-js/registry';
import { TEXT_STYLE_COVERAGE } from './coverage';
import type { FontRequest, Stroke } from '@weasel-js/core';
import type { StyledRun, TextPoseLayout } from '@weasel-js/text';
import { isSolidPaint, resolveScreenLength } from '@weasel-js/core';
import { halfLeadingFor, numericWeight, resolveRunFace, resolveTextStyle, scriptMetricsFor } from '@weasel-js/text';
import { metaAttrsXml, metaElementsXml } from './metaXml';
import type { SvgTextNode } from './types';
import { trimNumber } from './transform';
import type { PaintServerRegistry } from './paintServers';
import { anchorOffset, lineStarts, svgDirection } from './textAnchor';
import { boxTransformAttr } from './placeBox';
import { coreStrokeAttrs, opacityAttr, type Warn } from './strokeAttrs';
import { ALIGN_ATTR, DIRECTION_ATTR, LINE_HEIGHT_ATTR, linesXml } from './tspanLines';
import { LAID_ATTR, laidLinesXml, usableLayout } from './laidLines';

const NO_FAMILIES: ReadonlyMap<string, string> = new Map();

/**
 * Emit a `<text>` element. `x` is the `text-anchor` point: the box's left
 * edge, center, or right edge as its alignment resolves.
 * `dominant-baseline="text-before-edge"` makes `y` the top of the box, and
 * the width and height, which SVG text doesn't model, go in `data-weasel-*`.
 * That sets the face's ascent on the box top, where weasel's layout puts half
 * the leading first, so a `dy` moves the lines down by it; weasel's reader
 * reads only `y`. A face nothing measured gets no `dy`.
 *
 * Given the node's `layout`, each line is written where it lays out instead
 * (`laidLinesXml`), and `y` stays the box top for weasel's own reader. A family
 * `families` maps is written as the list it maps to: the node is laid out and
 * measured in the family it names.
 *
 * An auto direction that resolves to `rtl` writes `direction="rtl"`, which SVG needs, beside
 * `data-weasel-direction="auto"`, so weasel's reader keeps the direction auto; under it a `start` or `end`
 * alignment goes in `data-weasel-align`, as `justify` does.
 */
export function textXml(
  node: SvgTextNode, registry: PaintServerRegistry, namespaces: Record<string, string>, warn: Warn,
  given?: TextPoseLayout | null, families: ReadonlyMap<string, string> = NO_FAMILIES,
): string {
  const layout = usableLayout(given, node.text);
  const resolved = resolveTextStyle(node.style);
  const x = node.x + anchorOffset(node.style, node.width, node.text);
  const leading = layout ? undefined : halfLeadingFor(
    resolved.fontFamily, numericWeight(resolved.fontWeight), resolved.fontStyle, resolved.fontSize, resolved.lineHeight,
  );
  const attrs: string[] = [
    `x="${trimNumber(x)}"`,
    `y="${trimNumber(node.y)}"`,
    layout ? `${LAID_ATTR}="lines"` : `dominant-baseline="text-before-edge"`,
    ...(leading ? [`dy="${trimNumber(leading)}"`] : []),
    // SVG's default whitespace handling would collapse indentation and runs
    // of spaces away on re-import.
    `xml:space="preserve"`,
    `data-weasel-width="${trimNumber(node.width)}"`,
    `data-weasel-height="${trimNumber(node.height)}"`,
  ];

  const style = node.style;
  if (style) for (const { lost } of lossesOf(TEXT_STYLE_COVERAGE, style)) warn(lost);
  // SVG user space has no camera, so a `{ px }` size writes as that many
  // user units — the reading it already has at scale 1.
  if (style?.fontSize != null) attrs.push(`font-size="${trimNumber(resolveScreenLength(style.fontSize, 1))}"`);
  // Always stated: SVG's own default family is the user agent's, often a serif, not the canvas's.
  attrs.push(`font-family="${escapeAttr(families.get(resolved.fontFamily) ?? resolved.fontFamily)}"`);
  if (style?.fontWeight != null) attrs.push(`font-weight="${escapeAttr(String(style.fontWeight))}"`);
  if (style?.fontStyle && style.fontStyle !== 'normal') attrs.push(`font-style="${style.fontStyle}"`);
  if (style?.fontVariantCaps === 'small-caps') attrs.push('font-variant="small-caps"');
  if (style?.lang) attrs.push(`xml:lang="${escapeAttr(style.lang)}"`);
  const direction = svgDirection(style, node.text);
  const auto = (style?.direction ?? 'auto') === 'auto';
  // A stated `ltr` is written too: absent reads back as the text's own direction.
  if (direction === 'rtl' || style?.direction === 'ltr') attrs.push(`direction="${direction}"`);
  if (auto && direction === 'rtl') attrs.push(`${DIRECTION_ATTR}="auto"`);
  let anchor: 'start' | 'middle' | 'end' = 'start';
  if (style?.align != null || direction === 'rtl') {
    // `text-anchor` is reading-order relative in SVG exactly as `start` / `end`
    // are here, so only the absolute pair has to be turned into an edge the
    // reader resolves the same way.
    const align = style?.align ?? 'left';
    // SVG text does not wrap, so `text-anchor` has no justify: a justified
    // node is anchored at its start edge, with each laid-out word placed by
    // its own `x`. `data-weasel-align` keeps the justification for weasel.
    anchor = align === 'center' ? 'middle'
      : align === 'start' || align === 'justify' ? 'start'
      : align === 'end' ? 'end'
      : (align === 'left') === (direction === 'ltr') ? 'start' : 'end';
    if (anchor !== 'start') attrs.push(`text-anchor="${anchor}"`);
    // Under an auto direction a paragraph reading the other way takes `start` and `end` at its own edges.
    if (align === 'justify' || (auto && (align === 'start' || align === 'end'))) attrs.push(`${ALIGN_ATTR}="${align}"`);
  }
  if (style?.letterSpacing != null && style.letterSpacing !== 0) {
    attrs.push(`letter-spacing="${trimNumber(resolveScreenLength(style.letterSpacing, 1))}"`);
  }
  const decoration = textDecorationValue(style?.underline, style?.strikethrough, style?.overline);
  if (decoration) attrs.push(`text-decoration="${decoration}"`);
  if (style?.script) attrs.push(`baseline-shift="${style.script}"`);
  // A CSS property rather than an SVG 1.1 presentation attribute, so it goes
  // where every CSS-aware reader looks for it.
  if (style?.textTransform && style.textTransform !== 'none') {
    attrs.push(`style="text-transform:${style.textTransform}"`);
  }
  // SVG text never wraps, so this is for weasel's own reader, beside the box
  // width it wraps at.
  if (style?.wrap) {
    attrs.push('data-weasel-wrap="true"');
    if (!layout) warn('text that wraps at its box width is written unwrapped: SVG text does not wrap, so other'
      + ' readers draw one line per hard break (weasel reads the wrap back)');
  }
  if (style?.tabSize != null) attrs.push(`data-weasel-tab-size="${trimNumber(style.tabSize)}"`);
  if (node.verticalAlign && node.verticalAlign !== 'top') {
    attrs.push(`data-weasel-vertical-align="${node.verticalAlign}"`);
    if (!layout) warn(`text aligned to the ${node.verticalAlign} of its box is written top-aligned: SVG text has`
      + ' no box, so other readers draw it at the top (weasel reads the alignment back)');
  }
  // The lines' `dy` shows the pitch to every reader, but a single line has
  // none, and laid-out lines are pitched by their tallest run.
  if (style?.lineHeight != null) attrs.push(`${LINE_HEIGHT_ATTR}="${trimNumber(style.lineHeight)}"`);
  if (node.fill !== undefined) {
    const paint = node.fill?.paint;
    if (!paint) attrs.push('fill="none"');
    else {
      attrs.push(`fill="${isSolidPaint(paint) ? escapeAttr(paint.color) : registry.ref(paint)}"`);
      attrs.push(...opacityAttr('fill-opacity', paint.opacity));
    }
  }
  for (const a of coreStrokeAttrs(node.stroke, registry, warn)) attrs.push(a);
  if (node.opacity != null && node.opacity !== 1) {
    attrs.push(`opacity="${trimNumber(node.opacity)}"`);
  }
  const frame = boxTransformAttr(node);
  if (frame) attrs.push(frame);

  const pieces = node.runs && node.runs.length > 0
    ? node.runs.map((r) => ({ text: r.text, attrs: runAttrs(r, style, node.fill?.paint?.opacity, node.stroke, registry, warn, families) }))
    : [{ text: node.text, attrs: null }];
  const body = layout
    ? laidLinesXml(pieces, layout, { anchor, rtl: direction === 'rtl' })
    : linesXml(pieces, x, resolved.fontSize * resolved.lineHeight, leading ?? 0, lineStarts(node, direction));
  const metaAttrs = metaAttrsXml(node.meta, namespaces);
  const metaEls = metaElementsXml(node.meta, namespaces);
  return `<text ${attrs.join(' ')}${metaAttrs}>${body}${metaEls}</text>`;
}

/**
 * The face whose metrics size `run`'s script, for a run that overrode only
 * the rise and so must spell the preset's size out. `undefined` for every
 * other run.
 */
export function scriptSizeFace(
  run: StyledRun, style: SvgTextNode['style'],
): Required<FontRequest> | undefined {
  if (run.script == null || run.baselineShift == null) return undefined;
  const face = resolveRunFace(run, resolveTextStyle(style));
  return { family: face.fontFamily, weight: face.fontWeight, style: face.fontStyle };
}

/** The attributes of the `<tspan>` a run is written as. */
function runAttrs(
  run: StyledRun,
  style: SvgTextNode['style'],
  nodeFillOpacity: number | undefined,
  nodeStroke: Stroke | null | undefined,
  registry: PaintServerRegistry,
  warn: Warn,
  families: ReadonlyMap<string, string>,
): string[] {
  const attrs: string[] = [];
  if (run.fontWeight != null) attrs.push(`font-weight="${run.fontWeight}"`);
  else if (run.bold) attrs.push(`font-weight="700"`);
  if (run.italic != null) attrs.push(`font-style="${run.italic ? 'italic' : 'normal'}"`);
  // `normal` included: on a run it overrides small caps the node passes down.
  if (run.fontVariantCaps) attrs.push(`font-variant="${run.fontVariantCaps}"`);
  if (run.fontFamily) attrs.push(`font-family="${escapeAttr(families.get(run.fontFamily) ?? run.fontFamily)}"`);
  if (run.lang) attrs.push(`xml:lang="${escapeAttr(run.lang)}"`);
  // A percentage `font-size` is relative to the parent's, which is what
  // `fontScale` means; an absolute `fontSize` wins over it.
  //
  // `baseline-shift="super"` carries the preset's *size* as well as its rise,
  // so a run that overrode only the rise must spell the size out, or the
  // superscript comes back full-size at a raised baseline.
  const face = scriptSizeFace(run, style);
  const presetScale = face && run.script
    ? scriptMetricsFor(face.family, face.weight, face.style)[run.script].size
    : undefined;
  const scale = run.fontScale ?? presetScale;
  if (run.fontSize != null) attrs.push(`font-size="${trimNumber(resolveScreenLength(run.fontSize, 1))}"`);
  else if (scale != null) attrs.push(`font-size="${trimNumber(scale * 100)}%"`);
  // Same story for `baseline-shift`: an SVG percentage resolves against the
  // parent's font size, which is the unit `baselineShift` is already in.
  if (run.baselineShift != null) {
    attrs.push(`baseline-shift="${trimNumber(run.baselineShift * 100)}%"`);
  } else if (run.script) {
    attrs.push(`baseline-shift="${run.script}"`);
  }
  // Unlike at node level, a run-level `0` is an override, not "inherit the
  // node's letterSpacing", so it is emitted whenever set.
  if (run.letterSpacing != null) {
    attrs.push(`letter-spacing="${trimNumber(resolveScreenLength(run.letterSpacing, 1))}"`);
  }
  const runDecoration = textDecorationValue(run.underline, run.strikethrough, run.overline);
  if (runDecoration) attrs.push(`text-decoration="${runDecoration}"`);
  if (run.fill !== undefined) {
    const paint = run.fill?.paint;
    if (!paint) attrs.push('fill="none"');
    else {
      attrs.push(`fill="${isSolidPaint(paint) ? escapeAttr(paint.color) : registry.ref(paint)}"`);
      // A run's fill replaces the node's, where a `<tspan>` would inherit its `fill-opacity`.
      const own = opacityAttr('fill-opacity', paint.opacity);
      attrs.push(...(own.length || !writesOpacity(nodeFillOpacity) ? own : ['fill-opacity="1"']));
    }
  }
  // A run's stroke replaces the node's, so one that paints nothing has to say so.
  const strokes = coreStrokeAttrs(run.stroke, registry, warn);
  if (run.stroke && strokes.length === 0 && nodeStroke) strokes.push('stroke="none"');
  for (const a of strokes) attrs.push(a);
  if (run.stroke) attrs.push(...strokeResets(run.stroke, nodeStroke));
  // `none` included: on a run it overrides a transform the node would pass down.
  if (run.textTransform) attrs.push(`style="text-transform:${run.textTransform}"`);
  // One value turns every glyph of the tspan: a glyph past a list's end takes its last.
  if (run.rotate) attrs.push(`rotate="${trimNumber(run.rotate)}"`);
  return attrs;
}

/** Whether `opacityAttr` writes `v` out. */
const writesOpacity = (v: number | undefined): boolean => opacityAttr('', v).length > 0;

/** The initial values of the stroke properties `node` sets and `run` leaves
 *  unset: a run's stroke replaces the node's, where a `<tspan>` would inherit them. */
function strokeResets(run: Stroke, node: Stroke | null | undefined): string[] {
  if (!node) return [];
  const out: string[] = [];
  if (writesOpacity(node.paint?.opacity) && !writesOpacity(run.paint?.opacity)) out.push('stroke-opacity="1"');
  if (node.cap && !run.cap) out.push('stroke-linecap="butt"');
  if (node.join && !run.join) out.push('stroke-linejoin="miter"');
  if (node.dash?.length && !run.dash?.length) out.push('stroke-dasharray="none"');
  else if (node.dashOffset && !run.dashOffset) out.push('stroke-dashoffset="0"');
  if (node.miterLimit != null && run.miterLimit == null) out.push('stroke-miterlimit="4"');
  return out;
}

/** The flags as an SVG `text-decoration` value, or `null` when none is set. */
function textDecorationValue(
  underline: boolean | undefined,
  strikethrough: boolean | undefined,
  overline: boolean | undefined,
): string | null {
  const tokens: string[] = [];
  if (underline) tokens.push('underline');
  if (strikethrough) tokens.push('line-through');
  if (overline) tokens.push('overline');
  return tokens.length > 0 ? tokens.join(' ') : null;
}
