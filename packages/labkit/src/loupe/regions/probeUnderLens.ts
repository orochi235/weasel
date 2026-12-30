import { composedParentOf } from '@weasel-js/gestures';
import type { LoupePoint } from '../lens/lensTypes';

/**
 * What a hit test under the lens layer is for. `'beneath'` stands everything in the layer down, so a point lands on
 * whatever lies under the layer; `'interior'` stands each lens's interior up, so a point lands on what a lens shows,
 * such as a host's copy of a story inside it.
 */
export type LensProbe = 'beneath' | 'interior';

/** Marks a lens's inert copy of a story, so a hit test under a lens skips it and an interior probe can land on it. */
export const LENS_COPY_ATTR = 'data-lk-copy';

function closestComposed(el: Element, selector: string): Element | null {
  for (let at: Element | null = el; at; at = composedParentOf(at))
    if (at.matches(selector)) return at;
  return null;
}

/**
 * Runs `fn`, a synchronous hit test, with the lens layer holding `el` marked for `kind`, and unmarks it after. The
 * layer takes no pointer of its own, so `elementFromPoint` passes through every lens unless the layer is marked.
 * Outside any lens layer `fn` runs as it is.
 */
export function probeUnderLens<T>(el: Element, kind: LensProbe, fn: () => T): T {
  const layer = closestComposed(el, '.lk-lens-layer') as HTMLElement | null;
  if (!layer) return fn();
  // Hit testing skips an inert subtree whatever its CSS says, so a copy stays inert for every moment but this one.
  const lifted =
    kind === 'interior'
      ? [...layer.querySelectorAll<HTMLElement>(`[${LENS_COPY_ATTR}]`)].filter((c) => c.inert)
      : [];
  // A probe run inside another's `fn` hands the layer back marked as it found it, so the outer one's later hit tests
  // still see its own kind.
  const outer = layer.dataset.probe;
  layer.dataset.probe = kind;
  for (const copy of lifted) copy.inert = false;
  try {
    return fn();
  } finally {
    for (const copy of lifted) copy.inert = true;
    if (outer === undefined) delete layer.dataset.probe;
    else layer.dataset.probe = outer;
  }
}

const LENS_CHROME = `.lk-lens-layer, [${LENS_COPY_ATTR}]`;

/** Whether `el` lies in a lens layer or a lens's copy, looking out through any shadow root it is drawn in. */
function inLensChrome(el: Element): boolean {
  return closestComposed(el, LENS_CHROME) !== null;
}

/**
 * The elements of `doc` under `client`, topmost first, with every lens layer's content and every lens's copy left out:
 * whichever lens or lab they belong to, so another lab's parked lens over a region never stands in for it. A hit with
 * an open shadow root is preceded by what its root holds there, so a region drawn inside one is found; the host stays
 * in the list after them, for what looks outward from it.
 */
export function elementsBeneath(doc: Document, client: LoupePoint): Element[] {
  const out: Element[] = [];
  const seen = new Set<Element>();
  const visit = (hits: readonly Element[]): void => {
    for (const hit of hits) {
      if (seen.has(hit)) continue;
      seen.add(hit);
      if (inLensChrome(hit)) continue;
      const root = hit.shadowRoot;
      // A root's hit test also answers the outer page's elements, and the host itself: keep only what is inside it.
      if (root)
        visit(
          (root.elementsFromPoint?.(client.x, client.y) ?? []).filter(
            (h) => h !== hit && root.contains(h),
          ),
        );
      out.push(hit);
    }
  };
  visit(doc.elementsFromPoint?.(client.x, client.y) ?? []);
  return out;
}
