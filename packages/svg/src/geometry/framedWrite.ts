/**
 * A framed path (`SvgPathNode.frame`) as the writer draws it: its path, fill and stroke in the
 * frame's own coordinates, inside a group that carries the frame. Every pass that measures a stroke
 * along its path (dashes, trims, seated heads, outlines, bounds) then measures it where SVG draws
 * it, and the group is written as the element's own `transform` where the path is one element.
 */
import { deepEqual } from '@weasel-js/registry';
import { withDecoration, writesSiblings } from '../write/decorateXml';
import { strokeGroupXml } from '../stroke/strokeOutlineSvg';
import { framedContentOf } from './framedPath';
import { formatMatrix } from './transform';
import type { SvgGroupNode, SvgNode, SvgPaint, SvgPathNode, SvgStroke } from '../types';

/** The group a framed path is written in, its one child the path in the frame. */
export type FrameGroup = SvgGroupNode & { transform: NonNullable<SvgGroupNode['transform']>; framesLeaf: true };

export const isFrameGroup = (n: SvgNode): n is FrameGroup => n.kind === 'group' && (n as Partial<FrameGroup>).framesLeaf === true;

/** A path in its frame's coordinates. `ownStrokeAttrs` are the stroke attributes the frame gives another value than the
 *  group it inherits its stroke from: it states those, and takes the rest. */
export type FramedLeaf = SvgPathNode & { ownStrokeAttrs?: readonly string[] };

/** The stroke attributes that differ between `group`, a stroke in the document's coordinates, and `framed`. A dash or a
 *  marker may be measured in the stroke's width, so each is written again where that differs. */
function strokeAttrsApart(group: SvgStroke, framed: SvgStroke): string[] {
  const wide = !deepEqual(group.width, framed.width);
  const apart = (key: 'dash' | 'dashOffset' | 'markerStart' | 'markerMid' | 'markerEnd'): boolean =>
    (wide && framed[key] !== undefined) || !deepEqual(group[key], framed[key]);
  return [
    ...(wide ? ['stroke-width'] : []), ...(apart('dash') ? ['stroke-dasharray'] : []), ...(apart('dashOffset') ? ['stroke-dashoffset'] : []),
    ...(apart('markerStart') ? ['marker-start'] : []), ...(apart('markerMid') ? ['marker-mid'] : []), ...(apart('markerEnd') ? ['marker-end'] : []),
  ];
}

/** What `n` still takes from its group once its paints are `content`'s, in its frame: a paint the frame leaves as it is. */
function takenInFrame(n: SvgPathNode, content: Pick<SvgPathNode, 'fill' | 'stroke'>): Pick<FramedLeaf, 'inherits' | 'ownStrokeAttrs'> {
  const same = (a: SvgPaint, b: SvgPaint): boolean => a.kind !== 'gradient' || deepEqual(a, b);
  const fill = n.inherits?.fill === true && same(n.fill, content.fill);
  const stroke = n.inherits?.stroke === true && n.stroke !== undefined && content.stroke !== undefined && same(n.stroke.paint, content.stroke.paint);
  if (!fill && !stroke) return {};
  const apart = stroke ? strokeAttrsApart(n.stroke!, content.stroke!) : [];
  return {
    inherits: { ...(fill ? { fill: true } : {}), ...(stroke ? { stroke: true } : {}) },
    ...(apart.length > 0 ? { ownStrokeAttrs: apart } : {}),
  };
}

/** `n` in a group carrying its frame, holding what its group's paints are in the frame, or
 *  `n` as it is where it has no frame with an inverse. */
function inFrameGroup(n: SvgPathNode): SvgNode {
  const content = framedContentOf(n);
  if (!content || !n.frame) return n;
  const { frame, inherits: _inherits, ...rest } = n;
  const leaf: FramedLeaf = { ...rest, ...content, ...takenInFrame(n, content) };
  const group: FrameGroup = { kind: 'group', transform: frame, framesLeaf: true, children: [leaf] };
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
