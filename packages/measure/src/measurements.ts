import { createValueStore, type ValueStore } from '@weasel-js/registry';
import { nodeGates, type NodeGates, type Scene, shownLookup } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { measureCreated, measurementOf, type Measurement } from './measurement';

/** One value, readable and watchable — what a readout re-renders from. */
export type MeasureCell<T> = ValueStore<T>;

/**
 * Where a scene's measurements go, and the state around them that is not
 * the document's: which one is picked, and the one a measure drag is still
 * drawing. The measurements themselves are nodes on `layer`, an annotation
 * layer (`isAnnotationLayer`), so they save with the scene, undo with it,
 * and stay out of export and content picking.
 *
 * The pick sits beside the content selection rather than in it: picking a
 * measurement leaves the selection alone, so Move by can carry the selection
 * by the picked measurement.
 */
export interface Measurements {
  /** The annotation layer new measurements are added to. */
  readonly layer: string;
  /** The picked measurement's id. */
  readonly picked: MeasureCell<NodeId | null>;
  /** The measurement a measure drag is drawing, before it is added: in its layer's own plane, as the added one is. */
  readonly draft: MeasureCell<Measurement | null>;
  /** Whether the measure tool is active, which changes what a press on a
   *  measurement does: under it, only the picked one's ends take a drag, so a
   *  drag from anywhere else starts a new measurement. */
  readonly measuring: MeasureCell<boolean>;
  /** The angle step, in radians, Shift holds a measurement end to, drawn or edited: `useMeasureTool` writes its
   *  `angleStep` here, so an end dragged under any tool turns at the step it was drawn at. Undefined means 15°;
   *  a binding's own `angleStep` param comes before it. Absent on a hand-built `Measurements`, which edits at
   *  the binding's step or 15°. */
  readonly angleStep?: MeasureCell<number | undefined>;
}

/** The measurements on `layer`, none picked and none in progress. */
export function createMeasurements(options: { layer: string }): Measurements {
  return {
    layer: options.layer,
    picked: createValueStore<NodeId | null>(null),
    draft: createValueStore<Measurement | null>(null),
    measuring: createValueStore(false),
    angleStep: createValueStore<number | undefined>(undefined),
  };
}


/** The measurement nodes on `ms.layer`, in render order, the topmost last. */
export function measureIds(scene: Pick<Scene<unknown, string, unknown>, 'nodesOnLayer'>, ms: Pick<Measurements, 'layer'>): NodeId[] {
  return scene.nodesOnLayer(ms.layer).filter((n) => measurementOf(n) !== null).map((n) => n.id);
}

/** The measurements on `ms.layer` that are drawn, in render order: a hidden one (`nodeGates`) is left out. */
export function shownMeasureIds(
  scene: Pick<Scene<unknown, string, unknown>, 'nodesOnLayer' | 'get'> & Partial<Pick<Scene<unknown, string, unknown>, 'layers'>>,
  ms: Pick<Measurements, 'layer'>,
  gates: NodeGates = nodeGates(scene),
): NodeId[] {
  return measureIds(scene, ms).filter((id) => !gates.hidden(id));
}

/** Whether `id` is one of `ms`'s measurements: a measurement node on its layer. */
export function isMeasureOf(
  scene: Pick<Scene<unknown, string, unknown>, 'get'>,
  ms: Pick<Measurements, 'layer'>,
  id: NodeId,
): boolean {
  const node = scene.get(id);
  return node !== undefined && node.layer === ms.layer && measurementOf(node) !== null;
}

/** The measurement commands act on: the picked one while it is still one of
 *  `ms`'s, else the newest by `MeasureData.created`, the topmost where that
 *  does not tell two apart. A hidden one (`nodeGates`), which nothing draws, is
 *  passed over as the hit test passes over it. */
export function currentMeasureId(
  scene: Pick<Scene<unknown, string, unknown>, 'nodesOnLayer' | 'get'> & Partial<Pick<Scene<unknown, string, unknown>, 'layers'>>,
  ms: Pick<Measurements, 'layer' | 'picked'>,
): NodeId | null {
  const gates = nodeGates(scene);
  const picked = ms.picked.get();
  if (picked !== null && isMeasureOf(scene, ms, picked) && !gates.hidden(picked)) return picked;
  let newest: NodeId | null = null;
  let latest = -Infinity;
  for (const id of shownMeasureIds(scene, ms, gates)) {
    const created = measureCreated(scene.get(id));
    if (created >= latest) [newest, latest] = [id, created];
  }
  return newest;
}

/** The measurement a readout shows and its commands act on: the one a measure drag is drawing, which is not a node
 *  yet, or a saved one with its ends where they are shown, so mid-edit, where a drag publishes them as overrides. */
export type ShownMeasurement =
  | { readonly kind: 'draft'; readonly measurement: Measurement }
  | { readonly kind: 'node'; readonly id: NodeId; readonly measurement: Measurement };

/** The measurement shown now: `ms.draft` while a measure drag draws one, else the current measurement
 *  (`currentMeasureId`) as shown. Null with neither. */
export function shownMeasurement(
  scene: Pick<Scene<unknown, string, unknown>, 'nodesOnLayer' | 'get' | 'overrides'> & Partial<Pick<Scene<unknown, string, unknown>, 'layers'>>,
  ms: Pick<Measurements, 'layer' | 'picked' | 'draft'>,
): ShownMeasurement | null {
  const draft = ms.draft.get();
  if (draft) return { kind: 'draft', measurement: draft };
  const id = currentMeasureId(scene, ms);
  const measurement = id === null ? null : measurementOf(shownLookup(scene).get(id));
  return id !== null && measurement ? { kind: 'node', id, measurement } : null;
}
