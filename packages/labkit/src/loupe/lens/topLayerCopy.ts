import { composedParent } from '../elementMap';
import { stillCopy } from './copyState';
import { stillLoads } from './frameCopy';

const CARRIED = [
  'display',
  'visibility',
  'opacity',
  'transform',
  'transform-origin',
  'translate',
  'rotate',
  'scale',
  'box-sizing',
  'width',
  'height',
] as const;

const LIFTED = [
  ['position', 'absolute'],
  ['inset', 'auto'],
  ['margin', '0'],
  ['min-width', '0'],
  ['max-width', 'none'],
  ['min-height', '0'],
  ['max-height', 'none'],
  ['z-index', '0'],
  ['transition', 'none'],
  ['animation', 'none'],
] as const;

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

interface Lifted {
  target: HTMLElement;
  entry: HTMLElement;
  anchor: Comment;
  style: string | null;
  left: number;
  top: number;
}

const set = (el: HTMLElement, name: string, value: string) =>
  el.style.setProperty(name, value, 'important');

const moveTo = (el: HTMLElement, left: number, top: number) => {
  set(el, 'left', `${left}px`);
  set(el, 'top', `${top}px`);
};

function overlapsInFront(a: HTMLElement, b: HTMLElement): number {
  const ra = a.getBoundingClientRect();
  const rb = b.getBoundingClientRect();
  const left = Math.max(ra.left, rb.left);
  const right = Math.min(ra.right, rb.right);
  const top = Math.max(ra.top, rb.top);
  const bottom = Math.min(ra.bottom, rb.bottom);
  if (left >= right || top >= bottom) return 0;
  const stack = a.ownerDocument.elementsFromPoint((left + right) / 2, (top + bottom) / 2);
  const ia = stack.findIndex((el) => a.contains(el));
  const ib = stack.findIndex((el) => b.contains(el));
  return ia >= 0 && ib >= 0 ? ib - ia : 0;
}

function initialOrder(entries: [HTMLElement, Lifted][]): [HTMLElement, Lifted][] {
  const behind = new Map<HTMLElement, Set<HTMLElement>>();
  for (const [i, [source]] of entries.entries()) {
    for (const [other] of entries.slice(i + 1)) {
      const order = overlapsInFront(source, other);
      if (order === 0) continue;
      const [back, front] = order > 0 ? [other, source] : [source, other];
      const blockers = behind.get(front) ?? new Set<HTMLElement>();
      blockers.add(back);
      behind.set(front, blockers);
    }
  }
  const ordered: [HTMLElement, Lifted][] = [];
  while (entries.length) {
    const ready = entries.findIndex(([source]) => !behind.get(source)?.size);
    const entry = entries.splice(Math.max(0, ready), 1)[0];
    if (!entry) break;
    ordered.push(entry);
    for (const blockers of behind.values()) blockers.delete(entry[0]);
  }
  return ordered;
}

function ancestryOf(source: Element, root: Element, framed: boolean): Element[] {
  const ancestors: Element[] = [];
  if (source === root) return ancestors;
  for (let el = composedParent(source); el; el = composedParent(el)) {
    if (el !== root || !framed) ancestors.unshift(el);
    if (el === root) break;
  }
  return ancestors;
}

/** Copies of top-layer elements in the source's client coordinates, above the ordinary copy. */
export class TopLayerCopies {
  private readonly lifted = new Map<HTMLElement, Lifted>();
  private readonly order = new WeakMap<Element, number>();
  private opened = 0;
  private layer: HTMLElement | null = null;
  private framed = false;
  private root: Element | null = null;
  private container: Element | null = null;

  noteToggle(target: Element, open: boolean): void {
    if (open) this.order.set(target, ++this.opened);
    else this.order.delete(target);
  }

  setContainer(root: Element, container: Element, framed: boolean): void {
    this.root = root;
    this.container = container;
    this.framed = framed;
    const layer = container.ownerDocument.createElement('div');
    layer.setAttribute('data-lk-copy-top', '');
    Object.assign(layer.style, {
      position: framed ? 'fixed' : 'absolute',
      left: '0px',
      top: '0px',
      width: '100px',
      height: '100px',
      zIndex: 'var(--wzl-z-drag, 10000)',
      transformOrigin: '0 0',
      pointerEvents: 'none',
    });
    this.layer = layer;
  }

