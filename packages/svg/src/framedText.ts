/**
 * Reading back a text node with a background or a clip, which `svgLeafFromKit`
 * writes as a group: its box, its edge, then its text, the whole clipped where
 * the node clips, under a group of its shadow where it casts one.
 */
import type { Paint } from '@weasel-js/core';
import type { SvgKitLeafData } from './fromKit';
import type { SvgDraftBounds, SvgDraftPose } from './draftPose';
import type { SvgGroupNode, SvgNode, SvgPathNode, SvgTextNode } from './types';
import { isBareContent } from './groupBox';
import { tagOf } from './svgTag';

/** The attribute marking the `<g>` a text node with a background or a clip is written as. */
export const TEXT_FRAME_ATTR = 'data-weasel-text-frame';

/** `{ textFrame: true }` where `el` is such a `<g>`, else `{}`. */
export function textFrameAttrOf(el: Element): { textFrame?: true } {
  return tagOf(el) === 'g' && el.getAttribute(TEXT_FRAME_ATTR) === 'true' ? { textFrame: true } : {};
}

/** A framed text group's parts. */
export interface FramedTextParts {
  /** The group holding the box, the edge and the text: the group itself, or the one after its shadow. */
  framed: SvgGroupNode;
  box: SvgPathNode;
  edge: SvgPathNode | null;
  text: SvgTextNode;
}

/** `g`'s parts where it has exactly the shape `svgLeafFromKit` gives a text node with a background, else `null`:
 *  a `<g>` marked `textFrame` that something has since edited reads as the group it now is, so what was added to it
 *  is kept and what was set on its parts is applied. Only the marked group itself may carry its own opacity, id,
 *  metadata, or hiding, which the text it reads back as takes. */
export function framedTextParts(g: SvgGroupNode): FramedTextParts | null {
  const [first, second] = g.children;
  const shadowed = g.children.length === 2 && first?.kind === 'group' && second?.kind === 'group' && !g.clip;
  if (shadowed && !(isShadow(first) && isBareContent(second))) return null;
  const framed = shadowed ? second : g;
  const kids = framed.children;
  const box = kids[0];
  const text = kids.at(-1);
  const edge = kids.length === 3 ? kids[1] : null;
  if (kids.length < 2 || kids.length > 3 || box?.kind !== 'path' || text?.kind !== 'text') return null;
  if (edge !== null && !(edge?.kind === 'path' && isEdge(edge))) return null;
  if (![box, edge, text].every((part) => part === null || isPlainPart(part))) return null;
  return { framed, box, edge: edge ?? null, text };
}

/** What a frame's part may not carry of its own: each is drawn as the one node the group reads back as. */
const isPlainPart = (n: SvgNode): boolean =>
  n.opacity === undefined && !n.hidden && n.id === undefined && n.animatedFrom === undefined;

/** A frame's edge: a stroke, filling nothing. */
const isEdge = (n: SvgPathNode): boolean => n.stroke !== undefined && (n.fill === undefined || n.fill.kind === 'none');

/** A frame's shadow: a bare group of layers, each a group at an opacity holding one filled path and nothing else. */
const isShadow = (g: SvgGroupNode): boolean => isBareContent(g) && !g.clip && g.children.length > 0
  && g.children.every((layer) => layer.kind === 'group' && isBareContent(layer, ['opacity']) && !layer.clip
    && layer.children.length === 1 && isShadowPath(layer.children[0]!));

const isShadowPath = (n: SvgNode): boolean => n.kind === 'path' && isPlainPart(n)
  && (n.stroke === undefined || n.stroke.paint.kind === 'none') && n.fill.kind !== 'none';

/**
 * One text leaf's draft from a framed group's parts, the draft its text alone
 * lowers to, its box, and the box's paint: the box's pose, the paint, if any, as
 * `background`, the text's inset as `padding`, and `overflow: 'clip'` where
 * the group clips. The edge and the shadow are drawn shapes SVG has no word
 * for, so they are left to a reader of the document's own metadata.
 */
export function framedTextDraft(
  parts: FramedTextParts,
  text: { pose: SvgDraftPose; data: SvgKitLeafData },
  box: SvgDraftBounds,
  paint: Paint | null | undefined,
): { pose: SvgDraftPose; data: SvgKitLeafData } {
  const pose: SvgDraftPose = { ...text.pose, ...box };
  const padding = Math.max(0, Math.min(text.pose.x - box.x, text.pose.y - box.y));
  return {
    pose,
    data: {
      ...text.data,
      ...(paint ? { background: { paint } } : {}),
      ...(padding > 0 ? { padding } : {}),
      ...(parts.framed.clip ? { overflow: 'clip' as const } : {}),
    },
  };
}
