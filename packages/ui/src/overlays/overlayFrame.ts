import { isContainingBlock } from '@weasel-js/react';
import { createHolds, createPart } from '@weasel-js/registry';
import { drawnParentOf } from '../drawnParentOf';
import { isHtmlElement } from '../isHtmlElement';
import { blockForChildOf, blockFrame, containingBlock, estimatedBlockFrame, isScaled, pointInClientUnits, pointInLocalUnits, rectInClientUnits, rectInLocalUnits, zoomOf, type BlockFrame } from './blockFrame';
import { boundsOf, clipToQuad, inscribedBounds, rectCorners } from './clipPolygon';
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
 * If clipping makes a polygon in frame px, the frame takes its largest aligned rectangle containing the trigger
 * or the center of its visible part. The boundary is clipped further when only part of the viewport is visible.
 */
const FRAMES = createPart((container: Element) => createFrame(container.ownerDocument));

interface FrameState {
  readonly boundary: HTMLElement;
  size: { width: number; height: number };
  /** Where the last placement laid the frame, in the px of its containing block. */
  placement?: { block: BlockFrame; x: number; y: number };
  /** The part of the frame on screen under a pinch zoom, in frame px. */
  visibleBounds?: DOMRect;
}

const FRAME_STATES = new WeakMap<Element, FrameState>();

const isFrame = (el: Element): el is HTMLElement => FRAME_STATES.has(el);

function hasContainment(style: CSSStyleDeclaration): boolean {
  const visibility = style.getPropertyValue('content-visibility');
  return (style.contain !== '' && style.contain !== 'none') || (visibility !== '' && visibility !== 'visible');
}

function bodyOverflowPropagates(root: Element, body: CSSStyleDeclaration): boolean {
  const style = getComputedStyle(root);
  return style.overflowX === 'visible' && style.overflowY === 'visible'
    && !hasContainment(style) && !hasContainment(body);
}

/**
 * The client region a box positioned in `block` can be seen in: the viewport, cut to the padding box of each element
 * that clips it — `block` and every ancestor up its chain of containing blocks with overflow other than visible on
 * an axis, or paint containment (`contain` or `content-visibility`). A frame cut to this lies inside every scrollport above it, so it adds nothing to
 * their scroll range, and an overlay placed against it stays where it can be seen.
 */
function visibleRegion(block: Element, measured: BlockFrame): Region {
  const doc = block.ownerDocument;
  const root = doc.documentElement;
  let seen: Region = new DOMRect(0, 0, root.clientWidth, root.clientHeight);
  for (let at: Element | null = block; at && at !== root; ) {
    const style = getComputedStyle(at);
    if (at === doc.body && bodyOverflowPropagates(root, style)) break;
    const visibility = style.getPropertyValue('content-visibility');
    const paint = /paint|strict|content/.test(style.contain ?? '') || (visibility !== '' && visibility !== 'visible');
    const clipX = paint || style.overflowX !== 'visible';
    const clipY = paint || style.overflowY !== 'visible';
    if ((clipX || clipY) && (isHtmlElement(at) || at.localName === 'foreignObject')) {
      const box = isHtmlElement(at)
        ? new DOMRect(at.clientLeft, at.clientTop, at.clientWidth, at.clientHeight)
        : (at as SVGGraphicsElement).getBBox();
      const local = isHtmlElement(at) ? box : new DOMRect(0, 0, box.width, box.height);
      const map = at === block ? measured : blockFrame(at);
      const zoom = map.localScale ?? 1;
      const padding = zoom === 1 ? local : new DOMRect(local.x / zoom, local.y / zoom, local.width / zoom, local.height / zoom);
      seen = intersectRegion(seen, padding, map, clipX, clipY);
    }
    const parent = drawnParentOf(at);
    if (style.position === 'fixed') at = parent && fixedBlockFrom(parent);
    else if (style.position === 'absolute') at = parent && blockForChildOf(parent, parent.ownerDocument);
    else at = parent;
  }
  return seen;
}

/** The nearest element from `el` up that is the containing block for fixed descendants, or null for the viewport. */
function fixedBlockFrom(el: Element): Element | null {
  for (let at: Element | null = el; at; at = drawnParentOf(at)) {
    if (isContainingBlock(at, 'fixed')) return at;
  }
  return null;
}

/** Make `el` report `frame`'s size at the viewport corner React Aria's page offsets read as 0. */
function measureAsFrame(el: HTMLElement, frame: HTMLElement, state: FrameState): void {
  Object.defineProperty(el, 'getBoundingClientRect', {
    configurable: true,
    value: () => {
      const bounds = el === frame ? undefined : state.visibleBounds;
      const { width, height } = bounds ?? state.size;
      const root = frame.ownerDocument.documentElement;
      return new DOMRect(
        root.clientLeft - root.scrollLeft + (bounds?.x ?? 0),
        root.clientTop - root.scrollTop + (bounds?.y ?? 0),
        width,
        height,
      );
    },
  });
}

