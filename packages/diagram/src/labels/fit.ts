/**
 * A label's box follows its text: an edit that changes a label's data sizes
 * it to the text it now holds, so what it covers and what covers it are
 * measured from the words drawn, not the empty box it was added with.
 */
import { type SceneEditSummary, type AnyScene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { Op } from '@weasel-js/history';
import { appearanceLocked } from '../appearanceOwner';
import type { MeasureRowText, RowTextStyle } from '../body';
import { DEFAULT_FONT, labelSize, labelStyleOf } from '../edgeLabel';
import { diagramLabelOf } from '../labelTrait';
import { offPageTagSize } from '../offPage/tag';
import { offPageTagOf } from '../offPage/trait';
import * as coreOps from '@weasel-js/core/ops';

type Size = { width: number; height: number };

const isRect = (pose: unknown): pose is Size & { x: number; y: number } =>
  typeof pose === 'object' && pose !== null && typeof (pose as Size).width === 'number' && typeof (pose as Size).height === 'number';

/** The size a connector's label or off-page tag takes for the text it holds now, or `null` where it has that size
 *  already, or for any other node. A pose without a width and a height is left alone. */
export function connectorTextSize(node: { data: unknown; pose: unknown }, measure?: MeasureRowText): Size | null {
  const tag = offPageTagOf(node) !== null;
  if ((!tag && diagramLabelOf(node) === null) || !isRect(node.pose)) return null;
  const { text, style = labelStyleOf(DEFAULT_FONT), padding } = node.data as { text?: unknown; style?: RowTextStyle; padding?: number };
  if (typeof text !== 'string') return null;
  const size = tag
    ? offPageTagSize(text, { style, ...(padding !== undefined ? { padding } : {}), ...(measure ? { measure } : {}) })
    : labelSize(text, style, measure);
  return Math.abs(size.width - node.pose.width) < 1e-6 && Math.abs(size.height - node.pose.height) < 1e-6 ? null : size;
}

/** The size `id` takes for its text, or `null` where it has that size already, is no label or tag, is missing, or is
 *  locked: a locked node keeps the box it has, so its neighbors dodge that one. */
function fitSizeOf(scene: AnyScene, id: string, measure?: MeasureRowText): Size | null {
  const node = scene.get(id as NodeId);
  if (node === undefined || appearanceLocked(scene, node)) return null;
  return connectorTextSize(node, measure);
}

/** The pose writes sizing each label whose data `summary`'s edit changed to its
 *  text, and the size each now takes, by id. A locked label is left out of both. */
export function labelFitOps(
  scene: AnyScene,
  summary: SceneEditSummary,
  measure?: MeasureRowText,
): { ops: Op[]; sizes: Map<string, Size> } {
  const ops: Op[] = [];
  const sizes = new Map<string, Size>();
  for (const id of summary.dataChanged) {
    const node = scene.get(id as NodeId);
    if (node === undefined || diagramLabelOf(node) === null) continue;
    const size = fitSizeOf(scene, id, measure);
    if (size === null) continue;
    sizes.set(id, size);
    ops.push(coreOps.setPose({ id, from: node.pose, to: { ...(node.pose as object), ...size }, label: 'Fit label' }));
  }
  return { ops, sizes };
}

/** Sizes each label and off-page tag among `ids` to its text, less the locked ones. Writes the scene: call it in
 *  the batch that changed the text. */
export function fitConnectorText(scene: AnyScene, ids: Iterable<string>, measure?: MeasureRowText): void {
  for (const id of ids) {
    const size = fitSizeOf(scene, id, measure);
    if (size !== null) scene.setPose(id as NodeId, { ...(scene.get(id as NodeId)!.pose as object), ...size } as never);
  }
}
