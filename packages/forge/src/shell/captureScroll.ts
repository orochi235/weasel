import { keepScrollbars } from './captureScrollbars';
import { FLAT } from './captureFlat';
import { stuckOffset, writeAll } from './captureMeasure';

/** Each child an element shows, with its copy. */
export type Shown = readonly (readonly [Element, Element])[];

type Children = ReadonlyMap<Element, Shown>;

const REPLACED = new Set(['audio', 'button', 'canvas', 'embed', 'iframe', 'img', 'input', 'meter', 'object', 'progress', 'select', 'svg', 'textarea']);

const TRANSFORMS = ['transform', 'translate', 'rotate', 'scale', 'perspective', 'filter', 'backdrop-filter'];

/** Whether a box is a run of its line, which takes no transform and holds no fixed box. */
const isInline = (el: Element, style: CSSStyleDeclaration) => style.display === 'inline' && !REPLACED.has(el.localName);

export function holdsFixed(el: Element, style: CSSStyleDeclaration): boolean {
  if (style.display === 'contents' || isInline(el, style)) return false;
  const set = (name: string) => (style.getPropertyValue(name) || 'none') !== 'none';
  return (
    TRANSFORMS.some(set) ||
    /paint|layout|strict|content/.test(style.contain) ||
    style.getPropertyValue('content-visibility') === 'auto' ||
    style.transformStyle === 'preserve-3d' ||
    style.willChange.split(',').some((name) => name.trim() === 'contain' || TRANSFORMS.includes(name.trim()))
  );
}

const holdsAbsolute = (el: Element, style: CSSStyleDeclaration) => (style.position || 'static') !== 'static' || holdsFixed(el, style);

const isScroller = (style: CSSStyleDeclaration) => /auto|scroll|hidden/.test(`${style.overflowX} ${style.overflowY}`);

interface Seat {
  absolute: Element | null;
  fixed: Element | null;
  sticks: boolean;
}

function shiftInsets(style: CSSStyleDeclaration, x: number, y: number): Record<string, string> {
  const moved = (value: string, by: number) => !value || value === 'auto' ? 'auto' : `calc(${value} + ${by}px)`;
  return {
    top: moved(style.top, y),
    right: moved(style.right, -x),
    bottom: moved(style.bottom, -y),
    left: moved(style.left, x),
  };
}

function keepPositions(scroller: Element, parent: Element, children: Children, seat: Seat, scrolled: boolean): void {
  for (const [el, copy] of children.get(parent) ?? []) {
    if (!('style' in copy)) continue;
    const style = getComputedStyle(el);
    if (style.display === 'none') continue;
    const out = copy as HTMLElement;
    if (style.display === 'contents') {
      keepPositions(scroller, el, children, seat, scrolled);
      continue;
    }
    const owner = style.position === 'absolute' ? seat.absolute : style.position === 'fixed' ? seat.fixed : undefined;
    if (scrolled && owner === scroller) writeAll(out, shiftInsets(style, -scroller.scrollLeft, -scroller.scrollTop));
    if (seat.sticks && style.position === 'sticky') {
      const { x, y } = stuckOffset(el, scroller);
      writeAll(out, { position: 'relative', isolation: 'isolate', inset: `${y}px auto auto ${x}px` });
    }
    if (el.localName === 'svg') continue;
    keepPositions(scroller, el, children, {
      absolute: holdsAbsolute(el, style) ? el : seat.absolute,
      fixed: holdsFixed(el, style) ? el : seat.fixed,
      sticks: seat.sticks && owner !== null && !isScroller(style),
    }, scrolled);
  }
}

function keepPositionedBy(el: Element, children: Children, scrolled: boolean): void {
  const style = getComputedStyle(el);
  keepPositions(el, el, children, {
    absolute: holdsAbsolute(el, style) ? el : null,
    fixed: holdsFixed(el, style) ? el : null,
    sticks: true,
  }, scrolled);
}

/** Places unscrolled content back under the scroller's clip without creating another containing block. */
export function keepScroll(el: Element, out: Element, children: Children): Element {
  if (!(el instanceof HTMLElement) || !('style' in out) || (!el.scrollLeft && !el.scrollTop)) return out;
  const outer = out as HTMLElement;
  const style = getComputedStyle(el);
  const content = out.ownerDocument.createElement('fg-scroll-content');
  content.setAttribute(FLAT, '');
  const x = -el.scrollLeft;
  const y = -el.scrollTop;
  const layout = Object.fromEntries(Array.from(style).filter((name) =>
    /^(?:grid-template-|grid-auto-|align-content$|align-items$|justify-content$|justify-items$|flex-direction$|flex-wrap$|row-gap$|column-gap$|column-count$|column-width$|column-fill$|column-rule-|padding-|text-overflow$)/.test(name),
  ).map((name) => [name, style.getPropertyValue(name)]));
  writeAll(content, {
    ...layout,
    display: style.display === 'block' || style.display === 'inline-block' ? 'flow-root' : style.display.replace(/^inline-/, ''),
    'box-sizing': 'border-box',
    width: `${el.clientWidth}px`,
    height: `${el.clientHeight}px`,
  });
  writeAll(outer, {
    display: style.display.startsWith('inline') ? 'inline-block' : 'flow-root',
    'box-sizing': 'border-box',
    width: `${el.offsetWidth}px`,
    height: `${el.offsetHeight}px`,
    padding: '0',
    overflow: 'hidden',
    'scrollbar-width': 'none',
    'scrollbar-gutter': 'auto',
    'min-width': '0',
    'min-height': '0',
    'max-width': 'none',
    'max-height': 'none',
  });
  content.append(...out.childNodes);
  const { left, top } = keepScrollbars(el, outer, style);
  writeAll(content, { margin: `${top + y}px ${el.offsetWidth - el.clientWidth - el.clientLeft - (parseFloat(style.borderRightWidth) || 0) - x}px ${-y}px ${left + x}px` });
  out.append(content);
  keepPositionedBy(el, children, true);
  return content;
}

/** Keeps the sticky boxes in content that the caller lays out unscrolled. */
export function keepStuck(el: Element, children: Children): void {
  keepPositionedBy(el, children, false);
}
