import { composedParentOf } from '@weasel-js/gestures';
import { isFrame } from '../elementMap';
import { frameViewAt } from '../frameView';
import type { LoupePoint } from '../lens/lensTypes';
import { type Affine, applyAffine, frameMapTo, invertAffine } from '../placement';
import type { LensSampler, LensSource, LensSourceRequest } from '../sources/lensSource';
import { elementsBeneath } from './probeUnderLens';

interface RouteSpace {
  doc: Document;
  toDelegate: Affine;
  x: number;
  y: number;
}

export interface RoutedDelegate<C> {
  source: LensSource<C>;
  space: RouteSpace | null;
}

function containingFrame(doc: Document): HTMLIFrameElement | null {
  const frame = doc.defaultView?.frameElement;
  return frame && isFrame(frame) ? frame : null;
}

export function routedParentOf(el: Element): Element | null {
  return (
    composedParentOf(el) ??
    (el.parentNode === el.ownerDocument ? containingFrame(el.ownerDocument) : null)
  );
}

export function topBeneath(doc: Document, client: LoupePoint): Element | null {
  const top = elementsBeneath(doc, client)[0] ?? null;
  if (!top || !isFrame(top)) return top;
  const inner = top.contentDocument;
  const view = inner && frameViewAt(top, client, doc);
  if (!inner || !view) return top;
  const hit = view.at;
  if (hit.x < 0 || hit.y < 0 || hit.x >= view.width || hit.y >= view.height) return top;
  return topBeneath(inner, hit) ?? top;
}

function mapToParent(from: Document, to: Document): Affine | null {
  const frame = containingFrame(from);
  return frame && frameMapTo(frame, to);
}

export function routeSpace(doc: Document, outer: Document): RouteSpace | null {
  if (doc === outer) return null;
  const down = mapToParent(doc, outer);
  const up = down ? invertAffine(down) : mapToParent(outer, doc);
  const back = down ?? (up && invertAffine(up));
  if (!up || !back) return null;
  return {
    doc,
    toDelegate: up,
    x: Math.hypot(back.a, back.b) * (back.a < 0 ? -1 : 1),
    y: Math.hypot(back.c, back.d) * (back.d < 0 ? -1 : 1),
  };
}

export function delegatePoint(point: LoupePoint, space: RouteSpace | null): LoupePoint {
  return space ? applyAffine(space.toDelegate, point) : point;
}

type RoutedRequest = LensSampler &
  Partial<Pick<LensSourceRequest<unknown>, 'factor' | 'slotScale'>>;

export function delegateRequest<T extends RoutedRequest>(at: T, space: RouteSpace | null): T {
  if (!space) return at;
  const mapped = { ...at, reticle: delegatePoint(at.reticle, space), doc: space.doc };
  const scale = Math.abs(space.x);
  if (at.factor !== undefined) mapped.factor = at.factor * scale;
  // Keep each axis's scale and reflection in the request, even for frames scaled unevenly.
  if (at.slotScale)
    mapped.slotScale = {
      x: at.slotScale.x * (scale / space.x),
      y: at.slotScale.y * (scale / space.y),
    };
  return mapped;
}
