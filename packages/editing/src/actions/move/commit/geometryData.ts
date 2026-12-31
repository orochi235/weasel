import type { ArrangeArgs } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { Op } from '@weasel-js/history';
import type { GeometryProjection, PoseDescriptor } from '@weasel-js/core/engine';
import { invert, multiply, rotate, scale, type Affine, type PoseLinear } from '@weasel-js/geom';
import { framedBounds, sameValue } from '@weasel-js/core';
import { getOwn, isPlainObject } from '@weasel-js/registry';
import * as coreOps from '@weasel-js/core/ops';
import type { MoveSession } from '../session';

const UPRIGHT: PoseLinear = [1, 0, 0, 1];

/** The plane map taking a node stored at `from` to stored at `to`: about the box center, out of `from`'s turn and
 *  `transform`, scaled along the box's own axes by the change in size, into `to`'s, and moved by the change in center.
 *  `null` when `from` draws flat, which nothing maps back from. */
export function landingAffine(d: PoseDescriptor<unknown>, from: unknown, to: unknown): Affine | null {
  const a = framedBounds(from, d);
  const b = framedBounds(to, d);
  const { rotation: r0 = 0, transform: t0 = UPRIGHT } = a;
  const { rotation: r1 = 0, transform: t1 = UPRIGHT } = b;
  if (r0 === r1 && a.width === b.width && a.height === b.height && sameValue(t0, t1)) return [1, 0, 0, 1, b.x - a.x, b.y - a.y];
  const unbent = invert([...t0, 0, 0]);
  if (unbent === null) return null;
  // A box with no extent on an axis has nothing there to scale.
  const sized = scale(a.width === 0 ? 1 : b.width / a.width, a.height === 0 ? 1 : b.height / a.height);
  // R(r1) · T1 · S · T0⁻¹ · R(-r0)
  const [m11, m21, m12, m22] = [rotate(r1), [...t1, 0, 0] as Affine, sized, unbent, rotate(-r0)].reduce(multiply);
  const ax = a.x + a.width / 2;
  const ay = a.y + a.height / 2;
  return [m11, m21, m12, m22, b.x + b.width / 2 - (m11 * ax + m12 * ay), b.y + b.height / 2 - (m21 * ax + m22 * ay)];
}

const isIdentity = (m: Affine): boolean =>
  m[0] === 1 && m[1] === 0 && m[2] === 0 && m[3] === 1 && m[4] === 0 && m[5] === 0;

/** `node`'s data with the geometry it holds taken from its stored pose to `to`, or undefined where the projection
 *  leaves it alone. */
export function landedData(
  projection: GeometryProjection | undefined,
  d: PoseDescriptor<unknown>,
  node: { readonly id: string; readonly data?: unknown; readonly pose: unknown },
  to: unknown,
): unknown {
  if (!projection) return undefined;
  const m = landingAffine(d, node.pose, to);
  if (m === null || isIdentity(m)) return undefined;
  return projection.transform({ id: node.id, data: node.data, pose: node.pose }, m, { from: node.pose, to }) ?? undefined;
}

/** Whether `written`, the data a batch leaves a node with, still holds the geometry of its `original` data: every
 *  top-level field the projection changed, in `projected`, is as it was. */
function geometryKept(original: unknown, projected: unknown, written: unknown): boolean {
  if (!isPlainObject(original) || !isPlainObject(projected) || !isPlainObject(written)) return sameValue(original, written);
  return [...new Set([...Object.keys(original), ...Object.keys(projected)])]
    .every((k) => sameValue(getOwn(original, k), getOwn(projected, k)) || sameValue(getOwn(original, k), getOwn(written, k)));
}

/** The data-held geometry ops for each node `ops` moves and writes no geometry for: its geometry taken from its
 *  stored pose to the last pose `ops` give it, so every landing path updates data as the translate commit does. What
 *  else `ops` write in its data is kept. */
export function landingDataOps(session: Pick<MoveSession, 'scene' | 'descriptorOf' | 'geometryProjection'>, ops: readonly Op[], label: string): Op[] {
  const projection = session.geometryProjection;
  if (!projection) return [];
  const written = new Map<string, unknown>();
  const landed = new Map<string, unknown>();
  for (const op of ops) {
    if (op.name === 'arrange') for (const p of (op.args as ArrangeArgs).placed ?? []) landed.set(p.id, p.to);
    const a = op.args as { id?: string; to?: unknown } | undefined;
    if (a?.id === undefined) continue;
    if (op.name === 'setData') written.set(a.id, a.to);
    else if (op.name === 'transform') landed.set(a.id, a.to);
  }
  const out: Op[] = [];
  for (const [id, to] of landed) {
    const node = session.scene.get(id as NodeId);
    if (!node) continue;
    const m = landingAffine(session.descriptorOf(id as NodeId), node.pose, to);
    if (m === null || isIdentity(m)) continue;
    const { pose } = node;
    const data = written.has(id) ? written.get(id) : node.data;
    if (written.has(id)) {
      const projected = projection.transform({ id, data: node.data, pose }, m, { from: pose, to });
      if (projected == null || !geometryKept(node.data, projected, data)) continue;
    }
    const op = coreOps.geometryData(projection, { id, data, pose }, m, to, label);
    if (op) out.push(op);
  }
  return out;
}
