/** What the nodes above the start of a walk impose on it: their frame, their paint, their hiding, and their clips. */
import { definesFrame } from '@weasel-js/core';
import type { Path } from '@weasel-js/geom';
import type { SvgKitTree, SvgKitTreeNode } from './fromKit';
import { NO_UP_PAINT, paintBelow, type SvgKitInherited } from './kitInherits';
import type { SvgKitLeafData } from './kitLeaf';
import type { SvgKitPose } from './kitPaint';
import type { SvgNode } from '../types';

export type Compose = (parent: SvgKitPose, child: SvgKitPose) => SvgKitPose;

export interface WalkAbove {
  /** The world pose of the frame the node is stored in, null at the top or where poses do not compose. */
  frame: SvgKitPose | null;
  /** The paint it inherits. */
  paint: SvgKitInherited;
  /** Whether a node above hides it. */
  hidden: boolean;
  /** The clips it is under, outermost first. */
  clips: readonly Path[];
}

/** What is above a node whose parent is `parent`. `clipOf` answers a node's clip, its pose in the world. */
export function walkAbove<TId extends string>(
  tree: SvgKitTree<TId>, parent: TId | null, compose: Compose | undefined,
  clipOf: (id: TId, node: SvgKitTreeNode, frame: SvgKitPose | null) => Path | undefined,
): WalkAbove {
  const chain: [TId, SvgKitTreeNode][] = [];
  const seen = new Set<string>();
  for (let at = parent; at !== null && !seen.has(at);) {
    seen.add(at);
    const node = tree.get(at);
    if (!node) break;
    chain.unshift([at, node]);
    at = (node.parent ?? null) as TId | null;
  }
  let frame: SvgKitPose | null = null;
  let paint = NO_UP_PAINT;
  let hidden = false;
  const clips: Path[] = [];
  for (const [id, stored] of chain) {
    const node: SvgKitTreeNode = compose && frame ? { ...stored, pose: compose(frame, stored.pose) } : stored;
    const clip = clipOf(id, node, frame);
    if (clip) clips.push(clip);
    if (compose && definesFrame(node as { dependsOn?: unknown; derivePose?: unknown })) frame = node.pose;
    paint = paintBelow(node.data as SvgKitLeafData | null, paint);
    hidden ||= node.hidden === true;
  }
  return { frame, paint, hidden, clips };
}

/** `nodes`, which `above` is over, hidden and cut as it says. */
export function underAbove(nodes: SvgNode[], above: WalkAbove): SvgNode[] {
  if (nodes.length === 0) return nodes;
  const shown = above.hidden ? nodes.map((n) => ({ ...n, hidden: true })) : nodes;
  return above.clips.reduceRight<SvgNode[]>((children, clip) => [{ kind: 'group', children, clip }], shown);
}
