import { composedParent } from '../elementMap';
import { stillCopy } from './copyState';
import { copyPairs } from './copyTree';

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
  styles: readonly [HTMLElement, string | null][];
  backdrop: HTMLElement;
  left: number;
  top: number;
}

const set = (el: HTMLElement, name: string, value: string) =>
  el.style.setProperty(name, value, 'important');

const moveTo = (el: HTMLElement, left: number, top: number) => {
  set(el, 'left', `${left}px`);
  set(el, 'top', `${top}px`);
};

type HitRoot = Document | ShadowRoot;

function hitPath(element: Element): Map<HitRoot, Element> {
  const path = new Map<HitRoot, Element>();
  for (let el: Element | null = element; el; ) {
    const root = el.getRootNode() as HitRoot;
    path.set(root, el);
    el = 'host' in root ? root.host : null;
  }
  return path;
}

function overlapsInFront(a: HTMLElement, b: HTMLElement): number {
  const ra = a.getBoundingClientRect();
  const rb = b.getBoundingClientRect();
  const left = Math.max(ra.left, rb.left);
  const right = Math.min(ra.right, rb.right);
  const top = Math.max(ra.top, rb.top);
  const bottom = Math.min(ra.bottom, rb.bottom);
  if (left >= right || top >= bottom) return 0;
  const other = hitPath(b);
  for (const [root, hitA] of hitPath(a)) {
    const hitB = other.get(root);
    if (!hitB || hitA === hitB) continue;
    const stack = root.elementsFromPoint((left + right) / 2, (top + bottom) / 2);
    const ia = stack.findIndex((el) => hitA.contains(el));
    const ib = stack.findIndex((el) => hitB.contains(el));
    if (ia >= 0 && ib >= 0) return ib - ia;
    // A modal's inert surroundings cannot appear in the hit stack.
    if (ia >= 0 && matches(a, ':modal')) return 1;
    if (ib >= 0 && matches(b, ':modal')) return -1;
    return 0;
  }
  return 0;
}

function initialOrder<T>(entries: [HTMLElement, T][]): [HTMLElement, T][] {
  const first = entries.at(0)?.[0];
  if (!first || entries.length < 2) return entries;
  const Sheet = first.ownerDocument.defaultView?.CSSStyleSheet;
  if (!Sheet?.prototype.replaceSync) return orderByHits(entries);
  const sheet = new Sheet();
  sheet.replaceSync(':is(:popover-open, :modal) { pointer-events: auto !important; }');
  const roots = new Map<HitRoot, CSSStyleSheet[]>();
  try {
    for (const [source] of entries) {
      for (const root of hitPath(source).keys()) {
        if (roots.has(root)) continue;
        const previous = root.adoptedStyleSheets;
        root.adoptedStyleSheets = [...previous, sheet];
        roots.set(root, previous);
      }
    }
    return orderByHits(entries);
  } finally {
    for (const [root, previous] of roots) root.adoptedStyleSheets = previous;
  }
}

function orderByHits<T>(entries: [HTMLElement, T][]): [HTMLElement, T][] {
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
  const ordered: [HTMLElement, T][] = [];
  while (entries.length) {
    const ready = entries.findIndex(([source]) => !behind.get(source)?.size);
    const entry = entries.splice(Math.max(0, ready), 1)[0];
    if (!entry) break;
    ordered.push(entry);
    for (const blockers of behind.values()) blockers.delete(entry[0]);
  }
  return ordered;
}

function ancestryOf(source: Element, root: Element): Element[] {
  const ancestors: Element[] = [];
  if (source === root) return ancestors;
  for (let el = composedParent(source); el; el = composedParent(el)) {
    ancestors.unshift(el);
    if (el === root) break;
  }
  return ancestors;
}

function copyStyle(target: HTMLElement, style: CSSStyleDeclaration): void {
  for (const name of style) set(target, name, style.getPropertyValue(name));
}

function hideNative(target: HTMLElement): void {
  if (matches(target, ':modal')) (target as HTMLDialogElement).close();
  if (matches(target, ':popover-open')) target.hidePopover();
}

function showNative(source: HTMLElement, target: HTMLElement): void {
  if (matches(source, ':modal')) {
    target.inert = true;
    target.removeAttribute('open');
    (target as HTMLDialogElement).showModal();
  } else {
    target.setAttribute('popover', 'manual');
    target.showPopover();
  }
}

/** Copies of top-layer elements in the source's client coordinates, above the ordinary copy. */
export class TopLayerCopies {
  private readonly native = new Map<HTMLElement, HTMLElement>();
  private orderChanged = true;
  private stacking: HTMLElement[] = [];
  private isolation: { target: HTMLElement; value: string; priority: string }[] = [];
  private readonly lifted = new Map<HTMLElement, Lifted>();
  private readonly order = new WeakMap<Element, number>();
  private opened = 0;
  private layer: HTMLElement | null = null;
  private framed = false;
  private root: Element | null = null;
  private container: Element | null = null;

  noteToggle(target: Element, open: boolean): void {
    this.orderChanged = true;
    if (open) this.order.set(target, ++this.opened);
    else this.order.delete(target);
  }

