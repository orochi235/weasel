import { createPart } from '@weasel-js/registry';
import { drawnParentOf } from '../drawnParentOf';
import { isHtmlElement } from '../isHtmlElement';
import { blockFrame, clientToBlock, containingBlock, holdsPositioned, isScaled, realRect, zoomOf, type BlockFrame } from './blockFrame';
import s from './overlayFrame.module.css';

/*
 * An overlay frame: a box laid over the viewport inside a portal container, which React Aria places an overlay in
 * and against. Placing against the body from inside a positioned container, React Aria shifts an overlay sideways
 * as though the viewport's corner sat at the container's (react-aria 3.52.1); inside a scaled box it also reads the
 * viewport, and the container height a top placement's `bottom` counts from, in client px. As the overlay's
 * containing block, and through a boundary element kept inside it, the frame answers all of them in its own px: each
 * one's `getBoundingClientRect` reports the frame's size, at the corner React Aria's page-offset arithmetic takes
 * for the viewport's. The boundary is a separate, absolute element because React Aria reads a fixed boundary's raw
 * rect as its offset from the container, which that corner would put off by the page's scroll.
 *
 * In an unscaled container the frame is fixed; in a scaled one it is absolute, since a scale written as `zoom`
 * resizes a fixed descendant without containing it. Either way it is cut to the part of the viewport that no
 * ancestor clipping it hides, which keeps it inside every scrollport above it: a fixed frame acts as an absolute one
 * under a `transform`, `filter` or `contain` ancestor, and a viewport-sized one there would add to the scroll range.
 */
const FRAMES = createPart((container: Element) => createFrame(container.ownerDocument));
const SIZES = new WeakMap<HTMLElement, { width: number; height: number }>();
const BOUNDARIES = new WeakMap<HTMLElement, HTMLElement>();

const isFrame = (el: Element): el is HTMLElement => isHtmlElement(el) && SIZES.has(el);

/** The containing block an absolutely positioned child of `el` would have. */
function blockForChildOf(el: Element): Element {
  const root = el.ownerDocument.documentElement;
  for (let at: Element | null = el; at && at !== root; at = drawnParentOf(at)) {
    if (getComputedStyle(at).position !== 'static' || holdsPositioned(at)) return at;
  }
  return root;
}

