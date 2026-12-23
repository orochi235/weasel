import type { NodeId, Op } from '@weasel-js/core';
import type { GeometryProjection, PoseDescriptor } from '@weasel-js/core/engine';
import type { Affine } from '@weasel-js/geom';
import * as coreOps from '@weasel-js/core/ops';
import type { MoveSession } from '../session';

/** The plane map taking a node stored at `from` to stored at `to`: about the box center, scaled along the box's own
 *  axes by the change in size, turned by the change in rotation, and moved by the change in center. */
export function landingAffine(d: PoseDescriptor<unknown>, from: unknown, to: unknown): Affine {
  const a = d.getBounds(from);
  const b = d.getBounds(to);
  const r0 = d.getRotation?.(from) ?? 0;
  const r1 = d.getRotation?.(to) ?? 0;
  if (r0 === r1 && a.width === b.width && a.height === b.height) return [1, 0, 0, 1, b.x - a.x, b.y - a.y];
  // A box with no extent on an axis has nothing there to scale.
  const sx = a.width === 0 ? 1 : b.width / a.width;
  const sy = a.height === 0 ? 1 : b.height / a.height;
  const c0 = Math.cos(r0);
  const s0 = Math.sin(r0);
  const c1 = Math.cos(r1);
  const s1 = Math.sin(r1);
  // R(r1) · S · R(-r0)
  const m11 = c1 * sx * c0 + s1 * sy * s0;
  const m12 = c1 * sx * s0 - s1 * sy * c0;
  const m21 = s1 * sx * c0 - c1 * sy * s0;
  const m22 = s1 * sx * s0 + c1 * sy * c0;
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
  if (isIdentity(m)) return undefined;
  return projection.transform({ id: node.id, data: node.data, pose: node.pose }, m, { from: node.pose, to }) ?? undefined;
}

/** The data-held geometry ops for each node `ops` moves and writes no data for: its geometry taken from its
 *  stored pose to the last pose `ops` give it, so every landing path updates data as the translate commit does. */
export function landingDataOps(session: Pick<MoveSession, 'scene' | 'descriptorOf' | 'geometryProjection'>, ops: readonly Op[], label: string): Op[] {
  const projection = session.geometryProjection;
  if (!projection) return [];
  const written = new Set<string>();
  const landed = new Map<string, unknown>();
  for (const op of ops) {
    const a = op.args as { id?: string; to?: unknown } | undefined;
    if (a?.id === undefined) continue;
    if (op.name === 'setData') written.add(a.id);
    else if (op.name === 'transform') landed.set(a.id, a.to);
  }
  const out: Op[] = [];
  for (const [id, to] of landed) {
    const node = session.scene.get(id as NodeId);
    if (!node || written.has(id)) continue;
    const m = landingAffine(session.descriptorOf(id as NodeId), node.pose, to);
    if (isIdentity(m)) continue;
    const op = coreOps.geometryData(projection, { id, data: node.data, pose: node.pose }, m, to, label);
    if (op) out.push(op);
  }
  return out;
}
