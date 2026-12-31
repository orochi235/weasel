import { laidOutPx } from './captureBaseline';
import { scrollbarsOf } from './captureControls';

/** Writes `declarations` inline on `out`, over any rule. */
export function writeAll(out: HTMLElement, declarations: Record<string, string>): void {
  for (const [name, value] of Object.entries(declarations)) out.style.setProperty(name, value, 'important');
}

interface Point {
  x: number;
  y: number;
}

function parentOf(el: Element): Element | null {
  const root = el.getRootNode();
  return el.assignedSlot ?? el.parentElement ?? (root instanceof ShadowRoot ? root.host : null);
}

function angleInDegrees(value: string): number {
  const angle = parseFloat(value);
  if (value.endsWith('turn')) return angle * 360;
  if (value.endsWith('grad')) return angle * 0.9;
  if (value.endsWith('rad')) return (angle * 180) / Math.PI;
  return angle;
}

function scaleFactor(value: string): number {
  const factor = parseFloat(value);
  return value.endsWith('%') ? factor / 100 : factor;
}

const INLINE_BOXES = new Set(['audio', 'button', 'canvas', 'embed', 'iframe', 'img', 'input', 'meter', 'object', 'progress', 'select', 'textarea']);

export const isInlineRun = (el: Element, style: CSSStyleDeclaration): boolean =>
  style.display === 'inline' && el.namespaceURI !== 'http://www.w3.org/2000/svg' && !INLINE_BOXES.has(el.localName);

function linearTransform(el: Element, style: CSSStyleDeclaration): DOMMatrix {
  const matrix = new DOMMatrix();
  const zoom = scaleFactor(style.getPropertyValue('zoom')) || 1;
  matrix.scaleSelf(zoom, zoom, zoom);
  if (style.display === 'contents' || isInlineRun(el, style)) return matrix;
  if (style.rotate && style.rotate !== 'none') {
    const [first = '0deg', second, third, fourth] = style.rotate.split(' ');
    const axes = fourth ? [Number(first), Number(second), Number(third)] : [Number(first === 'x'), Number(first === 'y'), Number(first !== 'x' && first !== 'y')];
    const [x = 0, y = 0, z = 1] = axes;
    matrix.rotateAxisAngleSelf(x, y, z, angleInDegrees(fourth ?? second ?? first));
  }
  if (style.scale && style.scale !== 'none') {
    const [x = 1, y = x, z = 1] = style.scale.split(/\s+/).map(scaleFactor);
    matrix.scaleSelf(x, y, z);
  }
  if (style.transform && style.transform !== 'none') {
    const own = new DOMMatrix(style.transform);
    own.m41 = own.m42 = own.m43 = 0;
    matrix.multiplySelf(own);
  }
  return matrix;
}

/** Converts a viewport displacement into the layout axes of `el`. */
export function localDisplacement(el: Element, x: number, y: number): Point {
  let matrix = new DOMMatrix();
  for (let at: Element | null = el; at; at = parentOf(at)) matrix = linearTransform(at, getComputedStyle(at)).multiply(matrix);
  const inverse = new DOMMatrix([matrix.a, matrix.b, matrix.c, matrix.d, 0, 0]).inverse();
  return Number.isFinite(inverse.a) ? inverse.transformPoint({ x, y }) : { x, y };
}

const PROBE = 'rgb(1, 254, 3)';

/** Which of `names`, colors of `el`'s, are `currentcolor`, which computes as a color: those that move with `color`. */
export function followingColor(el: Element, names: readonly string[]): string[] {
  const held = el.animate([{ color: PROBE }, { color: PROBE }], { duration: 1, fill: 'both' });
  held.pause();
  const style = getComputedStyle(el);
  const following = names.filter((name) => style.getPropertyValue(name) === PROBE);
  held.cancel();
  return following;
}