  private lift(source: HTMLElement, copy: HTMLElement): Lifted | null {
    const layer = this.layer;
    if (!layer || !this.container || !this.root) return null;
    if (!layer.isConnected) {
      // Kept to stacking contexts of their own, so no z-index inside the copy reaches over the layer.
      for (const el of this.container.children) set(el as HTMLElement, 'isolation', 'isolate');
      this.container.append(layer);
    }
    const entry = copy.ownerDocument.createElement('div');
    Object.assign(entry.style, { position: 'absolute', inset: '0', zIndex: '0' });
    let parent: Element = entry;
    for (const el of ancestryOf(source, this.root, this.framed)) {
      const shell = el.cloneNode(false) as HTMLElement;
      if (this.framed) stillLoads(shell);
      else stillCopy(shell);
      set(shell, 'display', 'contents');
      parent.append(shell);
      parent = shell;
    }
    const anchor = copy.ownerDocument.createComment('');
    const style = copy.getAttribute('style');
    copy.replaceWith(anchor);
    parent.append(copy);
    layer.append(entry);
    moveTo(copy, 0, 0);
    return { target: copy, entry, anchor, style, left: 0, top: 0 };
  }

  mirror(source: Element, target: Element): void {
    const key = source as HTMLElement;
    const held = this.lifted.get(key);
    if (!inTopLayer(source)) {
      if (!held) return;
      if (held.style === null) held.target.removeAttribute('style');
      else held.target.setAttribute('style', held.style);
      held.anchor.replaceWith(held.target);
      held.entry.remove();
      this.lifted.delete(key);
      return;
    }
    const lifted = held ?? this.lift(source, target as HTMLElement);
    if (!lifted) return;
    const shown = source.ownerDocument.defaultView?.getComputedStyle(source);
    if (!shown) return;
    for (const [name, value] of LIFTED) set(lifted.target, name, value);
    for (const name of CARRIED) set(lifted.target, name, shown.getPropertyValue(name));
    moveTo(lifted.target, lifted.left, lifted.top);
    this.lifted.set(source, lifted);
  }

  restack(): void {
    const layer = this.layer;
    if (!layer || this.lifted.size < 2) return;
    const initial: [HTMLElement, Lifted][] = [];
    const observed: [HTMLElement, Lifted][] = [];
    for (const entry of this.lifted) {
      (this.order.has(entry[0]) ? observed : initial).push(entry);
    }
    initial.sort(([a], [b]) => (a.compareDocumentPosition(b) & 4 ? -1 : 1));
    observed.sort(([a], [b]) => (this.order.get(a) ?? 0) - (this.order.get(b) ?? 0));
    const ordered = [...initialOrder(initial), ...observed];
    for (const [i, [, { entry }]] of ordered.entries()) {
      if (layer.children.item(i) !== entry) layer.insertBefore(entry, layer.children.item(i));
    }
  }

  position(origin: { x: number; y: number }, scale: { x: number; y: number }): void {
    const layer = this.layer;
    if (!layer || this.lifted.size === 0) return;
    layer.style.transform = `scale(${1 / scale.x}, ${1 / scale.y})`;
    const bounds = layer.getBoundingClientRect();
    if (bounds.width === 0 || bounds.height === 0) return;
    for (const [source, lifted] of this.lifted) {
      const { target } = lifted;
      const want = source.getBoundingClientRect();
      const at = target.getBoundingClientRect();
      const left =
        lifted.left + want.left - origin.x - (100 * (at.left - bounds.left)) / bounds.width;
      const top = lifted.top + want.top - origin.y - (100 * (at.top - bounds.top)) / bounds.height;
      if (Math.abs(left - lifted.left) < 0.01 && Math.abs(top - lifted.top) < 0.01) continue;
      lifted.left = left;
      lifted.top = top;
      moveTo(target, left, top);
    }
  }

  clear(): void {
    this.layer?.remove();
    this.layer = null;
    this.container = null;
    this.root = null;
    this.lifted.clear();
  }
}
