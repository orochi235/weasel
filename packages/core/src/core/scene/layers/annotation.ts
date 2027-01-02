import { asNodeId, type NodeId } from '../types';

/** The layer-record field the predicates below read. */
export interface AnnotationFlag {
  readonly id: string;
  readonly annotation?: boolean;
}

/**
 * Whether `layer` holds non-printing annotations — measurements, notes —
 * rather than content. The one question export, content picking, and layer
 * palettes ask: annotation layers are drawn on the canvas, saved with the
 * scene, and excluded from content exports.
 */
export function isAnnotationLayer(layer: AnnotationFlag | undefined): boolean {
  return layer?.annotation === true;
}

/** The ids of the annotation layers in `layers`. */
export function annotationLayerIds(layers: readonly AnnotationFlag[] | undefined): Set<string> {
  const out = new Set<string>();
  for (const layer of layers ?? []) if (isAnnotationLayer(layer)) out.add(layer.id);
  return out;
}

/** Whether the node's own layer is an annotation layer. */
export function isAnnotationNode(
  scene: {
    readonly layers?: readonly AnnotationFlag[];
    readonly get: (id: NodeId) => { readonly layer: string } | undefined;
  },
  id: string,
): boolean {
  const layer = scene.get(asNodeId(id))?.layer;
  return layer !== undefined && isAnnotationLayer(scene.layers?.find((l) => l.id === layer));
}
