import type { LoupePoint } from '../lens/lensTypes';

/**
 * What a hit test under the lens layer is for. `'beneath'` stands everything in the layer down, so a point lands on
 * whatever lies under the layer; `'interior'` stands each lens's interior up, so a point lands on what a lens shows,
 * such as a host's copy of a story inside it.
 */
export type LensProbe = 'beneath' | 'interior';

/** Marks a lens's inert copy of a story, so a hit test under a lens skips it and an interior probe can land on it. */
export const LENS_COPY_ATTR = 'data-lk-copy';

const layerOf = (el: Element) => el.closest<HTMLElement>('.lk-lens-layer');

/**
 * Runs `fn`, a synchronous hit test, with the lens layer holding `el` marked for `kind`, and unmarks it after. The
 * layer takes no pointer of its own, so `elementFromPoint` passes through every lens unless the layer is marked.
 * Outside any lens layer `fn` runs as it is.
 */
export function probeUnderLens<T>(el: Element, kind: LensProbe, fn: () => T): T {
  const layer = layerOf(el);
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

/**
 * The elements of `doc` under `client`, topmost first, beneath the lens layer holding `el`: nothing in that layer, nor
 * any lens's copy. A shadow root in a lens can stand its content up again, which no style of the layer reaches.
 */
export function elementsBeneath(el: Element, doc: Document, client: LoupePoint): Element[] {
  const layer = layerOf(el);
  const stack = probeUnderLens(
    el,
    'beneath',
    () => doc.elementsFromPoint?.(client.x, client.y) ?? [],
  );
  return stack.filter((hit) => !layer?.contains(hit) && !hit.closest(`[${LENS_COPY_ATTR}]`));
}
