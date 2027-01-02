/**
 * The selection-overlay slot, built, and where it paints its rotate badge.
 * Both are `null` when the slot is switched off, and a pre-built layer has no badge.
 */
import { useMemo } from 'react';
import type { ResizeHandleLayout } from 'interactions/gestures/resizeHandles';
import type { RenderLayer } from 'core/layers/render';
import type { SelectionAffordancePolicy, SelectionChrome } from '../hitTargets/selectionChrome';
import type { PoseDescriptor } from 'core/geometry/poseDescriptor';
import type { DrawnBoundsScene } from '../bounds/drawnBounds';
import { isCustomEntry, type CustomLayerEntry, type SelectionOverlaySlotConfig } from '../layers/layerSlots';

/** The layer painting the `selectionOverlay` slot's chrome: the selection's outline and handles. */
export function useSelectionOverlayLayer<TPose>(
  /** The slot after `mergeLayersWithDefaults`. */
  slot: SelectionOverlaySlotConfig<TPose> | CustomLayerEntry | null | undefined,
  /** Ids whose outline and handles other chrome replaces, on top of the
   *  slot's own `getSuppressedIds`: the node whose anchors are being edited. */
  getOwnSuppressedIds: () => ReadonlySet<string>,
  /** What a slot's `poseById` is projected with when it names no descriptor. */
  poseDescriptor: PoseDescriptor<TPose>,
  /** The canvas's nodes. `measured`, which a slot's `poseById` answers for so
   *  their chrome sits on the stroke, is omitted when the canvas measures pose
   *  boxes alone; `shapes` is what `outline.follow: 'shape'` traces. */
  scenes: { measured?: DrawnBoundsScene | undefined; shapes?: DrawnBoundsScene | undefined } = {},
  /** The canvas's resize-handle layout, which its hit-test reads too. */
  resizeHandles?: ResizeHandleLayout,
  /** What draws the slot; absent, a slot that is not a layer of the consumer's paints nothing. */
  chrome?: SelectionChrome,
): {
  layer: RenderLayer<unknown> | null;
  policy: SelectionAffordancePolicy | undefined;
  rotationBadge: ReturnType<SelectionChrome['rotationBadgeOf']>;
} {
  const badge = chrome && slot && !isCustomEntry(slot) ? chrome.rotationBadgeOf(slot) : null;
  // Kept by value so the layers and hit-testers keyed on it don't rebuild
  // every render.
  const rotationBadge = useMemo(
    () => badge,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [badge?.distancePx, badge?.sizePx],
  );
  const custom = isCustomEntry(slot);
  const callerSuppress = custom ? undefined : slot?.getSuppressedIds;
  const policy = useMemo<SelectionAffordancePolicy | undefined>(() => {
    if (custom) return undefined;
    if (slot === null) return { handles: false };
    const getSuppressedIds = (): ReadonlySet<string> => {
      const own = getOwnSuppressedIds();
      const caller = callerSuppress?.();
      if (!caller || caller.size === 0) return own;
      if (own.size === 0) return caller;
      const merged = new Set<string>(caller);
      for (const id of own) merged.add(id);
      return merged;
    };
    return { handles: slot?.handles !== false, getSuppressedIds };
  }, [custom, slot, callerSuppress, getOwnSuppressedIds]);
  const layer = useMemo(() => {
    if (slot === null) return null;
    if (isCustomEntry(slot)) return slot.layer;
    if (!chrome) return null;
    const cfg = slot ?? {};
    const shapes = cfg.outline?.follow === 'shape' ? cfg.shapes ?? cfg.scene ?? scenes.shapes : undefined;
    return chrome.overlay<TPose>({
      ...cfg,
      ...(shapes ? { shapes } : {}),
      ...(resizeHandles ? { resizeHandles } : {}),
      ...(policy?.getSuppressedIds ? { getSuppressedIds: policy.getSuppressedIds } : {}),
      // A caller's pose lookup still needs a geometry to project with; without
      // one the layer reads bounds off the chrome state and calls neither.
      ...(cfg.poseById
        ? {
            getPose: cfg.poseById,
            poseDescriptor: cfg.poseDescriptor ?? poseDescriptor,
            ...(cfg.scene ?? scenes.measured ? { scene: cfg.scene ?? scenes.measured } : {}),
          }
        : {}),
    });
  }, [slot, policy, poseDescriptor, scenes.measured, scenes.shapes, resizeHandles, chrome]);
  return { layer, rotationBadge, policy };
}
