import {
  accumulatedTransformOf, fixedSeatIn, type FixedSeat, ghostCopy, shownLayoutOf,
  showInTopLayer, topLayerFrameStyle, topLayerSeatIn,
} from '@weasel-js/gestures';
import type { DragPayload } from './pointerDrag';

/** The lengths `el`'s own edges are drawn at, in client px. A turned element's client box is larger than either. */
function drawnEdges(el: HTMLElement): { width: number; height: number } {
  const rect = el.getBoundingClientRect();
  const { width, height } = shownLayoutOf(el, rect);
  const [a, b, c, d] = accumulatedTransformOf(el);
  // The client box the transforms alone would give; the real one differs from it by CSS `zoom`.
  const boxWidth = Math.abs(a) * width + Math.abs(c) * height;
  const boxHeight = Math.abs(b) * width + Math.abs(d) * height;
  if (!(boxWidth > 0 && boxHeight > 0)) return rect;
  return {
    width: (width * Math.hypot(a, b) * rect.width) / boxWidth,
    height: (height * Math.hypot(c, d) * rect.height) / boxHeight,
  };
}

/** A translucent copy of `source`, with a count when the payload holds several. */
export function defaultGhost(source: HTMLElement, payload: DragPayload): HTMLElement {
  const doc = source.ownerDocument;
  const clone = ghostCopy(source);
  Object.assign(clone.style, {
    boxSizing: 'border-box', minWidth: '0', minHeight: '0', maxWidth: 'none', maxHeight: 'none',
  });
  // The source's own are in the size already, and would move the copy off the pointer.
  Object.assign(clone.style, { rotate: 'none', scale: 'none', zoom: '1' });
  clone.style.opacity = '0.85';
  clone.style.zIndex = 'var(--wzl-z-drag, 10000)';
  clone.style.transition = 'none';
  clone.style.fontFamily = (doc.defaultView ?? window).getComputedStyle(source).fontFamily;
  if (payload.ids.length > 1) {
    const badge = doc.createElement('div');
    badge.textContent = String(payload.ids.length);
    badge.style.position = 'absolute';
    badge.style.top = '-6px';
    badge.style.right = '-6px';
    badge.style.background = '#FFC857';
    badge.style.color = '#000';
    badge.style.borderRadius = '999px';
    badge.style.padding = '2px 8px';
    badge.style.fontWeight = 'bold';
    badge.style.fontSize = '12px';
    badge.style.boxShadow = '0 2px 6px rgba(0,0,0,0.4)';
    clone.appendChild(badge);
  }
  return clone;
}

type GhostSeat = Pick<FixedSeat, 'host' | 'scale' | 'toLocal'>;

export interface MountedGhost {
  seat(): GhostSeat;
  remove(): void;
}

export function sizeDefaultGhost(ghost: HTMLElement, source: HTMLElement, seat: GhostSeat): void {
  const { width, height } = drawnEdges(source);
  ghost.style.width = `${width / Math.abs(seat.scale.x)}px`;
  ghost.style.height = `${height / Math.abs(seat.scale.y)}px`;
}

/** Mount the ghost in its theme host, using the top layer when available. */
export function mountGhost(ghost: HTMLElement, host: HTMLElement): MountedGhost {
  Object.assign(ghost.style, {
    position: 'fixed', left: '0', top: '0', margin: '0', pointerEvents: 'none',
    transformOrigin: 'center center', translate: 'none',
  });
  ghost.setAttribute('inert', '');
  ghost.setAttribute('aria-hidden', 'true');
  if (typeof host.showPopover === 'function') {
    const frame = host.ownerDocument.createElement('div');
    Object.assign(frame.style, topLayerFrameStyle);
    frame.setAttribute('inert', '');
    host.appendChild(frame);
    try {
      if (showInTopLayer(frame)) {
        frame.appendChild(ghost);
        return { seat: () => topLayerSeatIn(host), remove: () => frame.remove() };
      }
    } catch (error) {
      frame.remove();
      throw error;
    }
    frame.remove();
  }
  host.appendChild(ghost);
  return { seat: () => fixedSeatIn(host), remove: () => ghost.remove() };
}

/** Center `ghost` on a client point in its mounted seat. */
export function positionGhost(ghost: HTMLElement, seat: GhostSeat, x: number, y: number): void {
  const at = seat.toLocal(x, y);
  const left = at.x - ghost.offsetWidth / 2;
  const top = at.y - ghost.offsetHeight / 2;
  ghost.style.transform = `translate(${left}px, ${top}px) scale(0.92)`;
}
