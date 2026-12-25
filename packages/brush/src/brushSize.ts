import type { ToolOptionsSpec, ToolOptionShare } from '@weasel-js/routing';

/** The shared key a brush size measured in screen pixels is kept under. A size measured otherwise, in world units,
 *  needs a key of its own: shared with this one, it would mean a different brush in each tool. */
export const BRUSH_SIZE_PX = 'brushSizePx';

const NO_SHARE: ToolOptionShare = Object.freeze({});
// Held weakly, so a share no caller holds any longer, as for a key a closed document named, is let go with its entry.
const shares = new Map<string, WeakRef<ToolOptionShare>>();
const collected = new FinalizationRegistry<{ id: string; ref: WeakRef<ToolOptionShare> }>(({ id, ref }) => {
  if (shares.get(id) === ref) shares.delete(id);
});

interface SizeLeaf {
  kind?: string;
  measure?: string;
  unit?: { scale?: number; offset?: number; suffix?: string; toDisplay?: unknown };
}

/** Whether `leaf` says its size is something other than a number of screen pixels. A number naming neither a unit
 *  nor a measure says nothing, and passes, as does a size with no leaf. */
function measuredOtherwise(leaf: SizeLeaf | undefined): boolean {
  if (!leaf) return false;
  if (leaf.kind !== 'number') return true;
  if (leaf.measure !== undefined) return true;
  const unit = leaf.unit;
  if (!unit) return false;
  return typeof unit.toDisplay === 'function' || unit.suffix !== 'px' || unit.scale !== 1 || (unit.offset ?? 0) !== 0;
}

/** The node `prefs` declares at the dotted `path`, or `undefined` where it declares none. A group there reads as a
 *  node naming no number, so it is refused under {@link BRUSH_SIZE_PX} as a leaf of another kind is. */
function declaredAt(prefs: ToolOptionsSpec['prefs'] | undefined, path: string): SizeLeaf | undefined {
  let at: unknown = prefs;
  for (const key of path.split('.')) {
    const children = (at as { children?: Record<string, unknown> } | undefined)?.children;
    at = children && !('kind' in (at as object)) && Object.hasOwn(children, key) ? children[key] : undefined;
  }
  return at as SizeLeaf | undefined;
}

/** The share that keeps a brush's size, the option its `ToolOptionsSpec.size` names, under `key`: handed to each brush
 *  tool's `share` hook option, it gives them all one size, held to each tool's own bounds. Empty for a tool that
 *  names no size. Throws for an empty `key`, and for a size whose leaf is not a number or is in another unit under
 *  {@link BRUSH_SIZE_PX}: such a size passes a key of its own. The same option and key return the same frozen
 *  object for as long as anything holds it, so it can be called in a render. */
export function shareBrushSize(
  options: Pick<ToolOptionsSpec, 'size'> & Partial<Pick<ToolOptionsSpec, 'prefs'>>, key: string = BRUSH_SIZE_PX,
): ToolOptionShare {
  const option = options.size?.option;
  if (option === undefined) return NO_SHARE;
  if (key === '') throw new Error('shareBrushSize: the key is empty, which would leave the size each tool’s own');
  const leaf = declaredAt(options.prefs, option);
  if (key === BRUSH_SIZE_PX && measuredOtherwise(leaf)) {
    throw new Error(`shareBrushSize: "${option}" is not a number of screen pixels, so it cannot share "${BRUSH_SIZE_PX}"; pass a key of its own`);
  }
  const id = JSON.stringify([option, key]);
  const live = shares.get(id)?.deref();
  if (live) return live;
  const share: ToolOptionShare = Object.freeze({ [option]: key });
  const ref = new WeakRef(share);
  shares.set(id, ref);
  collected.register(share, { id, ref });
  return share;
}