interface Region {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * The client rect a box positioned in `block` can be seen in: the viewport, cut to the padding box of each element
 * that clips it — `block` and every ancestor up its chain of containing blocks with overflow other than visible on
 * an axis, or paint containment (`contain` or `content-visibility`). A frame cut to this lies inside every scrollport above it, so it adds nothing to
 * their scroll range, and an overlay placed against it stays where it can be seen.
 */
function visibleRegion(block: Element): Region {
  const doc = block.ownerDocument;
  const root = doc.documentElement;
  const seen: Region = { left: 0, top: 0, right: root.clientWidth, bottom: root.clientHeight };
  for (let at: Element | null = block; at && at !== root && at !== doc.body; ) {
    const style = getComputedStyle(at);
    const visibility = style.getPropertyValue('content-visibility');
    const paint = /paint|strict|content/.test(style.contain ?? '') || (visibility !== '' && visibility !== 'visible');
    const clipX = paint || style.overflowX !== 'visible';
    const clipY = paint || style.overflowY !== 'visible';
    if ((clipX || clipY) && isHtmlElement(at) && at.offsetWidth > 0 && at.offsetHeight > 0) {
      const rect = realRect(at);
      const sx = rect.width / at.offsetWidth;
      const sy = rect.height / at.offsetHeight;
      if (clipX) {
        const left = rect.left + at.clientLeft * sx;
        seen.left = Math.max(seen.left, left);
        seen.right = Math.min(seen.right, left + at.clientWidth * sx);
      }
      if (clipY) {
        const top = rect.top + at.clientTop * sy;
        seen.top = Math.max(seen.top, top);
        seen.bottom = Math.min(seen.bottom, top + at.clientHeight * sy);
      }
    }
    const parent = drawnParentOf(at);
    if (style.position === 'fixed') at = parent && fixedBlockFrom(parent);
    else if (style.position === 'absolute') at = parent && blockForChildOf(parent);
    else at = parent;
  }
  return seen;
}

/** The nearest element from `el` up that is the containing block for fixed descendants, or null for the viewport. */
function fixedBlockFrom(el: Element): Element | null {
  const root = el.ownerDocument.documentElement;
  for (let at: Element | null = el; at && at !== root; at = drawnParentOf(at)) {
    if (holdsPositioned(at)) return at;
  }
  return null;
}

/** Make `el` report `frame`'s size at the viewport corner React Aria's page offsets read as 0. */
function measureAsFrame(el: HTMLElement, frame: HTMLElement): void {
  Object.defineProperty(el, 'getBoundingClientRect', {
    configurable: true,
    value: () => {
      const { width, height } = SIZES.get(frame)!;
      const root = frame.ownerDocument.documentElement;
      return new DOMRect(root.clientLeft - root.scrollLeft, root.clientTop - root.scrollTop, width, height);
    },
  });
}

function createFrame(doc: Document): HTMLElement {
  const frame = doc.createElement('div');
  frame.className = s.frame;
  frame.dataset.weaselOverlayFrame = '';
  SIZES.set(frame, { width: 0, height: 0 });
  measureAsFrame(frame, frame);
  const boundary = doc.createElement('div');
  boundary.className = s.boundary;
  boundary.setAttribute('aria-hidden', 'true');
  measureAsFrame(boundary, frame);
  frame.appendChild(boundary);
  BOUNDARIES.set(frame, boundary);
  return frame;
}

/** The element to hand React Aria as the `boundaryElement` of an overlay placed in `frame`: the frame's own area. */
export function frameBoundary(frame: HTMLElement): HTMLElement {
  return BOUNDARIES.get(frame)!;
}

/**
 * The frame an overlay portaled into `container` should be placed in, or null when the overlay's containing block
 * would be the viewport and React Aria's own measurement is right. Made on first use and the same after; it is in
 * the DOM only while {@link holdOverlayFrame} holds it.
 */
export function overlayFrameFor(container: Element | null | undefined): HTMLElement | null {
  if (!container || typeof document === 'undefined') return null;
  if (isFrame(container)) return container;
  // A positioned body is a containing block like any other, whose offset React Aria reads as the viewport's; and a
  // zoom above an overlay laid out against the viewport still zooms its offsets.
  if (blockForChildOf(container) === container.ownerDocument.documentElement && zoomOf(container) === 1) return null;
  return FRAMES(container);
}

const HOLDS = new WeakMap<HTMLElement, number>();

/**
 * Puts `frame`, from {@link overlayFrameFor} of `container`, in `container` for an overlay shown in it, and returns
 * the release. The last release takes the frame out, so no frame outlives the overlays placed in it.
 */
export function holdOverlayFrame(container: Element, frame: HTMLElement): () => void {
  if (frame === container) return () => {};
  HOLDS.set(frame, (HOLDS.get(frame) ?? 0) + 1);
  if (frame.parentElement !== container) container.appendChild(frame);
  let held = true;
  return () => {
    if (!held) return;
    held = false;
    const left = HOLDS.get(frame)! - 1;
    HOLDS.set(frame, left);
    if (left === 0) frame.remove();
  };
}

/**
 * Lays `frame` over the viewport and returns a trigger's client rect in the frame's px, written as React Aria's
 * placement reads a target: it adds the page's scroll to a target that is not fixed, and not to one that is.
 * Called as React Aria's `getTargetRect`, which it reads just before every placement, so the frame is laid out
 * from the geometry that placement sees.
 */
export function targetInFrame(rect: DOMRectReadOnly, target: Element, frame: HTMLElement): DOMRect {
  const container = frame.parentElement;
  frame.classList.toggle(s.fixed, !container || !isScaled(blockFrame(blockForChildOf(container))));
  const blockEl = containingBlock(frame);
  const block = blockFrame(blockEl, frame);
  const seen = visibleRegion(blockEl);
  // React Aria floors a placement in the frame's px; on a whole px of the block, that lands on the block's own grid.
  const exact = clientToBlock({ x: seen.left, y: seen.top }, block);
  const corner = { x: Math.floor(exact.x), y: Math.floor(exact.y) };
  const size = {
    width: Math.max(0, seen.right - seen.left) / block.scaleX + exact.x - corner.x,
    height: Math.max(0, seen.bottom - seen.top) / block.scaleY + exact.y - corner.y,
  };
  frame.style.left = `${corner.x}px`;
  frame.style.top = `${corner.y}px`;
  frame.style.width = `${size.width}px`;
  frame.style.height = `${size.height}px`;
  SIZES.set(frame, size);
  return rectInFrame(rect, target, frame, block);
}

/** `el`'s client `rect` in `frame`'s px, as React Aria's placement reads a rect: the page's scroll added to one that
 *  is not fixed. */
function rectInFrame(rect: DOMRectReadOnly, el: Element, frame: HTMLElement, block: BlockFrame): DOMRect {
  const root = frame.ownerDocument.documentElement;
  const at = realRect(frame);
  const fixed = getComputedStyle(el).position === 'fixed';
  const shiftX = fixed ? 0 : root.clientLeft - root.scrollLeft;
  const shiftY = fixed ? 0 : root.clientTop - root.scrollTop;
  return new DOMRect(
    (rect.left - at.left) / block.scaleX + shiftX,
    (rect.top - at.top) / block.scaleY + shiftY,
    rect.width / block.scaleX,
    rect.height / block.scaleY,
  );
}

/** A stand-in in `frame` for `boundary`, which {@link boundaryInFrame} describes. */
function createStandIn(boundary: Element, frame: HTMLElement): HTMLElement {
  const standIn = frame.ownerDocument.createElement('div');
  standIn.className = s.boundary;
  standIn.setAttribute('aria-hidden', 'true');
  Object.defineProperties(standIn, {
    getBoundingClientRect: {
      configurable: true,
      value: () => rectInFrame(boundary.getBoundingClientRect(), boundary, frame, blockFrame(containingBlock(frame), frame)),
    },
    scrollTop: { configurable: true, get: () => boundary.scrollTop },
    scrollLeft: { configurable: true, get: () => boundary.scrollLeft },
  });
  frame.appendChild(standIn);
  return standIn;
}

const STAND_INS = createPart((frame: HTMLElement) => createPart((boundary: Element) => createStandIn(boundary, frame)));

/**
 * The element to hand React Aria as the `boundaryElement` of an overlay placed in `frame` against a caller's
 * `boundary`: one in the frame that reports `boundary`'s client rect in the frame's px, mapped as
 * {@link targetInFrame} maps a trigger, so flipping and clipping compare a trigger and a boundary in one space.
 * Made on first use for each pair and the same after.
 */
export function boundaryInFrame(boundary: Element, frame: HTMLElement): HTMLElement {
  return STAND_INS(frame)(boundary);
}
