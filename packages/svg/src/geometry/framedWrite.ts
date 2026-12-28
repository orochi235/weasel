/**
 * A framed path (`SvgPathNode.frame`) as the writer draws it: its path, fill and stroke in the
 * frame's own coordinates, inside a group that carries the frame. Every pass that measures a stroke
 * along its path (dashes, trims, seated heads, outlines, bounds) then measures it where SVG draws
 * it, and the group is written as the element's own `transform` where the path is one element.
 */
import { withDecoration, writesSiblings } from '../write/decorateXml';
import { strokeGroupXml } from '../stroke/strokeOutlineSvg';
import { framedContentOf } from './framedPath';
import { formatMatrix } from './transform';
import type { SvgGroupNode, SvgNode, SvgPathNode } from '../types';

/** The group a framed path is written in, its one child the path in the frame. */
export type FrameGroup = SvgGroupNode & { transform: NonNullable<SvgGroupNode['transform']>; framesLeaf: true };

export const isFrameGroup = (n: SvgNode): n is FrameGroup => n.kind === 'group' && (n as Partial<FrameGroup>).framesLeaf === true;

/** `n` in a group carrying its frame, holding its own paints (a group's are not in the frame), or
 *  `n` as it is where it has no frame with an inverse. */
function inFrameGroup(n: SvgPathNode): SvgNode {
  const content = framedContentOf(n);
  if (!content || !n.frame) return n;
  const { frame, inherits: _inherits, ...rest } = n;
  const group: FrameGroup = { kind: 'group', transform: frame, framesLeaf: true, children: [{ ...rest, ...content }] };
  return group;
}

/** `nodes` with every framed path in a group carrying its frame. */
export function withFramesWrapped(nodes: readonly SvgNode[]): SvgNode[] {
  return nodes.map((n) => (n.kind === 'path' ? (n.frame ? inFrameGroup(n) : n)
    : n.kind === 'group' ? { ...n, children: withFramesWrapped(n.children) } : n));
}

/** The opening tag `xml` starts with. */
const FIRST = /^<[\w:]+(?:"[^"]*"|[^">])*>/;

/** `body`, a framed path's elements, under `group`'s frame: on the element itself where it is one with no
 *  transform of its own; on a stroke group, which reads back as the one path, where elements after the path draw its
 *  stroke; else in a `<g>` carrying it. */
export function frameGroupXml(group: FrameGroup, body: string): string {
  const m = formatMatrix(group.transform);
  if (!m) return body;
  if (writesSiblings(body)) return withDecoration(strokeGroupXml(null, body), { transform: m }, undefined);
  const first = FIRST.exec(body)?.[0];
  if (first && !/\stransform="/.test(first)) return withDecoration(body, { transform: m }, undefined);
  return `<g transform="${m}">${body}</g>`;
}
