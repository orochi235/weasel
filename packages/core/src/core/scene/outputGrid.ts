/**
 * Keeping a scene's nodes on its output grid: the edit pass that runs a
 * {@link QuantizeRule}'s `stored` half on every committed write, the same rule
 * over a document being built, a preview pose, and the walk's `drawn` pose.
 */
import type { OutputGrid } from '@weasel-js/geom';
import type { ResizeAnchor } from '@weasel-js/routing';
import { deepEqual, isDev } from '@weasel-js/registry';
import { createSetDataOp } from 'core/ops/setData';
import { createSetPoseOp } from 'core/ops/setPose';
import type { Op } from 'core/ops/types';
import type { SceneEditPass } from './editPass';
import { isNodeLocked, type GatedLayer, type GatedNode } from './nodeGates';
import type { AddNodeSpec, NodeId, RectPose, Scene } from './types';
import type { QuantizeRule } from './useSceneOptions';

/** The `scene.doc` key holding the document's {@link OutputGrid}. Absent,
 *  nothing quantizes. Setting it is an undoable edit, and the stored values
 *  re-snap inside it. */
export const OUTPUT_GRID_KEY = 'kit:outputGrid';

/** Where {@link quantizePass} runs: after every other pass, on what they wrote. */
export const QUANTIZE_PASS_ORDER = Number.POSITIVE_INFINITY;

type Quantized<TData, TPose> = { data: TData; pose: TPose };
type SceneLike<TData, TPose> = Pick<Scene<TData, string, TPose>, 'doc' | 'quantize'>;

/** The output grid `scene`'s document holds, if any. */
export function outputGridOf(scene: Pick<Scene<unknown, string, unknown>, 'doc'>): OutputGrid | undefined {
  return scene.doc.get<OutputGrid>(OUTPUT_GRID_KEY);
}

/** `node` with `rule`'s stored values laid over it, or `null` when they change nothing. */
function storedOf<TData, TPose>(
  rule: QuantizeRule<TData, TPose>,
  node: Quantized<TData, TPose>,
  grid: OutputGrid,
  anchor?: ResizeAnchor,
): Quantized<TData, TPose> | null {
  const next = applied(rule, node, grid, anchor);
  if (next && isDev() && applied(rule, next, grid, anchor) !== null) {
    console.warn('quantize: `stored` is not idempotent: run on its own output it changes it again', { node, next });
  }
  return next;
}

function storedForWrite<TData, TPose>(
  rule: QuantizeRule<TData, TPose>,
  node: Quantized<TData, TPose>,
  grid: OutputGrid,
  locked: boolean,
  anchor?: ResizeAnchor,
): Quantized<TData, TPose> | null {
  return locked ? null : storedOf(rule, node, grid, anchor);
}

function applied<TData, TPose>(
  rule: QuantizeRule<TData, TPose>,
  node: Quantized<TData, TPose>,
  grid: OutputGrid,
  anchor?: ResizeAnchor,
): Quantized<TData, TPose> | null {
  const r = rule.stored?.(node, grid, anchor);
  if (!r) return null;
  const pose = r.pose !== undefined && !deepEqual(r.pose, node.pose) ? r.pose : node.pose;
  const data = Object.hasOwn(r, 'data') && !deepEqual(r.data, node.data) ? r.data as TData : node.data;
  return pose === node.pose && data === node.data ? null : { pose, data };
}

/** The edit pass a scene with a quantize rule installs: `stored` over every
 *  node an edit added, posed or changed the data of, and over every node when
 *  the edit set the grid, less the locked ones. Clearing the grid changes nothing. */
export function quantizePass<TData, TPose>(
  scene: Scene<TData, string, TPose>,
  rule: QuantizeRule<TData, TPose>,
): SceneEditPass {
  return (summary) => {
    const grid = outputGridOf(scene);
    if (!grid || !rule.stored) return null;
    const ids: Iterable<NodeId> = summary.docChanged.has(OUTPUT_GRID_KEY)
      ? scene.nodes.keys()
      : new Set([...summary.added, ...summary.posed, ...summary.dataChanged]);
    const ops: Op[] = [];
    for (const id of ids) {
      const node = scene.get(id);
      if (!node) continue;
      const next = storedForWrite(rule, node, grid, scene.isLocked(id), summary.poseAnchors.get(id));
      if (!next) continue;
      if (next.pose !== node.pose) ops.push(createSetPoseOp({ id, from: node.pose, to: next.pose, coalesceKey: `quantize:${id}` }));
      if (next.data !== node.data) ops.push(createSetDataOp({ id, from: node.data, to: next.data }));
    }
    return ops.length > 0 ? ops : null;
  };
}

/** Install {@link quantizePass} on `scene` when it has a rule, and answer the
 *  nodes it is built with, `initial`, on the grid its document values `doc` hold. */
export function installQuantize<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  rule: QuantizeRule<TData, TPose> | undefined,
  initial: readonly AddNodeSpec<TData, TLayer, TPose>[] | undefined,
  doc: Readonly<Record<string, unknown>> | undefined,
): readonly AddNodeSpec<TData, TLayer, TPose>[] | undefined {
  if (rule) scene.addEditPass(quantizePass(scene, rule), { order: QUANTIZE_PASS_ORDER });
  return quantizedSpecs(initial, rule, doc, scene.layers);
}

