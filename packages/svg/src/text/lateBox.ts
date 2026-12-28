/** The box of a painter's text that states none, measured again once the faces it is set in have loaded. */
import type { SvgNode, SvgTextNode } from '../types';

type LateBox = Pick<SvgTextNode, 'x' | 'width' | 'height'>;

/** By a node's runs, which a copy of the node keeps. */
const boxes = new WeakMap<object, () => LateBox>();

/** `node`, its box answered by `box` when {@link withBoxesMeasured} asks. */
export function measuredLate(node: SvgTextNode, box: () => LateBox): SvgTextNode {
  if (node.runs) boxes.set(node.runs, box);
  return node;
}

/** `to`, runs made from `from`, measured as `from` is. */
export function carryLateBox<T extends object>(from: object, to: T): T {
  const box = boxes.get(from);
  if (box) boxes.set(to, box);
  return to;
}

/** `nodes` with each such text's box as its faces measure it now. */
export function withBoxesMeasured(nodes: readonly SvgNode[]): SvgNode[] {
  return nodes.map((n) => {
    if (n.kind === 'group') return { ...n, children: withBoxesMeasured(n.children) };
    const box = n.kind === 'text' && n.runs ? boxes.get(n.runs) : undefined;
    return box ? { ...n, ...box() } as SvgNode : n;
  });
}