  setContainer(root: Element, container: Element, framed: boolean): void {
    this.root = root;
    this.container = container;
    this.framed = framed;
    if (framed) return;
    const layer = container.ownerDocument.createElement('div');
    layer.setAttribute('data-lk-copy-top', '');
    Object.assign(layer.style, {
      position: 'absolute',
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
      for (const el of this.container.children) {
        const target = el as HTMLElement;
        const { style } = target;
        this.isolation.push({
          target,
          value: style.getPropertyValue('isolation'),
          priority: style.getPropertyPriority('isolation'),
        });
        set(target, 'isolation', 'isolate');
      }
      this.container.append(layer);
    }
    const entry = copy.ownerDocument.createElement('div');
    Object.assign(entry.style, { position: 'absolute', inset: '0', zIndex: '0' });
    const backdrop = copy.ownerDocument.createElement('div');
    entry.append(backdrop);
    let parent: Element = entry;
    for (const el of ancestryOf(source, this.root)) {
      const shell = el.cloneNode(false) as HTMLElement;
      stillCopy(shell);
      set(shell, 'display', 'contents');
      parent.append(shell);
      parent = shell;
    }
    const anchor = copy.ownerDocument.createComment('');
    const styles: [HTMLElement, string | null][] = [];
    for (const [, target] of copyPairs([source, copy])) {
      if ('style' in target) styles.push([target as HTMLElement, target.getAttribute('style')]);
    }
    copy.replaceWith(anchor);
    parent.append(copy);
    layer.append(entry);
    moveTo(copy, 0, 0);
    return { target: copy, entry, anchor, styles, backdrop, left: 0, top: 0 };
  }

  mirror(source: Element, target: Element): void {
    const key = source as HTMLElement;
    if (this.framed) {
      if (inTopLayer(source)) {
        if (!this.native.has(source)) this.orderChanged = true;
        this.native.set(source, target as HTMLElement);
      } else if (this.native.delete(key)) {
        this.orderChanged = true;
        const copy = target as HTMLElement;
        hideNative(copy);
        const popover = source.getAttribute('popover');
        if (popover === null) copy.removeAttribute('popover');
        else copy.setAttribute('popover', popover);
        copy.toggleAttribute('inert', source.hasAttribute('inert'));
        this.stacking = this.stacking.filter((item) => item !== key);
      }
      return;
    }
    const held = this.lifted.get(key);
    if (!inTopLayer(source)) {
      if (!held) return;
      for (const [el, style] of held.styles) {
        if (style === null) el.removeAttribute('style');
        else el.setAttribute('style', style);
      }
      held.anchor.replaceWith(held.target);
      held.entry.remove();
      this.lifted.delete(key);
      this.orderChanged = true;
      if (this.lifted.size === 0) this.detachLayer();
      return;
    }
    if (!held) this.orderChanged = true;
    const lifted = held ?? this.lift(source, target as HTMLElement);
    if (!lifted) return;
    const view = source.ownerDocument.defaultView;
    if (!view) return;
    for (const [from, to] of copyPairs([source, lifted.target])) {
      if ('style' in to) copyStyle(to as HTMLElement, view.getComputedStyle(from));
    }
    copyStyle(lifted.backdrop, view.getComputedStyle(source, '::backdrop'));
    set(lifted.backdrop, 'position', 'absolute');
    set(lifted.backdrop, 'pointer-events', 'none');
    for (const [name, value] of LIFTED) set(lifted.target, name, value);
    moveTo(lifted.target, lifted.left, lifted.top);
    this.lifted.set(source, lifted);
  }

  private ordered<T>(entries: ReadonlyMap<HTMLElement, T>): [HTMLElement, T][] {
    const initial: [HTMLElement, T][] = [];
    const observed: [HTMLElement, T][] = [];
    for (const entry of entries) (this.order.has(entry[0]) ? observed : initial).push(entry);
    observed.sort(([a], [b]) => (this.order.get(a) ?? 0) - (this.order.get(b) ?? 0));
    return [...initialOrder(initial), ...observed];
  }

  restack(): void {
    if (!this.orderChanged) return;
    this.orderChanged = false;
    if (this.framed) {
      if (this.native.size === 0) return;
      const ordered = this.ordered(this.native);
      const start = ordered.findIndex(([source], i) => this.stacking.at(i) !== source);
      if (start < 0) return;
      for (const [, target] of ordered.slice(start)) hideNative(target);
      for (const [source, target] of ordered.slice(start)) showNative(source, target);
      this.stacking = ordered.map(([source]) => source);
      return;
    }
    const layer = this.layer;
    if (!layer || this.lifted.size < 2) return;
    for (const [i, [, { entry }]] of this.ordered(this.lifted).entries()) {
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

  private detachLayer(): void {
    for (const { target, value, priority } of this.isolation)
      target.style.setProperty('isolation', value, priority);
    this.isolation = [];
    this.layer?.remove();
  }

  clear(): void {
    this.detachLayer();
    for (const target of this.native.values()) hideNative(target);
    this.native.clear();
    this.stacking = [];
    this.orderChanged = true;
    this.layer = null;
    this.container = null;
    this.root = null;
    this.lifted.clear();
  }
}