/** `specs` with `stored` run over each, for a document being constructed or
 *  loaded with the document values `doc` on `layers`. A spec locked as
 *  `Scene.isLocked` reads it (by its own flag, an ancestor's, or its layer's)
 *  keeps what it holds, as the edit pass leaves a locked node. */
export function quantizedSpecs<T extends readonly AddNodeSpec<TData, TLayer, TPose>[] | undefined, TData, TLayer extends string, TPose>(
  specs: T,
  rule: QuantizeRule<TData, TPose> | undefined,
  doc: Readonly<Record<string, unknown>> | undefined,
  layers: readonly GatedLayer[],
): T {
  const grid = doc?.[OUTPUT_GRID_KEY] as OutputGrid | undefined;
  if (!specs || !rule?.stored || !grid) return specs;
  // An id-less spec is no one's parent, so a key no id can be stands for it.
  const keys = specs.map((spec, i) => spec.id ?? `\u0000${i}`);
  const byKey = new Map<string, GatedNode>(keys.map((key, i) => [key, specs[i] as GatedNode]));
  const source = { layers, get: (id: NodeId) => byKey.get(id) };
  return specs.map((spec, i) => {
    if (isNodeLocked(source, keys[i] as NodeId)) return spec;
    const next = storedOf(rule, spec, grid);
    return next ? { ...spec, pose: next.pose, data: next.data } : spec;
  }) as unknown as T;
}

export interface QuantizePreviewScene<TPose> extends Partial<Pick<Scene<unknown, string, TPose>, 'doc' | 'quantize' | 'isLocked'>> {
  get(id: NodeId): { data?: unknown; pose: TPose } | undefined;
}

/** The changes the stored rule will make to a held node's proposed pose and data. */
export function quantizedHeldPreview<TPose>(
  scene: QuantizePreviewScene<TPose>,
  id: NodeId,
  pose: TPose,
  anchor?: ResizeAnchor,
): Quantized<unknown, TPose> | null {
  const rule = scene.quantize;
  const grid = rule?.stored && scene.doc ? outputGridOf({ doc: scene.doc }) : undefined;
  if (!rule || !grid) return null;
  const node = scene.get(id);
  return node ? storedForWrite(rule, { data: node.data, pose }, grid, scene.isLocked?.(id) ?? false, anchor) : null;
}

/** `pose`, a live preview of node `id`, as `stored` would commit it, so the
 *  release lands where the preview showed. `anchor` is the side a resize holds. */
export function quantizedPreview<TPose>(
  scene: QuantizePreviewScene<TPose>, id: NodeId, pose: TPose, anchor?: ResizeAnchor,
): TPose {
  const next = quantizedHeldPreview(scene, id, pose, anchor);
  return next ? next.pose : pose;
}

/** `node`'s pose as `stored` would commit it, for a node the scene does not
 *  hold yet: an insert's, while it is dragged out. */
export function quantizedNodePose<TData, TPose>(
  scene: Pick<Scene<TData, string, TPose>, 'doc' | 'quantize'>,
  node: Quantized<TData, TPose>,
  anchor?: ResizeAnchor,
): TPose {
  return quantizedShape(scene, node, anchor).pose;
}

/** `node` as its quantize rule would commit it. `anchor` is the side a resize holds. */
export function quantizedShape<TData, TPose>(
  scene: Pick<Scene<TData, string, TPose>, 'doc' | 'quantize'>,
  node: Quantized<TData, TPose>,
  anchor?: ResizeAnchor,
): Quantized<TData, TPose> {
  return quantizedWritableShape(scene, node, false, anchor);
}

/** The stored values of a speculative write, with the lock read in its staged tree. */
export function quantizedWritableShape<TData, TPose>(
  scene: Pick<Scene<TData, string, TPose>, 'doc' | 'quantize'>,
  node: Quantized<TData, TPose>,
  locked: boolean,
  anchor?: ResizeAnchor,
): Quantized<TData, TPose> {
  const rule = scene.quantize;
  const grid = rule?.stored ? outputGridOf(scene) : undefined;
  if (!rule || !grid) return node;
  return storedForWrite(rule, node, grid, locked, anchor) ?? node;
}

/** Where the scene walk draws a node: `drawn`'s pose for its world pose, when
 *  the scene has a rule with a `drawn` half; `undefined` when nothing moves. */
export function drawnPoseOf<TData, TPose>(
  scene: SceneLike<TData, TPose>,
): ((node: { data: TData }, pose: TPose) => TPose) | undefined {
  const rule = scene.quantize;
  if (!rule?.drawn) return undefined;
  return (node, pose) => {
    const grid = outputGridOf(scene);
    return grid ? rule.drawn?.({ data: node.data, pose }, grid) ?? pose : pose;
  };
}

/** `pose` at `width` × `height`, holding the sides `anchor` names: `max` keeps
 *  the right (or bottom) edge, as a drag from the left (or top) handle does,
 *  and anything else the left (or top). Absent, the top-left holds. */
export function quantizeSize<TPose extends RectPose>(
  pose: TPose,
  width: number,
  height: number,
  anchor?: ResizeAnchor,
): TPose {
  return {
    ...pose,
    x: anchor?.x === 'max' ? pose.x + pose.width - width : pose.x,
    y: anchor?.y === 'max' ? pose.y + pose.height - height : pose.y,
    width,
    height,
  };
}
