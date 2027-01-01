import { getOwn } from '@weasel-js/registry';
import type { RenderLayer } from '../../core/layers/render';
import { STANDARD_SLOTS, isCustomEntry, validateFixedLayer, type CustomLayerEntry } from './layerSlots';
import type { OverlayPosition } from '@weasel-js/routing';

const STANDARD_SLOT_SET: ReadonlySet<string> = new Set(STANDARD_SLOTS);

/**
 * Compose the final ordered layer list from a layersMap and the resolved
 * standard-slot layers.
 *
 * - Standard slots are emitted in `STANDARD_SLOTS` order.
 * - `after: 'X'` / `before: 'X'` accept standard slot names OR other
 *   custom-layer keys, and chains may mix the two.
 * - Customs with neither `after` nor `before` are emitted after all standard
 *   slots.
 * - Dangling references and cycles go to the tail with a `console.warn`, each
 *   chain from its root, so customs anchored to an orphan stay beside it.
 * - An entry with both `after` and `before` throws, as does a value under a
 *   non-standard key that is neither a `{ layer }` entry nor `null`/`undefined`.
 */
export function composeOrderedLayers(
  layersMap: Record<string, unknown>,
  standardLayers: Partial<Record<(typeof STANDARD_SLOTS)[number], RenderLayer<unknown>>>,
  /** The `scene` slot split into per-scene-layer canvas layers (keyed
   *  `scene:<layerId>`), in render order. Each key becomes an anchor point;
   *  `before/after: 'scene'` brackets the whole group. When omitted, the
   *  `scene` slot uses `standardLayers.scene`. */
  sceneLayers?: ReadonlyArray<{ key: string; layer: RenderLayer<unknown> }>,
  /** Drawn beneath everything else, grid and customs anchored before the
   *  scene included — a fill that must never cover what is laid over it. */
  background?: RenderLayer<unknown>,
): RenderLayer<unknown>[] {
  // Map<parent key, [{ key, layer }, ...]> — children grouped by their declared anchor.
  const afterByParent = new Map<string, Array<{ key: string; layer: RenderLayer<unknown> }>>();
  const beforeByParent = new Map<string, Array<{ key: string; layer: RenderLayer<unknown> }>>();
  const tail: Array<{ key: string; layer: RenderLayer<unknown> }> = [];
  const allCustomKeys = new Set<string>();

  for (const [key, value] of Object.entries(layersMap)) {
    if (STANDARD_SLOT_SET.has(key)) {
      if (key === 'scene' && value != null) throw new Error('layers: pass built scene layers in sceneLayers.');
      validateFixedLayer(key as (typeof STANDARD_SLOTS)[number], value);
      continue;
    }
    if (value === null || value === undefined) continue;
    if (key.startsWith('scene:')) throw new Error(`layers: "${key}" uses the reserved scene: prefix.`);
    if (!isCustomEntry(value)) {
      throw new Error(`layers: "${key}" is not a slot, and its value is not a custom layer entry ({ layer }). Check the key against the slot names, or pass { layer }.`);
    }
    // An empty anchor names nothing, here as in placement.
    const { after, before } = value;
    if (after && before) {
      throw new Error(`layers: custom layer "${key}" sets both after ("${after}") and before ("${before}"). Anchor it to one.`);
    }
    allCustomKeys.add(key);
    if (value.after) {
      const arr = afterByParent.get(value.after) ?? [];
      arr.push({ key, layer: value.layer });
      afterByParent.set(value.after, arr);
    } else if (value.before) {
      const arr = beforeByParent.get(value.before) ?? [];
      arr.push({ key, layer: value.layer });
      beforeByParent.set(value.before, arr);
    } else {
      tail.push({ key, layer: value.layer });
    }
  }

  const emitted = new Set<string>();
  const out: RenderLayer<unknown>[] = background ? [background] : [];

  function emitChild(child: { key: string; layer: RenderLayer<unknown> }) {
    // A custom has one anchor, so it is reached twice only when `sceneLayers`
    // repeats a key.
    if (emitted.has(child.key)) return;
    emitted.add(child.key);
    emitBefore(child.key);
    out.push(child.layer);
    emitAfter(child.key);
  }

  function emitAfter(parentKey: string) {
    for (const child of afterByParent.get(parentKey) ?? []) emitChild(child);
  }

  function emitBefore(parentKey: string) {
    for (const child of beforeByParent.get(parentKey) ?? []) emitChild(child);
  }

  for (const slot of STANDARD_SLOTS) {
    if (slot === 'scene' && sceneLayers) {
      emitBefore('scene');
      for (const sl of sceneLayers) {
        if (sl.key !== slot) emitBefore(sl.key);
        out.push(sl.layer);
        if (sl.key !== slot) emitAfter(sl.key);
      }
      emitAfter('scene');
      continue;
    }
    emitBefore(slot);
    const layer = standardLayers[slot];
    if (layer) out.push(layer);
    emitAfter(slot);
  }

  for (const t of tail) emitChild(t);

  for (const root of orphanRoots(layersMap, allCustomKeys, emitted)) {
    if (!emitted.has(root)) emitChild({ key: root, layer: (getOwn(layersMap, root) as CustomLayerEntry).layer });
  }

  return out;
}

