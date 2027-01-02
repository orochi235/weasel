import type { BlockFrame } from './blockFrame';

const STEP = 64;

export function measureBlock(
  parent: ParentNode, position: string, zoom: string, insetLeft: number, insetTop: number, slot?: string,
): BlockFrame | undefined {
  const doc = parent.ownerDocument;
  if (!doc) return undefined;
  const seat = doc.createElement('div');
  seat.style.cssText = 'all:initial;display:block;left:0;top:0;width:0;height:0;overflow:clip;visibility:hidden;pointer-events:none';
  seat.style.position = position;
  if (zoom) seat.style.setProperty('zoom', zoom);
  if (slot) seat.slot = slot;
  const origin = probe(seat, 0, 0);
  const across = probe(seat, STEP, 0);
  const down = probe(seat, 0, STEP);
  const corner = probe(seat, STEP, STEP);
  parent.append(seat);
  try {
    return frameFrom(
      origin.getBoundingClientRect(), across.getBoundingClientRect(),
      down.getBoundingClientRect(), corner.getBoundingClientRect(), insetLeft, insetTop,
    );
  } finally {
    seat.remove();
  }
}

function probe(seat: HTMLElement, left: number, top: number): HTMLElement {
  const point = seat.ownerDocument.createElement('div');
  point.style.cssText = `all:initial;display:block;position:absolute;left:${left}px;top:${top}px;width:0;height:0`;
  seat.append(point);
  return point;
}

function frameFrom(
  origin: DOMRect, across: DOMRect, down: DOMRect, corner: DOMRect, insetLeft: number, insetTop: number,
): BlockFrame | undefined {
  const x1 = across.x - corner.x;
  const y1 = across.y - corner.y;
  const x2 = down.x - corner.x;
  const y2 = down.y - corner.y;
  const determinant = x1 * y2 - x2 * y1;
  if (Math.abs(determinant) < 1e-8) return undefined;

  const dx = origin.x - across.x - down.x + corner.x;
  const dy = origin.y - across.y - down.y + corner.y;
  const affine = Math.abs(dx) < 0.0001 && Math.abs(dy) < 0.0001;
  const px = affine ? 0 : (dx * y2 - x2 * dy) / determinant;
  const py = affine ? 0 : (x1 * dy - dx * y1) / determinant;
  const p = px / STEP;
  const q = py / STEP;
  const a = (across.x - origin.x) * (1 + px) / STEP;
  const b = (down.x - origin.x) * (1 + py) / STEP;
  const c = (across.y - origin.y) * (1 + px) / STEP;
  const d = (down.y - origin.y) * (1 + py) / STEP;

  // The probes start at the positioned child's origin, inside the border and after scrolling.
  const divisor = 1 - p * insetLeft - q * insetTop;
  if (Math.abs(divisor) < 1e-8) return undefined;
  const x = (-a * insetLeft - b * insetTop) / divisor;
  const y = (-c * insetLeft - d * insetTop) / divisor;
  return {
    left: origin.x + x,
    top: origin.y + y,
    scaleX: (a - x * p) / divisor,
    scaleY: (d - y * q) / divisor,
    skewX: (b - x * q) / divisor,
    skewY: (c - y * p) / divisor,
    projectX: p / divisor,
    projectY: q / divisor,
    insetLeft,
    insetTop,
  };
}
