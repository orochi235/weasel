import { clientScaleOf, layoutBoxOf } from '@weasel-js/routing';
import { frameViewAt } from '../frameView';
import type { Affine } from '../placement';
import { elementsBeneath, LENS_COPY_ATTR } from '../regions/probeUnderLens';
import type { LensSource, LensSourceHandle, LensSourceRequest } from '../sources/lensSource';
import { canvasMirror, controlMirror, mirrorState, STATE_EVENTS, stillCopy } from './copyState';
import { copyPairs, type ElementPair } from './copyTree';
import { copyFrameDocument, type FramedRoot, framedRootAt } from './frameCopy';
import { framesTo } from './intoFrames';
import type { LoupePoint } from './lensTypes';
import { TopLayerCopies } from './topLayerCopy';
import type { Remeasurable } from './useLensRemeasure';

/** Options for {@link createCloneSource}. */
export interface CloneSourceOptions {
  /** Runs a function on the next visible frame, once however many arrive before then: `useFrameSchedule`'s. */
  onFrame: (run: () => void) => void;
  /** What a lens copies: the nearest ancestor of the point under its reticle matching this, or the whole of an inline
   *  SVG it matches inside. Default a trial's body. */
  root?: string;
}

/** A Live source that copies the DOM under each reticle into the lens, and can be told to look again. */
export interface CloneSource<C> extends Extract<LensSource<C>, { produces: 'dom' }>, Remeasurable {}

/** What a lens copies: a root, and the frame it lies in when the reticle reaches into one. */
interface Placement {
  root: Element;
  framed: FramedRoot | null;
  selected?: Element;
}

/** The nearest ancestor of `el` matching `selector`, or, for one inside an inline SVG, that whole SVG: a shape copied
 *  out of its SVG draws nothing. */
function matchOver(el: Element, selector: string): Element | null {
  let found = el.closest(selector);
  while (found && 'ownerSVGElement' in found && found.ownerSVGElement)
    found = found.ownerSVGElement as Element;
  return found;
}

/** The root under `client`, skipping every lens's copy and any root holding the lens itself, which would copy its own
 *  copy on every frame; found beneath every lens layer. A frame on top hands over its whole document. */
function rootAt(
  slot: HTMLElement,
  client: LoupePoint,
  selector: string | undefined,
): Placement | null {
  for (const el of elementsBeneath(slot.ownerDocument, client)) {
    const framed = framedRootAt(el, client);
    if (framed) {
      if (selector === undefined) return { root: framed.root, framed };
      const selected = matchOver(framed.hit, selector);
      if (selected) return { root: framed.root, framed, selected };
    }
    const root = matchOver(el, selector ?? '.lk-trial__body');
    if (root && !root.contains(slot)) return { root, framed: null };
  }
  return null;
}

/** How a copy lies under the reticle: the reticle in the copy's own px, how much the page scales those, and the size of
 *  the copy's box. */
interface CopyView {
  local: LoupePoint;
  map: Pick<Affine, 'a' | 'b' | 'c' | 'd'>;
  width: number;
  height: number;
}

/** A root's copy: its layout box, which a zoomed pane draws scaled. */
function rootView(root: Element, reticle: LoupePoint): CopyView {
  const { left, top, width, height, scale } = layoutBoxOf(root);
  const local = { x: (reticle.x - left) / scale.x, y: (reticle.y - top) / scale.y };
  return { local, map: { a: scale.x, b: 0, c: 0, d: scale.y }, width, height };
}

