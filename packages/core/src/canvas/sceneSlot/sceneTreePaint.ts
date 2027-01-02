import { mat3, type Affine, type Path } from '@weasel-js/geom';
import type { DrawCommand, GroupDrawCommand } from '@weasel-js/renderer';
import type { clipCarrier, copyCarrier } from '../picking/planeClips';

/** A clip on the chain, or the transform of a copy a container draws (see `NodeBase.copiesFromPose`),
 *  with the layer whose world it is made in. */
export type ChainEntry = { path: Path; layer: string } | { copy: Affine; layer: string };

/** How the chain's entries reach the plane of the node they wrap. */
export interface Carriers { clip: ReturnType<typeof clipCarrier>; copy: ReturnType<typeof copyCarrier> }

/** Wrap `inner` in one nested group per chain entry, so the renderer intersects
 *  the clips and applies each copy's transform to everything inside it.
 *  Outermost group carries the ancestor-most entry. */
function wrapInChain(
  inner: GroupDrawCommand,
  chain: readonly ChainEntry[],
  toLayer: string,
  carry: Carriers,
): GroupDrawCommand {
  let node = inner;
  for (let i = chain.length - 1; i >= 0; i--) {
    const e = chain[i];
    node = 'copy' in e
      ? { kind: 'group', children: [node], transform: mat3.fromAffine(carry.copy(e.copy, e.layer, toLayer)) }
      : { kind: 'group', children: [node], clip: carry.clip(e.path, e.layer, toLayer) };
  }
  return node;
}

/** What wraps a node's paint: a group carrying its `pickId`, inside the chain of clips and copies above it. */
export function wrapperFor(
  pickId: number | undefined,
  chain: readonly ChainEntry[],
  layer: string,
  carry: Carriers,
): (cmds: DrawCommand[]) => DrawCommand {
  return (cmds) => {
    const inner: GroupDrawCommand = pickId === undefined
      ? { kind: 'group', children: cmds } : { kind: 'group', pickId, children: cmds };
    return chain.length > 0 ? wrapInChain(inner, chain, layer, carry) : inner;
  };
}

export function pushStandInCopies(
  bucket: DrawCommand[],
  copies: readonly Affine[],
  cmds: DrawCommand[],
  pickId: number | undefined,
  ancestorClips: readonly ChainEntry[],
  layer: string,
  carry: Carriers,
): void {
  if (cmds.length === 0) return;
  for (const copy of copies) bucket.push(wrapperFor(pickId, [...ancestorClips, { copy, layer }], layer, carry)(cmds));
}

export interface StandInCopy {
  copies: readonly Affine[];
  under?: DrawCommand;
  over?: DrawCommand;
}

export const NO_CHAIN: readonly ChainEntry[] = [];

/** Finish the paint pushed into `buckets` under each of `copies`, drawn once and shared: what a container's copies
 *  hold is the same wherever each puts it. `original` puts it where it was authored first. A copy is a copy of the clipped
 *  content, so its transform encloses the container's own clip and sits inside every clip above it. */
export function startCopies(
  buckets: ReadonlyMap<string, DrawCommand[]>,
  { copies, layer, ownClip, original, standIn }: { copies: readonly Affine[]; layer: string; ownClip: ChainEntry | null; original: boolean; standIn?: StandInCopy },
  ancestorClips: readonly ChainEntry[],
  carry: Carriers,
): () => void {
  const from = [...buckets.values()].map((bucket) => bucket.length);
  return () => {
    let i = 0;
    for (const [on, bucket] of buckets) {
      const drawn = bucket.splice(from[i++]!);
      const own = layer === on ? standIn : undefined;
      if (drawn.length === 0 && !own?.under && !own?.over) continue;
      const content: GroupDrawCommand | null = drawn.length === 0 ? null : { kind: 'group', children: drawn };
      const clipped = ownClip && content ? wrapInChain(content, [ownClip], on, carry) : content;
      if (original && clipped) bucket.push(wrapInChain(clipped, ancestorClips, on, carry));
      const children: DrawCommand[] = [];
      if (own?.under) children.push(own.under);
      if (clipped) children.push(clipped);
      if (own?.over) children.push(own.over);
      for (const copy of copies) {
        bucket.push(wrapInChain({ kind: 'group', children, transform: mat3.fromAffine(carry.copy(copy, layer, on)) }, ancestorClips, on, carry));
      }
    }
  };
}
