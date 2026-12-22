import { clientScaleOf, layoutBoxOf } from '@weasel-js/core';
import { LENS_COPY_ATTR, probeUnderLens } from '../regions/probeUnderLens';
import type { LensSource, LensSourceHandle, LensSourceRequest } from '../sources/lensSource';
import { copyFrameDocument, type FramedRoot, framedRootAt, stillLoads } from './frameCopy';
import type { LoupePoint } from './lensTypes';
import type { Remeasurable } from './useLensRemeasure';

/** Options for {@link createCloneSource}. */
export interface CloneSourceOptions {
  /** Runs a function on the next visible frame, once however many arrive before then: `useFrameSchedule`'s. */
  onFrame: (run: () => void) => void;
  /** What a lens copies: the nearest ancestor of the point under its reticle matching this. Default a trial's body. */
  root?: string;
}

/** A Live source that copies the DOM under each reticle into the lens, and can be told to look again. */
export interface CloneSource<C> extends Extract<LensSource<C>, { produces: 'dom' }>, Remeasurable {}

/** What a lens copies: a root, and the frame it lies in when the reticle reaches into one. */
interface Placement {
  root: HTMLElement;
  framed: FramedRoot | null;
  selected?: HTMLElement;
}

/** The root under `client`, skipping every lens's copy and any root holding the lens itself, which would copy its own
 *  copy on every frame; found with the lens layer stood down. A frame on top hands over its whole document. */
function rootAt(
  slot: HTMLElement,
  client: LoupePoint,
  selector: string | undefined,
): Placement | null {
  const stack = probeUnderLens(
    slot,
    'beneath',
    () => slot.ownerDocument.elementsFromPoint?.(client.x, client.y) ?? [],
  );
  for (const el of stack) {
    if (el.closest(`[${LENS_COPY_ATTR}]`)) continue;
    const framed = framedRootAt(el, client);
    if (framed) {
      if (selector === undefined) return { root: framed.root, framed };
      const selected = framed.hit.closest<HTMLElement>(selector);
      if (selected) return { root: framed.root, framed, selected };
    }
    const root = el.closest<HTMLElement>(selector ?? '.lk-trial__body');
    if (root && !root.contains(slot)) return { root, framed: null };
  }
  return null;
}

function matching<K extends keyof HTMLElementTagNameMap>(
  root: Element,
  selector: K,
): HTMLElementTagNameMap[K][];
function matching(root: Element, selector: string): Element[];
function matching(root: Element, selector: string): Element[] {
  return [...(root.matches(selector) ? [root] : []), ...root.querySelectorAll(selector)];
}

/** Paints each canvas in `copy` with what the canvas at the same place in `root` shows now. */
function copyCanvases(root: HTMLElement, copy: Element): void {
  const from = matching(root, 'canvas');
  const to = matching(copy, 'canvas');
  from.forEach((source, i) => {
    const target = to[i];
    if (!target || source.width === 0 || source.height === 0) return;
    if (target.width !== source.width) target.width = source.width;
    if (target.height !== source.height) target.height = source.height;
    const ctx = target.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, target.width, target.height);
    ctx.drawImage(source, 0, 0);
  });
}

/** Marks a copy of a showing popover, which the stylesheet shows: the copy itself is never showing. */
const POPOVER_OPEN_ATTR = 'data-lk-popover-open';

function popoverOpen(el: Element): boolean {
  try {
    return el.matches(':popover-open');
  } catch {
    return false;
  }
}

const isInput = (el: Element): el is HTMLInputElement => el.localName === 'input';
const isTextArea = (el: Element): el is HTMLTextAreaElement => el.localName === 'textarea';
const isOption = (el: Element): el is HTMLOptionElement => el.localName === 'option';

/** Gives each element in `copy` the scroll offsets, control state and popover state of the element at the same place
 *  in `root`: none of these is in the markup a clone copies, and none of them changes it. */
function mirrorState(root: Element, copy: Element): void {
  const from = matching(root, '*');
  const to = matching(copy, '*');
  from.forEach((source, i) => {
    const target = to[i];
    if (!target) return;
    if (target.scrollTop !== source.scrollTop) target.scrollTop = source.scrollTop;
    if (target.scrollLeft !== source.scrollLeft) target.scrollLeft = source.scrollLeft;
    const popover = source.getAttribute('popover');
    const showing = popover !== null && popoverOpen(source);
    target.toggleAttribute(POPOVER_OPEN_ATTR, showing);
    if (showing) target.removeAttribute('popover');
    else if (popover !== null && target.getAttribute('popover') !== popover)
      target.setAttribute('popover', popover);
  });
}

const CONTROLS = 'input, textarea, option';

