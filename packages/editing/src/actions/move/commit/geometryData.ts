import type { NodeId, Op } from '@weasel-js/core';
import type { PoseDescriptor } from '@weasel-js/core/engine';
import type { Affine } from '@weasel-js/geom';
import * as coreOps from '@weasel-js/core/ops';
import type { MoveSession } from '../session';

/** The plane map taking a node stored at `from` to stored at `to`: about the box center, turned by the change in
 *  rotation and moved by the change in center. */
export function landingAffine(d: PoseDescriptor<unknown>, from: unknown, to: unknown): Affine {
  const a = d.getBounds(from);
  const b = d.getBounds(to);
  const turn = (d.getRotation?.(to) ?? 0) - (d.getRotation?.(from) ?? 0);
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const ax = a.x + a.width / 2;
  const ay = a.y + a.height / 2;
  return [cos, sin, 0 - sin, cos, b.x + b.width / 2 - (cos * ax - sin * ay), b.y + b.height / 2 - (sin * ax + cos * ay)];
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
    if (m[0] === 1 && m[1] === 0 && m[4] === 0 && m[5] === 0) continue;
    const op = coreOps.geometryData(projection, { id, data: node.data, pose: node.pose }, m, to, label);
    if (op) out.push(op);
  }
  return out;
}
