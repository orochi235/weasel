import {
  annotationLayerIds, documentOf, drawnBoundsScene, contentBoxes, hiddenLayerIds, keptWorldPoses, sceneContentBounds,
  withoutPageStructure, type DrawnBoundsScene,
} from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { ExportRegion, ExportScene } from './exportTypes';

/** Options for {@link selectionRegion} and its sources. */
export interface SelectionRegionOptions {
  /** What the region is called: a PDF page's label, an SVG's `<title>`. */
  name?: string;
  /** The output pixels per world unit the export draws at, which a screen-pixel (`{ px }`) stroke is
   *  measured at. Default 1. Pass the export's `scale` so such a stroke is not cut at its edge; a negative one,
   *  which flips the image, measures as its magnitude. */
  scale?: number;
}

/**
 * The world box `ids` cover as the document draws them, strokes and every
 * copy a container above or within draws included, and what their clips cut away left out: the region that exports a
 * selection. Pages and the page run are left out of `ids`, and so is what no
 * export draws: a hidden node, an operand drawn only as part of the node
 * consuming it, and a node on a hidden or annotation layer (what its children
 * draw still counts, unless it consumes them). `null` when none of them draws
 * anything with area. A string third argument is the name.
 */
export function selectionRegion(
  scene: ExportScene, ids: readonly string[], opts?: string | SelectionRegionOptions,
): ExportRegion | null {
  const { name, scale: signed } = typeof opts === 'string' ? { name: opts, scale: undefined } : opts ?? {};
  // A negative scale flips the image; a stroke is measured at its density, which has no sign.
  const scale = signed === undefined ? undefined : Math.abs(signed);
  const doc = documentOf(scene);
  const world = keptWorldPoses(doc);
  const drawn = exportedLayers(drawnBoundsScene(doc), doc);
  const hidden = hiddenLayerIds(drawn);
  const { boxOf, childrenBoxOf, ownBoxOf } = contentBoxes(drawn, world, scale !== undefined ? { scale } : {});
  const box = sceneContentBounds(doc, boxOf, (n) => world(n.id) ?? n.pose, {
    of: withoutPageStructure(doc, ids) as readonly NodeId[], layerDraws: (layer) => hidden?.has(layer) !== true, childrenBoxOf, ownBoxOf, scale,
  });
  if (box === null || !(box.width > 0 && box.height > 0)) return null;
  return { x: box.x, y: box.y, width: box.width, height: box.height, ...(name !== undefined ? { name } : {}) };
}

/** `drawn` with its annotation layers hidden, as an export draws it. */
function exportedLayers(drawn: DrawnBoundsScene, doc: ExportScene): DrawnBoundsScene {
  const annotations = annotationLayerIds(doc.layers);
  if (annotations.size === 0) return drawn;
  return { ...drawn, layers: doc.layers.map((l) => (annotations.has(l.id) ? { ...l, visible: false } : l)) };
}

/**
 * `ids`' region read from the document an export draws, so the bounds belong to
 * the revision drawn in them: the region source of a single-region export. A
 * selection that draws nothing in that document fails the export.
 */
export function selectionRegionSource(ids: readonly string[], opts?: SelectionRegionOptions): (doc: ExportScene) => ExportRegion {
  const held = [...ids];
  return (doc) => {
    const region = selectionRegion(doc, held, opts);
    if (region === null) throw new Error(`exportRegions: the selection (${held.join(', ')}) draws nothing in the document exported`);
    return region;
  };
}

/** {@link selectionRegionSource} as the regions `exportRegions` takes. */
export function selectionRegionsSource(ids: readonly string[], opts?: SelectionRegionOptions): (doc: ExportScene) => readonly ExportRegion[] {
  const read = selectionRegionSource(ids, opts);
  return (doc) => [read(doc)];
}