/** One lens cell's copy: which root it copies, the copy itself, and what keeps it current. */
class CloneCell {
  readonly box: HTMLDivElement;
  private root: Element | null = null;
  /** Where the root lies when it is a frame's document. */
  private framed: FramedRoot | null = null;
  private selected: Element | undefined;
  private copy: Element | null = null;
  private pairs: readonly ElementPair[] = [];
  private canvases: (() => void) | null = null;
  private shadowTargets: EventTarget[] = [];
  private controls: (() => void) | null = null;
  private readonly watch =
    typeof MutationObserver === 'undefined' ? null : new MutationObserver(() => this.schedule());
  private readonly sizes =
    typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => this.resized());
  private readonly topLayer = new TopLayerCopies();
  private stale = false;
  /** Scroll offsets, control state or the top layer have changed since the copy last mirrored them. */
  private drifted = false;
  private readonly onState = (event: Event) => {
    if (event.type === 'beforetoggle' && (event.target as Node | null)?.nodeType === 1)
      this.topLayer.noteToggle(event.target as Element, (event as ToggleEvent).newState === 'open');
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
        this.sizes?.observe(root);
        if (selected && selected !== root) this.sizes?.observe(selected);
        if (this.framed)
          for (const frame of framesTo(this.framed.frame, this.slot.ownerDocument))
            this.sizes?.observe(frame);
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
    this.canvases = null;
    this.pairs = [];
    this.topLayer.clear();
    this.box.remove();
  }

  private unwatch(): void {
    this.unwatchMutations();
    this.sizes?.disconnect();
    for (const type of STATE_EVENTS)
      this.stateTarget()?.removeEventListener(type, this.onState, true);
  }

  private unwatchMutations(): void {
    this.watch?.disconnect();
    for (const shadow of this.shadowTargets)
      for (const type of STATE_EVENTS) shadow.removeEventListener(type, this.onState, true);
    this.shadowTargets = [];
  }

  private watchMutations(root: Element): void {
    this.unwatchMutations();
    const options = { subtree: true, childList: true, attributes: true, characterData: true };
    this.watch?.observe(root, options);
    if (!this.framed) return;
    for (const [source] of this.pairs) {
      const shadow = source.shadowRoot;
      if (!shadow) continue;
      this.watch?.observe(shadow, options);
      this.shadowTargets.push(shadow);
      for (const type of STATE_EVENTS) shadow.addEventListener(type, this.onState, true);
    }
  }

  /** Where the root's state events reach: a frame's document scrolls its viewport on the document, not its root. */
  private stateTarget(): EventTarget | null {
    return this.framed ? (this.root?.ownerDocument ?? null) : this.root;
  }

  /** How the copy lies under the reticle now, or null where nothing under it is copied. */
  private view(): CopyView | null {
    const { reticle } = this.request;
    if (!this.framed) return this.root && rootView(this.root, reticle);
    const view = frameViewAt(this.framed.frame, reticle, this.slot.ownerDocument);
    return view && { ...view, local: view.at };
  }

  /** A frame that resizes can move as it does: one no longer under the reticle hands over to whatever is. */
  private resized(): void {
    const view = this.framed && this.view();
    const inside =
      view &&
      view.local.x >= 0 &&
      view.local.y >= 0 &&
      view.local.x <= view.width &&
      view.local.y <= view.height;
    if (this.framed && !inside) this.place();
    else this.position();
  }

  private position(): void {
    const view = this.view();
    if (!view) return;
    const selected = this.selected?.getBoundingClientRect();
    const { local, map, width, height } = view;
    // A scale the slot shares with the root, from an ancestor of both, it already has.
    const within = clientScaleOf(this.slot);
    const { factor, size } = this.request;
    const a = (factor * map.a) / within.x;
    const b = (factor * map.b) / within.y;
    const c = (factor * map.c) / within.x;
    const d = (factor * map.d) / within.y;
    const set = (name: string, px: number) => this.box.style.setProperty(name, `${px}px`);
    set('--lk-copy-w', width);
    set('--lk-copy-h', height);
    set('--lk-copy-x', size.width / 2 - (local.x * a + local.y * c));
    set('--lk-copy-y', size.height / 2 - (local.x * b + local.y * d));
    this.box.style.setProperty('--lk-copy-kx', String(a));
    this.box.style.setProperty('--lk-copy-b', String(b));
    this.box.style.setProperty('--lk-copy-c', String(c));
    this.box.style.setProperty('--lk-copy-ky', String(d));
    const clip = selected
      ? `inset(${selected.top}px ${width - selected.right}px ${height - selected.bottom}px ${selected.left}px)`
      : '';
    this.box.style.clipPath = clip;
    this.positionTopLayer();
  }

  /** What a root shows in the top layer stays put as the root moves or scrolls beneath it. */
  private positionTopLayer(): void {
    if (!this.root) return;
    if (this.framed) this.topLayer.position({ x: 0, y: 0 }, { x: 1, y: 1 });
    else {
      const { left, top, scale } = layoutBoxOf(this.root);
      this.topLayer.position({ x: left, y: top }, scale);
    }
  }

  private recopy(): void {
    this.stale = false;
    this.topLayer.clear();
    const root = this.root;
    if (this.framed) this.copy = copyFrameDocument(this.box, this.framed.root);
    else {
      this.copy = root ? (root.cloneNode(true) as Element) : null;
      if (this.copy) stillCopy(this.copy);
      this.box.replaceChildren(...(this.copy ? [this.copy] : []));
    }
    this.pairs = root && this.copy ? [...copyPairs([root, this.copy])] : [];
    if (root && this.copy)
      this.topLayer.setContainer(root, this.framed ? this.copy : this.box, !!this.framed);
    this.controls = controlMirror(this.pairs);
    this.canvases = canvasMirror(this.pairs);
    if (root) this.watchMutations(root);
    this.drifted = false;
    // Sized first: a scroll offset clamps to the copy's size when it is set.
    this.position();
    if (root && this.copy) {
      this.canvases?.();
      mirrorState(this.pairs, this.topLayer);
      this.positionTopLayer();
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
      (this.stale || this.drifted || this.controls !== null || this.canvases !== null)
    );
  }

  frame(): void {
    if (this.stale) this.recopy();
    else if (this.root && this.copy) {
      this.canvases?.();
      this.controls?.();
      if (this.drifted) {
        this.drifted = false;
        mirrorState(this.pairs, this.topLayer);
        this.position();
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