function createFrame(doc: Document): HTMLElement {
  const frame = doc.createElement('div');
  frame.className = s.frame;
  frame.dataset.weaselOverlayFrame = '';
  const boundary = doc.createElement('div');
  boundary.className = s.boundary;
  boundary.setAttribute('aria-hidden', 'true');
  const state: FrameState = { boundary, size: { width: 0, height: 0 } };
  FRAME_STATES.set(frame, state);
  measureAsFrame(frame, frame, state);
  measureAsFrame(boundary, frame, state);
  frame.appendChild(boundary);
  return frame;
}

/** The element to hand React Aria as the `boundaryElement` of an overlay placed in `frame`: the frame's own area. */
export function frameBoundary(frame: HTMLElement): HTMLElement {
  return FRAME_STATES.get(frame)!.boundary;
}

/**
 * The frame an overlay portaled into `container` should be placed in, or null when the overlay's containing block
 * would be the viewport and React Aria's own measurement is right. It is in the DOM while {@link holdOverlayFrame}
 * holds it. An independently positioned overlay needs its own frame when clipping depends on its trigger.
 */
export function overlayFrameFor(container: Element | null | undefined, independent = false): HTMLElement | null {
  if (!container || typeof document === 'undefined') return null;
  if (isFrame(container)) return container;
  // A positioned body is a containing block like any other, whose offset React Aria reads as the viewport's; and a
  // zoom above an overlay laid out against the viewport still zooms its offsets.
  const root = container.ownerDocument.documentElement;
  if (blockForChildOf(container, container.ownerDocument) === root && !isContainingBlock(root, 'absolute') && zoomOf(container) === 1) return null;
  return independent ? createFrame(container.ownerDocument) : FRAMES(container);
}

const HOLDS = createHolds<HTMLElement>((child) => () => child.remove());

/**
 * Puts `frame`, from {@link overlayFrameFor} of `container`, in `container` for an overlay shown in it, and returns
 * the release. The last release takes the frame out, so no frame outlives the overlays placed in it.
 */
export function holdOverlayFrame(container: Element, frame: HTMLElement, boundary?: Element): () => void {
  const releaseFrame = frame === container ? undefined : holdChild(container, frame);
  const releaseBoundary = boundary ? holdChild(frame, boundaryInFrame(boundary, frame)) : undefined;
  return () => {
    releaseBoundary?.();
    releaseFrame?.();
  };
}

function holdChild(parent: Element, child: HTMLElement): () => void {
  if (child.parentElement !== parent) parent.appendChild(child);
  return HOLDS.hold(child);
}

/**
 * Lays `frame` over the viewport and returns a trigger's client rect in the frame's px, written as React Aria's
 * placement reads a target: it adds the page's scroll to a target that is not fixed, and not to one that is.
 * Called as React Aria's `getTargetRect`, which it reads just before every placement, so the frame is laid out
 * from the geometry that placement sees.
 */
export function targetInFrame(rect: DOMRectReadOnly, target: Element, frame: HTMLElement, own = true): DOMRect {
  const container = frame.parentElement;
  frame.classList.toggle(s.fixed, !container || !isScaled(estimatedBlockFrame(blockForChildOf(container, container.ownerDocument))));
  const blockEl = containingBlock(frame);
  const block = blockFrame(blockEl, frame);
  const seen = visibleRegion(blockEl, block);
  const localTarget = targetBounds(rect, target, block, own);
  const local = localBounds(seen, block, localTarget);
  frame.style.left = `${local.x - block.insetLeft}px`;
  frame.style.top = `${local.y - block.insetTop}px`;
  frame.style.width = `${local.width}px`;
  frame.style.height = `${local.height}px`;
  const state = FRAME_STATES.get(frame)!;
  state.size = local;
  state.placement = { block, x: local.x, y: local.y };
  state.visibleBounds = visibleBoundsIn(frame, seen, block, local, localTarget);
  return encodeRect(localTarget, getComputedStyle(target).position === 'fixed', frame, local.x, local.y);
}

type Point = { x: number; y: number };
type Region = DOMRect | readonly Point[];

function upright(map: BlockFrame): boolean {
  return !map.skewX && !map.skewY && !map.projectX && !map.projectY;
}

function isRect(region: Region): region is DOMRect {
  return 'width' in region;
}

function intersectRect(rect: DOMRectReadOnly, clip: DOMRectReadOnly, clipX = true, clipY = true): DOMRect {
  const left = clipX ? Math.max(rect.left, clip.left) : rect.left;
  const right = clipX ? Math.min(rect.right, clip.right) : rect.right;
  const top = clipY ? Math.max(rect.top, clip.top) : rect.top;
  const bottom = clipY ? Math.min(rect.bottom, clip.bottom) : rect.bottom;
  return new DOMRect(left, top, Math.max(0, right - left), Math.max(0, bottom - top));
}

