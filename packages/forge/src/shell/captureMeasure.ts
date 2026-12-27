import { scrollbarsOf } from './captureControls';

/** Writes `declarations` inline on `out`, over any rule. */
export function writeAll(out: HTMLElement, declarations: Record<string, string>): void {
  for (const [name, value] of Object.entries(declarations)) out.style.setProperty(name, value, 'important');
}

interface Point {
  x: number;
  y: number;
}

/** How many of the window's pixels one of `el`'s own is drawn as, on a zoomed stage. */
function scaleOf(el: Element): Point {
  const { width, height } = el.getBoundingClientRect();
  const { offsetWidth = 0, offsetHeight = 0 } = el as Partial<HTMLElement>;
  return { x: offsetWidth && width ? width / offsetWidth : 1, y: offsetHeight && height ? height / offsetHeight : 1 };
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
  const scale = scaleOf(scroller);
  const [stands, flows] = [el.getBoundingClientRect(), boxWith(el, { position: 'static' })];
  return { x: (stands.left - flows.left) / scale.x, y: (stands.top - flows.top) / scale.y };
}

/**
 * What puts a copy of `el` where `el` stands live from `anchor`, whose copy holds it: an absolute box of its laid-out
 * size, before its own transforms. `scaled` is an element at the scale both are drawn at.
 */
export function heldStyle(el: Element, anchor: Element, scaled: Element): Record<string, string> {
  const box = boxWith(el, { transform: 'none', translate: 'none', rotate: 'none', scale: 'none' });
  const [scale, style, border] = [scaleOf(scaled), getComputedStyle(el), getComputedStyle(anchor)];
  const px = (value: string) => parseFloat(value) || 0;
  // An anchor broken over lines holds a box from the first of them.
  const from = anchor.getClientRects()[0] ?? anchor.getBoundingClientRect();
  const left = (box.left - from.left) / scale.x - px(border.borderLeftWidth);
  const top = (box.top - from.top) / scale.y - px(border.borderTopWidth);
  // A content box computes as what its scrollbars leave, and is asked for with them.
  const bars = el instanceof HTMLElement && style.boxSizing === 'content-box' ? scrollbarsOf(el, style) : { across: 0, down: 0 };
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
    width: `${px(style.width) + bars.across}px`,
    height: `${px(style.height) + bars.down}px`,
  };
}
