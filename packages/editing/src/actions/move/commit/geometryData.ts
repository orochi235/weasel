import type { NodeId, Op } from '@weasel-js/core';
import type { GeometryProjection, PoseDescriptor } from '@weasel-js/core/engine';
import { invert, multiply, rotate, scale, type Affine, type PoseLinear } from '@weasel-js/geom';
import { framedBounds, sameValue } from '@weasel-js/core';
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
    if (m === null || isIdentity(m)) continue;
    const op = coreOps.geometryData(projection, { id, data: node.data, pose: node.pose }, m, to, label);
    if (op) out.push(op);
  }
  return out;
}
