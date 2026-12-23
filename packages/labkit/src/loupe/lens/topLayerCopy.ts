type Box = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>;

/** What an element shows itself by while it is in the top layer, which rules keyed on that state give and its copy, never
 *  in it, would not match; and the size it was laid out at, against the page's viewport rather than the copy's. */
const CARRIED = [
  'display',
  'visibility',
  'opacity',
  'transform',
  'translate',
  'rotate',
  'box-sizing',
  'width',
  'height',
] as const;

/** Lifts a copy over the rest of the copy it lies in, free of every rule that would place or limit it there. */
const LIFTED: readonly (readonly [string, string])[] = [
  ['position', 'fixed'],
  ['inset', 'auto'],
  ['margin', '0'],
  ['min-width', '0'],
  ['max-width', 'none'],
  ['min-height', '0'],
  ['max-height', 'none'],
  ['z-index', '2147483647'],
  ['transition', 'none'],
  ['animation', 'none'],
];

/** How far, in client px, a copy may lie from where it is wanted before it is moved. */
const NEAR = 0.25;
/** How far a copy is moved to learn which way its own px run on the page. */
const STEP = 100;

function matches(el: Element, selector: string): boolean {
  try {
    return el.matches(selector);
  } catch {
    return false;
  }
}

const inTopLayer = (el: Element): el is HTMLElement =>
  (el.hasAttribute('popover') && matches(el, ':popover-open')) ||
  (el.localName === 'dialog' && matches(el, ':modal'));

const near = (a: Box, b: Box): boolean =>
  (['left', 'top', 'width', 'height'] as const).every((k) => Math.abs(a[k] - b[k]) <= NEAR);

/** The copy of one element in the top layer. */
interface Lifted {
  target: HTMLElement;
  /** The copy's own `style` attribute, given back once its source leaves the top layer. */
  style: string | null;
  scale: { x: number; y: number };
  left: number;
  top: number;
}

const set = (el: HTMLElement, name: string, value: string) =>
  el.style.setProperty(name, value, 'important');

const moveTo = (el: HTMLElement, left: number, top: number) => {
  set(el, 'left', `${left}px`);
  set(el, 'top', `${top}px`);
};

function scaleOf(css: string): { x: number; y: number } {
  const [x = 1, y = x] = css.split(' ').map(Number.parseFloat);
  return Number.isNaN(x) ? { x: 1, y: 1 } : { x, y };
}

/** Puts `lifted` over `want`, whatever its ancestors in the copy scale, turn or contain it by. */
function place(lifted: Lifted, want: Box): void {
  const { target, scale } = lifted;
  const now = target.getBoundingClientRect();
  if (!(now.width > 0 && now.height > 0) || near(now, want)) return;
  scale.x *= want.width / now.width;
  scale.y *= want.height / now.height;
  set(target, 'scale', `${scale.x} ${scale.y}`);
  const at = target.getBoundingClientRect();
  moveTo(target, lifted.left + STEP, lifted.top);
  const across = target.getBoundingClientRect();
  moveTo(target, lifted.left, lifted.top + STEP);
  const down = target.getBoundingClientRect();
  const m = {
    a: (across.left - at.left) / STEP,
    b: (across.top - at.top) / STEP,
    c: (down.left - at.left) / STEP,
    d: (down.top - at.top) / STEP,
  };
  const det = m.a * m.d - m.b * m.c;
  const dx = want.left - at.left;
  const dy = want.top - at.top;
  if (det !== 0) {
    lifted.left += (m.d * dx - m.c * dy) / det;
    lifted.top += (m.a * dy - m.b * dx) / det;
  }
  moveTo(target, lifted.left, lifted.top);
}

/** The copies of a root's open popovers and modal dialogs, which are never in the top layer themselves: that would take
 *  them out of the lens. Each is drawn over its copy where its source is drawn over the page. */
export class TopLayerCopies {
  private readonly lifted = new Map<HTMLElement, Lifted>();

  /** Lifts `target`, `source`'s copy, while `source` is in the top layer, and puts it back once it is not. */
  mirror(source: Element, target: Element): void {
    const held = this.lifted.get(source as HTMLElement);
    if (!inTopLayer(source)) {
      if (!held) return;
      if (held.style === null) held.target.removeAttribute('style');
      else held.target.setAttribute('style', held.style);
      this.lifted.delete(source as HTMLElement);
      return;
    }
    const copy = target as HTMLElement;
    const style = held ? held.style : copy.getAttribute('style');
    const shown = (source.ownerDocument.defaultView ?? window).getComputedStyle(source);
    for (const [name, value] of LIFTED) set(copy, name, value);
    for (const name of CARRIED) set(copy, name, shown.getPropertyValue(name));
    const scale = scaleOf(shown.getPropertyValue('scale'));
    set(copy, 'scale', `${scale.x} ${scale.y}`);
    const { left, top } = held ?? { left: 0, top: 0 };
    moveTo(copy, left, top);
    this.lifted.set(source, { target: copy, style, scale, left, top });
  }

  /** Puts each copy where `onto` maps its source's client box, in the client px of the copy's document. */
  position(onto: (box: Box) => Box): void {
    for (const [source, lifted] of this.lifted) place(lifted, onto(source.getBoundingClientRect()));
  }

  /** Forgets every copy, once they have been thrown away. */
  clear(): void {
    this.lifted.clear();
  }
}
