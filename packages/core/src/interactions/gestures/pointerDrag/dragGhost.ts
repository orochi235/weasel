import { accumulatedTransformOf, fixedSeat, type FixedSeat, shownLayoutOf } from '@weasel-js/gestures';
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
export function defaultGhost(source: HTMLElement, payload: DragPayload, seat: FixedSeat): HTMLElement {
  const edges = drawnEdges(source);
  const doc = source.ownerDocument;
  const clone = source.cloneNode(true) as HTMLElement;
  // A named clone would join the page's radio groups and forms: a checked
  // radio's copy unchecks the original as it is appended.
  for (const el of [clone, ...clone.querySelectorAll('[id], [name]')]) {
    el.removeAttribute('id');
    el.removeAttribute('name');
  }
  clone.style.boxSizing = 'border-box';
  clone.style.width = `${edges.width / Math.abs(seat.scale.x)}px`;
  clone.style.height = `${edges.height / Math.abs(seat.scale.y)}px`;
  // The source's own are in the size already, and would move the copy off the pointer.
  Object.assign(clone.style, { rotate: 'none', scale: 'none', translate: 'none', zoom: '1' });
  clone.style.opacity = '0.85';
  clone.style.zIndex = 'var(--wzl-z-drag, 10000)';
  clone.style.transition = 'none';
  clone.style.transformOrigin = 'center center';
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

/** Mount `ghost` in `host` as {@link positionGhost} and the drag need it, whatever made it: a fixed box at the host's
 *  origin that takes no focus or place in the accessibility tree. `inert` also keeps hit-testing off descendants that
 *  set `pointer-events` back, so the drop zone under them is found. */
export function mountGhost(ghost: HTMLElement, host: HTMLElement): void {
  Object.assign(ghost.style, { position: 'fixed', left: '0', top: '0', margin: '0', pointerEvents: 'none' });
  ghost.setAttribute('inert', '');
  ghost.setAttribute('aria-hidden', 'true');
  host.appendChild(ghost);
}

/** Center `ghost`, mounted in `host`, on a client point. The host is measured each time: a scroll moves it mid-drag. */
export function positionGhost(ghost: HTMLElement, host: HTMLElement, x: number, y: number): void {
  const at = fixedSeat(host).toLocal(x, y);
  const left = at.x - ghost.offsetWidth / 2;
  const top = at.y - ghost.offsetHeight / 2;
  ghost.style.transform = `translate(${left}px, ${top}px) scale(0.92)`;
}