function controlMirror(root: Element, copy: Element): (() => void) | null {
  const sources = matching(root, CONTROLS);
  if (!sources.length) return null;
  const targets = matching(copy, CONTROLS);
  return () =>
    sources.forEach((source, i) => {
      const target = targets[i];
      if (!target) return;
      if (isInput(source) && isInput(target)) {
        if (source.type.toLowerCase() !== 'file' && target.value !== source.value)
          target.value = source.value;
        if (target.checked !== source.checked) target.checked = source.checked;
        if (target.indeterminate !== source.indeterminate)
          target.indeterminate = source.indeterminate;
      } else if (isTextArea(source) && isTextArea(target)) {
        if (target.value !== source.value) target.value = source.value;
      } else if (isOption(source) && isOption(target)) {
        if (target.selected !== source.selected) target.selected = source.selected;
      }
    });
}

/** Events after which a root's scroll offsets, control state or popover state may differ from its copy's. */
const STATE_EVENTS = ['scroll', 'input', 'change', 'toggle'] as const;

/**
 * Takes the live behavior out of a copy before it is connected: a name would answer the trial's `getElementsByName`
 * and `document[name]` lookups, put a radio in the trial's radio group (unchecking its checked one) and a `<details>`
 * in its accordion, a control naming a form by `form` would be submitted with the trial's, an id would answer the
 * trial's own `getElementById`, `for` and `url(#…)` lookups, and what {@link stillLoads} takes out would load or play
 * a second time.
 */
function stillCopy(copy: Element): void {
  for (const el of matching(copy, '[id]')) el.removeAttribute('id');
  for (const el of matching(copy, '[name]'))
    if (el.localName !== 'slot') el.removeAttribute('name');
  for (const control of matching(copy, '[form]')) control.removeAttribute('form');
  stillLoads(copy);
}

/** How a copy lies under the reticle: the reticle in the copy's own px, how much the page scales those, and the size of
 *  the copy's box. */
interface CopyView {
  local: LoupePoint;
  scale: { x: number; y: number };
  width: number;
  height: number;
}

/** A root's copy: its layout box, which a zoomed pane draws scaled. */
function rootView(root: HTMLElement, reticle: LoupePoint): CopyView {
  const { left, top, scale } = layoutBoxOf(root);
  const local = { x: (reticle.x - left) / scale.x, y: (reticle.y - top) / scale.y };
  return { local, scale, width: root.offsetWidth, height: root.offsetHeight };
}

/** A frame's document's copy: the frame's viewport. */
function framedView({ frame, at, scale }: FramedRoot): CopyView {
  return { local: at, scale, width: frame.clientWidth, height: frame.clientHeight };
}

