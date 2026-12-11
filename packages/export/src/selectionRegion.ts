import {
  annotationLayerIds, carriedBounds, copiesWithin, documentOf, drawnAabbOf, drawnBoundsScene, nodeGates, scenePoseAdapter,
  unionAabb, withoutPageStructure, worldPoseLookup, type DrawnBoundsScene, type NodeId,
} from '@weasel-js/core';
import type { ExportRegion, ExportScene } from './exportTypes';

/** Options for {@link selectionRegion} and its sources. */
export interface SelectionRegionOptions {
  /** What the region is called: a PDF page's label, an SVG's `<title>`. */
  name?: string;
  /** The output pixels per world unit the export draws at, which a screen-pixel (`{ px }`) stroke is
   *  measured at. Default 1. Pass the export's `scale` so such a stroke is not cut at its edge. */
  scale?: number;
}

/**
 * The world box `ids` cover as the document draws them, strokes and every
 * copy a container above or within draws included: the region that exports a
 * selection. Pages and the page run are left out of `ids`, and so is what no
 * export draws: a hidden node, an operand drawn only as part of the node
 * consuming it, and a node on a hidden or annotation layer (what its children
 * draw still counts, unless it consumes them). `null` when none of them draws
 * anything with area. A string third argument is the name.
 */
export function selectionRegion(
  scene: ExportScene, ids: readonly string[], opts?: string | SelectionRegionOptions,
): ExportRegion | null {
  const { name, scale } = typeof opts === 'string' ? { name: opts, scale: undefined } : opts ?? {};
  const doc = documentOf(scene);
  const world = worldPoseLookup(scenePoseAdapter(doc), doc.composition.compose as (p: unknown, c: unknown) => unknown);
  const drawn = exportedLayers(drawnBoundsScene(doc), doc);
  const copiesOf = (id: NodeId) => copiesWithin(doc, id, (n) => (world(n.id) ?? n.pose) as typeof n.pose);
  const boxOf = (id: NodeId) => {
    const pose = world(id);
    return pose === null ? null : drawnAabbOf(drawn, id, pose, { worldPoseOf: (m) => world(m), ...(scale !== undefined ? { scale } : {}) });
  };
  const boxesOf = (id: NodeId) => {
    const box = boxOf(id);
    if (box === null) return [];
    const nested = nestedCopyContainers(doc, id).flatMap((c) => {
      const own = unionAabb(shownIds(doc, drawn, doc.childrenOf(c)).map(boxOf));
      return own === null ? [] : copiesOf(c).map((m) => carriedBounds(own, m));
    });
    return [box, ...copiesOf(id).map((m) => carriedBounds(box, m)), ...nested];
  };
  const box = unionAabb(shownIds(doc, drawn, withoutPageStructure(doc, ids)).flatMap(boxesOf));
  if (box === null || !(box.width > 0 && box.height > 0)) return null;
  return { x: box.x, y: box.y, width: box.width, height: box.height, ...(name !== undefined ? { name } : {}) };
}

/** `drawn` with its annotation layers hidden, as an export draws it. */
function exportedLayers(drawn: DrawnBoundsScene, doc: ExportScene): DrawnBoundsScene {
  const annotations = annotationLayerIds(doc.layers);
  if (annotations.size === 0) return drawn;
  return { ...drawn, layers: doc.layers.map((l) => (annotations.has(l.id) ? { ...l, visible: false } : l)) };
}

/** The containers under `id` that draw copies of their children: each one not hidden, and not
 *  inside a node that consumes its children, which draws no children of its own. */
function nestedCopyContainers(doc: ExportScene, id: NodeId): NodeId[] {
  const flags = nodeGates({ get: (n) => doc.get(n) });
  const found: NodeId[] = [];
  const visit = (parent: NodeId) => {
    for (const c of doc.childrenOf(parent)) {
      const node = doc.get(c);
      if (node === undefined || flags.hidden(node) || node.consumesChildren === true) continue;
      if (node.copiesFromPose) found.push(c);
      visit(c);
    }
  };
  if (doc.get(id)?.consumesChildren !== true) visit(id);
  return found;
}

/** `ids` as an export draws them: a hidden node and its subtree dropped, an operand of a consuming node dropped,
 *  and a node on a layer `drawn` hides replaced by its children, unless it consumes them, as the render walk paints them. */
function shownIds(doc: ExportScene, drawn: DrawnBoundsScene, ids: readonly string[]): NodeId[] {
  const flags = nodeGates({ get: (id) => doc.get(id) });
  const gates = nodeGates({ get: (id) => doc.get(id), layers: drawn.layers ?? [] });
  const consumed = (id: NodeId) => doc.ancestorsOf(id).some((a) => doc.get(a)?.consumesChildren === true);
  const shown = (id: NodeId): NodeId[] => {
    const node = doc.get(id);
    if (node === undefined || flags.hidden(node)) return [];
    if (!gates.hidden(node)) return [id];
    return node.consumesChildren === true ? [] : doc.childrenOf(id).flatMap(shown);
  };
  return ids.filter((id) => !consumed(id as NodeId)).flatMap((id) => shown(id as NodeId));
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