function intersectRegion(seen: Region, padding: DOMRectReadOnly, map: BlockFrame, clipX: boolean, clipY: boolean): Region {
  if (isRect(seen) && upright(map)) return intersectRect(seen, rectInClientUnits(padding, map), clipX, clipY);
  return clipToQuad(isRect(seen) ? rectCorners(seen) : seen, clientCorners(padding, map), clipX, clipY);
}

function localBounds(seen: Region, block: BlockFrame, target: DOMRectReadOnly): DOMRect {
  if (isRect(seen) && upright(block)) return rectInLocalUnits(seen, block.left, block.top, block);
  return inscribedBounds(inBlock(isRect(seen) ? rectCorners(seen) : seen, block), target);
}

function clientCorners(rect: DOMRectReadOnly, block: BlockFrame): [Point, Point, Point, Point] {
  const [tl, tr, br, bl] = rectCorners(rect);
  return [
    pointInClientUnits(tl.x, tl.y, block), pointInClientUnits(tr.x, tr.y, block),
    pointInClientUnits(br.x, br.y, block), pointInClientUnits(bl.x, bl.y, block),
  ];
}

function inBlock(points: readonly Point[], block: BlockFrame): Point[] {
  return points.map(({ x, y }) => pointInLocalUnits(x, y, block));
}

function targetBounds(rect: DOMRectReadOnly, element: Element, block: BlockFrame, own: boolean): DOMRect {
  if (upright(block) || !own || !isHtmlElement(element) || element.getClientRects().length !== 1) {
    return rectInLocalUnits(rect, block.left, block.top, block);
  }
  const map = blockFrame(element);
  const corners = clientCorners(new DOMRect(0, 0, element.offsetWidth, element.offsetHeight), map);
  if (!map.projectX && !map.projectY) {
    // Fractional layout sizes can round in offsetWidth and offsetHeight; the drawn center still matches.
    const box = boundsOf(corners);
    const dx = rect.x + rect.width / 2 - box.x - box.width / 2;
    const dy = rect.y + rect.height / 2 - box.y - box.height / 2;
    return boundsOf(inBlock(corners.map(({ x, y }) => ({ x: x + dx, y: y + dy })), block));
  }
  return boundsOf(inBlock(corners, block));
}

/** The part of a frame laid at `local` that a pinch zoom leaves on screen, in frame px, or undefined with no zoom. */
function visibleBoundsIn(
  frame: HTMLElement, seen: Region, block: BlockFrame, local: DOMRect, target: DOMRectReadOnly,
): DOMRect | undefined {
  const viewport = frame.ownerDocument.defaultView?.visualViewport;
  if (!viewport || viewport.scale === 1) return undefined;
  const view = new DOMRect(viewport.offsetLeft, viewport.offsetTop, viewport.width, viewport.height);
  const onScreen = isRect(seen) ? intersectRect(seen, view) : clipToQuad(seen, rectCorners(view));
  const bounds = isRect(onScreen) && upright(block)
    ? intersectRect(local, rectInLocalUnits(onScreen, block.left, block.top, block))
    : inscribedBounds(clipToQuad(inBlock(isRect(onScreen) ? rectCorners(onScreen) : onScreen, block), rectCorners(local)), target);
  return new DOMRect(bounds.x - local.x, bounds.y - local.y, bounds.width, bounds.height);
}

/** A local rect encoded as React Aria reads it, with page offsets for elements it sees as absolute. */
function encodeRect(rect: DOMRectReadOnly, fixed: boolean, frame: HTMLElement, x: number, y: number): DOMRect {
  const root = frame.ownerDocument.documentElement;
  const shiftX = fixed ? 0 : root.clientLeft - root.scrollLeft;
  const shiftY = fixed ? 0 : root.clientTop - root.scrollTop;
  return new DOMRect(rect.x - x + shiftX, rect.y - y + shiftY, rect.width, rect.height);
}

function boundaryRect(boundary: Element, frame: HTMLElement): DOMRect {
  const rect = boundary.getBoundingClientRect();
  const at = FRAME_STATES.get(frame)?.placement;
  return at ? encodeRect(targetBounds(rect, boundary, at.block, true), false, frame, at.x, at.y) : DOMRect.fromRect(rect);
}

/** A stand-in in `frame` for `boundary`, which {@link boundaryInFrame} describes. */
function createStandIn(boundary: Element, frame: HTMLElement): HTMLElement {
  const standIn = frame.ownerDocument.createElement('div');
  standIn.className = s.boundary;
  standIn.setAttribute('aria-hidden', 'true');
  Object.defineProperties(standIn, {
    getBoundingClientRect: {
      configurable: true,
      value: () => boundaryRect(boundary, frame),
    },
    scrollTop: { configurable: true, get: () => boundary.scrollTop },
    scrollLeft: { configurable: true, get: () => boundary.scrollLeft },
  });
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