/** One lens cell's copy: which root it copies, the copy itself, and what keeps it current. */
class CloneCell {
  readonly box: HTMLDivElement;
  private root: HTMLElement | null = null;
  /** Where the root lies when it is a frame's document. */
  private framed: FramedRoot | null = null;
  private selected: HTMLElement | undefined;
  private copy: Element | null = null;
  private controls: (() => void) | null = null;
  private readonly watch =
    typeof MutationObserver === 'undefined' ? null : new MutationObserver(() => this.schedule());
  private readonly sizes =
    typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => this.position());
  private stale = false;
  /** Scroll offsets or control state have changed since the copy last mirrored them. */
  private drifted = false;
  private readonly onState = () => {
    this.drifted = true;
    this.want();
  };

  constructor(
    private readonly slot: HTMLElement,
    private request: LensSourceRequest<unknown>,
    private readonly selector: string | undefined,
    /** Asks the source for a frame, on which it calls {@link frame}. */
    private readonly want: () => void,
  ) {
    this.box = slot.ownerDocument.createElement('div');
    this.box.className = 'lk-lens-copy';
    this.box.setAttribute(LENS_COPY_ATTR, '');
    this.box.inert = true;
    slot.append(this.box);
    this.place();
  }

  update(request: LensSourceRequest<unknown>): void {
    this.request = request;
    this.place();
  }

  /** Finds the root under the reticle again, copying it afresh when it is a different one, and centers the copy. */
  place(): void {
    const found = rootAt(this.slot, this.request.reticle, this.selector);
    const root = found?.root ?? null;
    const selected = found?.selected;
    if (root === this.root && selected !== this.selected) {
      if (this.selected && this.selected !== root) this.sizes?.unobserve(this.selected);
      if (selected && selected !== root) this.sizes?.observe(selected);
    }
    this.selected = selected;
    if (root !== this.root) {
      this.unwatch();
      this.root = root;
      this.framed = found?.framed ?? null;
      if (root) {
        this.watch?.observe(root, {
          subtree: true,
          childList: true,
          attributes: true,
          characterData: true,
        });
        this.sizes?.observe(root);
        if (selected && selected !== root) this.sizes?.observe(selected);
        if (this.framed) this.sizes?.observe(this.framed.frame);
        for (const type of STATE_EVENTS)
          this.stateTarget()?.addEventListener(type, this.onState, true);
      }
      this.recopy();
    }
    this.framed = found?.framed ?? null;
    this.position();
  }

  detach(): void {
    this.unwatch();
    this.root = null;
    this.copy = null;
    this.controls = null;
    this.box.remove();
  }

  private unwatch(): void {
    this.watch?.disconnect();
    this.sizes?.disconnect();
    for (const type of STATE_EVENTS)
      this.stateTarget()?.removeEventListener(type, this.onState, true);
  }

  /** Where the root's state events reach: a frame's document scrolls its viewport on the document, not its root. */
  private stateTarget(): EventTarget | null {
    return this.framed ? (this.root?.ownerDocument ?? null) : this.root;
  }

  private position(): void {
    const root = this.root;
    if (!root) return;
    const selected = this.selected?.getBoundingClientRect();
    const { local, scale, width, height } = this.framed
      ? framedView(this.framed)
      : rootView(root, this.request.reticle);
    // A scale the slot shares with the root, from an ancestor of both, it already has.
    const within = clientScaleOf(this.slot);
    const { factor, size } = this.request;
    const kx = (factor * scale.x) / within.x;
    const ky = (factor * scale.y) / within.y;
    const set = (name: string, px: number) => this.box.style.setProperty(name, `${px}px`);
    set('--lk-copy-w', width);
    set('--lk-copy-h', height);
    set('--lk-copy-x', size.width / 2 - local.x * kx);
    set('--lk-copy-y', size.height / 2 - local.y * ky);
    this.box.style.setProperty('--lk-copy-kx', String(kx));
    this.box.style.setProperty('--lk-copy-ky', String(ky));
    const clip = selected
      ? `inset(${selected.top}px ${width - selected.right}px ${height - selected.bottom}px ${selected.left}px)`
      : '';
    this.box.style.clipPath = clip;
  }

  private recopy(): void {
    this.stale = false;
    const root = this.root;
    if (root && this.framed) this.copy = copyFrameDocument(this.box, root);
    else {
      this.copy = root ? (root.cloneNode(true) as Element) : null;
      if (this.copy) stillCopy(this.copy);
      this.box.replaceChildren(...(this.copy ? [this.copy] : []));
    }
    this.controls = root && this.copy ? controlMirror(root, this.copy) : null;
    this.drifted = false;
    // Sized first: a scroll offset clamps to the copy's size when it is set.
    this.position();
    if (root && this.copy) {
      copyCanvases(root, this.copy);
      mirrorState(root, this.copy);
      this.controls?.();
    }
    this.want();
  }

  /** A change under the root recopies it on the next frame, once however many arrive before then. */
  private schedule(): void {
    this.stale = true;
    this.want();
  }

  /** Whether the next frame has work: a stale copy, or canvases, which repaint without any DOM change. */
  wants(): boolean {
    return (
      this.copy !== null &&
      (this.stale ||
        this.drifted ||
        this.controls !== null ||
        matching(this.copy, 'canvas').length > 0)
    );
  }

  frame(): void {
    if (this.stale) this.recopy();
    else if (this.root && this.copy) {
      copyCanvases(this.root, this.copy);
      this.controls?.();
      if (this.drifted) {
        this.drifted = false;
        if (this.selected) this.position();
        mirrorState(this.root, this.copy);
      }
    }
  }
}

/**
 * The Live source a lab offers when its host offers none: each lens shows a copy of the DOM under its reticle, scaled
 * by the lens's factor. SVG and text stay sharp at any factor; a canvas is copied pixel for pixel, so it magnifies
 * blocky, and a WebGL canvas that does not preserve its drawing buffer copies blank.
 */
export function createCloneSource<C>(options: CloneSourceOptions): CloneSource<C> {
  const selector = options.root;
  const cells = new Set<CloneCell>();
  const flush = () => {
    for (const cell of cells) if (cell.wants()) cell.frame();
    if ([...cells].some((cell) => cell.wants())) options.onFrame(flush);
  };
  const want = () => options.onFrame(flush);
  return {
    kind: 'live',
    produces: 'dom',
    label: () => 'Live',
    status: () => true,
    subscribe: () => () => {},
    attach(slot, request): LensSourceHandle<C> {
      const cell = new CloneCell(slot, request as LensSourceRequest<unknown>, selector, want);
      cells.add(cell);
      return {
        update: (next) => cell.update(next as LensSourceRequest<unknown>),
        detach: () => {
          cells.delete(cell);
          cell.detach();
        },
      };
    },
    remeasure() {
      for (const cell of cells) cell.place();
    },
  };
}