/**
 * Warn for each custom no anchor chain placed, because its chain loops or ends on a key nothing
 * defines, and answer the key each such chain starts from: emitted from there, the orphans
 * anchored to one another keep their order at the tail.
 */
function orphanRoots(layersMap: Record<string, unknown>, allCustomKeys: ReadonlySet<string>, emitted: ReadonlySet<string>): string[] {
  // What placed each custom above: `after` when it names one, else `before`.
  const anchorOf = (key: string): string | undefined => {
    const value = getOwn(layersMap, key);
    return isCustomEntry(value) ? value.after || value.before || undefined : undefined;
  };
  /** Where the chain of anchors from `key` goes wrong: the key nothing defines that it ends on, or null when it loops. */
  const deadEnd = (key: string): string | null => {
    const seen = new Set<string>();
    for (let at = key; !seen.has(at); ) {
      seen.add(at);
      const next = anchorOf(at)!;
      if (!allCustomKeys.has(next)) return next;
      at = next;
    }
    return null;
  };
  const rootOf = (key: string): string => {
    const seen = new Set<string>([key]);
    let at = key;
    for (let next = anchorOf(at)!; allCustomKeys.has(next) && !seen.has(next); next = anchorOf(at)!) {
      seen.add(next);
      at = next;
    }
    return at;
  };
  const orphans = [...allCustomKeys].filter((key) => !emitted.has(key));
  for (const key of orphans) {
    const end = deadEnd(key);
    console.warn(end === null
      ? `composeOrderedLayers: cycle detected involving custom layer "${key}" — falling back to tail`
      : `composeOrderedLayers: dangling reference "${end}" from custom layer "${key}" — falling back to tail`);
  }
  return orphans.map(rootOf);
}

/**
 * Splice a tool's positioned overlays into an already-composed layer list.
 * With no selection chrome present the anchored overlays fall back to the
 * tail, keeping their relative order. Mutates and returns `ordered`.
 */
export function placeToolOverlays(
  ordered: RenderLayer<unknown>[],
  selectionOverlay: RenderLayer<unknown> | undefined,
  overlays: (position: OverlayPosition) => RenderLayer<unknown>[],
): RenderLayer<unknown>[] {
  const before = overlays('before-selection');
  const after = overlays('after-selection');
  const at = selectionOverlay ? ordered.indexOf(selectionOverlay) : -1;
  if (at >= 0) {
    ordered.splice(at + 1, 0, ...after);
    ordered.splice(at, 0, ...before);
  } else {
    ordered.push(...before, ...after);
  }
  ordered.push(...overlays('top'));
  return ordered;
}