/**
 * Where `el` would be with `values` in effect. They are set by a paused animation, which starts no transition and
 * leaves its attributes alone, and inline only where the story's own `!important` beats that.
 */
function boxWith(el: Element, values: Record<string, string>): DOMRect {
  const held = el.animate([values, values], { duration: 1, fill: 'both' });
  held.pause();
  try {
    const style = getComputedStyle(el);
    const beaten = Object.entries(values).filter(([name, value]) => style.getPropertyValue(name) !== value);
    if (beaten.length === 0 || !('style' in el)) return el.getBoundingClientRect();
    return boxWithInline(el as HTMLElement, beaten);
  } finally {
    held.cancel();
  }
}

function boxWithInline(el: HTMLElement, values: readonly (readonly [string, string])[]): DOMRect {
  const was = el.getAttribute('style');
  try {
    for (const [name, value] of values) el.style.setProperty(name, value, 'important');
    return el.getBoundingClientRect();
  } finally {
    if (was === null) el.removeAttribute('style');
    else el.setAttribute('style', was);
  }
}

/** How far the sticky `el` stands from its place in the flow, in `scroller`'s own pixels. */
export function stuckOffset(el: Element, scroller: Element): Point {
  const [stands, flows] = [el.getBoundingClientRect(), boxWith(el, { position: 'static' })];
  return localDisplacement(parentOf(el) ?? scroller, stands.left - flows.left, stands.top - flows.top);
}

/**
 * What puts a copy of `el` where `el` stands live from `anchor`, whose copy holds it: an absolute box of its laid-out
 * size, before its own transforms.
 */
export function heldStyle(el: Element, anchor: Element): Record<string, string> {
  const box = boxWith(el, { transform: 'none', translate: 'none', rotate: 'none', scale: 'none' });
  const [style, border] = [getComputedStyle(el), getComputedStyle(anchor)];
  const px = (value: string) => parseFloat(value) || 0;
  // An anchor broken over lines holds a box from the first of them.
  const from = anchor.getClientRects()[0] ?? anchor.getBoundingClientRect();
  const center = localDisplacement(anchor, box.x + box.width / 2 - from.x - from.width / 2, box.y + box.height / 2 - from.y - from.height / 2);
  const zoom = scaleFactor(style.getPropertyValue('zoom')) || 1;
  const { width, height, across, down } = boxSize(el, style);
  const frame = boxSize(anchor, border);
  const left = (center.x + (frame.across - across * zoom) / 2 - px(border.borderLeftWidth)) / zoom;
  const top = (center.y + (frame.down - down * zoom) / 2 - px(border.borderTopWidth)) / zoom;
  return {
    position: 'absolute',
    inset: `${top}px auto auto ${left}px`,
    margin: '0',
    // Each may be a share of the box that held it live.
    padding: style.padding,
    'min-width': '0',
    'min-height': '0',
    'max-width': 'none',
    'max-height': 'none',
    width: `${width}px`,
    height: `${height}px`,
  };
}

function boxSize(el: Element, style: CSSStyleDeclaration) {
  const px = (value: string) => parseFloat(laidOutPx(value)) || 0;
  const borderBox = style.boxSizing === 'border-box';
  const bars = el instanceof HTMLElement && !borderBox ? scrollbarsOf(el, style) : { across: 0, down: 0 };
  const width = px(style.width) + bars.across;
  const height = px(style.height) + bars.down;
  const across = style.width.endsWith('px')
    ? width + (borderBox ? 0 : px(style.paddingLeft) + px(style.paddingRight) + px(style.borderLeftWidth) + px(style.borderRightWidth))
    : (el as HTMLElement).offsetWidth;
  const down = style.height.endsWith('px')
    ? height + (borderBox ? 0 : px(style.paddingTop) + px(style.paddingBottom) + px(style.borderTopWidth) + px(style.borderBottomWidth))
    : (el as HTMLElement).offsetHeight;
  return { width, height, across, down };
}
