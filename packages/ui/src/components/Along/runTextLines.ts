import { layoutBoxOf } from '@weasel-js/routing';
import type { Point } from '@weasel-js/geom';

/**
 * A stretch of a text node that lies on one line, as its copy draws it: `data` drawn, the node's characters from
 * `from` for `kept` of them, then `…` where the line is truncated; its client box, and where a truncated line's
 * drawn stretch is centered in the copy's own px.
 */
export interface TextLine {
  data: string;
  from: number;
  kept: number;
  direction?: 'ltr' | 'rtl';
  rect: DOMRect;
  center?: Point;
}

export type LinePoint = (x: number, y: number) => Point;

/** Splits a range where its character centers move across the copy's local inline axis. */
export function linesIn(node: Text, range: Range, whole: DOMRect, linePoint: LinePoint): TextLine[] {
  const { data } = node;
  if (typeof range.getClientRects !== 'function' || range.getClientRects().length <= 1) {
    return [{ data, from: 0, kept: data.length, rect: whole }];
  }
  const style = getComputedStyle(node.parentElement!);
  const size = Number.parseFloat(style.fontSize) || 16;
  const rowGap = Number.parseFloat(style.lineHeight);
  const threshold = Number.isFinite(rowGap) ? Math.max(rowGap / 2, 0.01) : size / 2;
  const preservesSpaces = /^(preserve|preserve-spaces|break-spaces)$/.test(style.whiteSpaceCollapse)
    || /^(pre|pre-wrap|break-spaces)$/.test(style.whiteSpace);
  const starts = [0];
  let lineY: number | null = null;
  for (let i = 0; i < data.length; ) {
    const next = Math.min(data.length, i + (isHighSurrogate(data.charCodeAt(i)) ? 2 : 1));
    range.setStart(node, i);
    range.setEnd(node, next);
    const c = range.getBoundingClientRect();
    if (c.width > 0 || c.height > 0) {
      const { y } = linePoint(c.left + c.width / 2, c.top + c.height / 2);
      if (lineY === null) lineY = y;
      else if (Math.abs(y - lineY) > threshold) {
        starts.push(i);
        lineY = y;
      }
    }
    i = next;
  }
  const lines: TextLine[] = [];
  starts.forEach((from, k) => {
    const stretch = data.slice(from, starts[k + 1] ?? data.length);
    const leading = preservesSpaces ? 0 : (stretch.match(/^[\t\n\r ]+/)?.[0].length ?? 0);
    const trailing = preservesSpaces ? 0 : (stretch.match(/[\t\n\r ]+$/)?.[0].length ?? 0);
    const end = from + stretch.length - trailing;
    const at = from + leading;
    if (end <= at) return;
    range.setStart(node, at);
    range.setEnd(node, end);
    const body = data.slice(at, end).replace(/[\r\n]+$/, '');
    if (body !== '') lines.push({ data: body, from: at, kept: body.length, rect: range.getBoundingClientRect() });
  });
  return lines;
}

const isHighSurrogate = (code: number): boolean => code >= 0xd800 && code <= 0xdbff;

interface InlineBounds { left: number; right: number }

/** The visible interval in copy pixels, and the line owner's content interval when it draws an ellipsis. */
export interface Clip extends InlineBounds {
  box: HTMLElement;
  top: number;
  ellipsis: InlineBounds | null;
  rtl: boolean;
}

export function clipOf(start: Element, item: Element, linePoint: LinePoint, sourceStyle: CSSStyleDeclaration): Clip | null {
  let clip: Clip | null = null;
  let lineOwner = true;
  for (let el: Element | null = start; el !== null; el = el.parentElement) {
    const cs = el === start ? sourceStyle : getComputedStyle(el);
    const block = cs.display !== 'inline' && cs.display !== 'contents' && cs.display !== '';
    if (block) {
      if (cs.overflowX && cs.overflowX !== 'visible' && 'offsetWidth' in el && /^horizontal/.test(cs.writingMode || 'horizontal-tb')) {
        const bounds = clipBox(el as HTMLElement, linePoint, cs, lineOwner && cs.textOverflow === 'ellipsis');
        if (clip === null) clip = bounds;
        else {
          clip.left = Math.max(clip.left, bounds.left);
          clip.right = Math.min(clip.right, bounds.right);
        }
      }
      lineOwner = false;
    }
    if (el === item) break;
  }
  return clip;
}

function clipBox(box: HTMLElement, linePoint: LinePoint, style: CSSStyleDeclaration, ellipsizes: boolean): Clip {
  const { left, top, width, height, axes, scale } = layoutBoxOf(box);
  const [a, b, c, d] = axes ?? [scale.x, 0, 0, scale.y];
  const centerX = left + (a * width + c * height) / 2;
  const centerY = top + (b * width + d * height) / 2;
  const center = linePoint(centerX, centerY);
  const inline = linePoint(centerX + a, centerY + b).x - center.x;
  const xOf = (x: number) => center.x + (x - width / 2) * inline;
  const near = Number.parseFloat(style.borderLeftWidth) || 0;
  const far = Number.parseFloat(style.borderRightWidth) || 0;
  // Client metrics are rounded to whole pixels. Keep the subpixel border box
  // where they report no scrollbar gutter.
  const gutter = width - near - far - box.clientWidth;
  const start = box.clientLeft - near >= 1 ? box.clientLeft : near;
  const end = gutter >= 1 ? start + box.clientWidth : width - far;
  const bounds = (a: number, b: number): InlineBounds => {
    const x = xOf(a);
    const y = xOf(b);
    return { left: Math.min(x, y), right: Math.max(x, y) };
  };
  const content = ellipsizes
    ? bounds(start + (Number.parseFloat(style.paddingLeft) || 0), end - (Number.parseFloat(style.paddingRight) || 0))
    : null;
  return { box, ...bounds(start, end), top: center.y, ellipsis: content, rtl: (style.direction === 'rtl') !== (inline < 0) };
}
