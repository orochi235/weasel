/**
 * Reading back a text node with a background, a clip, or a padding, which `svgLeafFromKit` writes as a group: its
 * box, its edge, then its text, the whole clipped where the node clips, under a group of its shadow where it casts
 * one.
 */
import { boundsOfPath, type Fill } from '@weasel-js/core';
import { parseColor } from '@weasel-js/paint';
import { poseFrameOf, uniformScaleOf } from '@weasel-js/geom';
import { edgeColor, type TextEdge, type TextShadow } from '@weasel-js/text-tools';
import type { SvgKitLeafData } from '../export/fromKit';
import type { SvgDraftPose } from '../unpack/draftPose';
import type { SvgGroupNode, SvgNode, SvgPathNode, SvgTextNode } from '../types';
import { svgLeafFromKit, textShadowFromKit } from '../export/kitLeaf';
import { boxOfPath, leafDraft, NO_INHERIT } from '../unpack/draftLeaf';
import { boxContentIn } from '../geometry/framedPath';
import { fillDataFromSvg } from '../unpack/draftPaint';
import { sceneMetaOf } from '../meta/sceneMeta';
import { frameOf } from '../meta/sceneMetaNode';
import { writtenAlike } from '../geometry/writtenAlike';
import { tagOf } from '../read/svgTag';

/** The attribute marking the `<g>` a text node with a background, a clip, or a padding is written as. */
export const TEXT_FRAME_ATTR = 'data-weasel-text-frame';

/** `{ textFrame: true }` where `el` is such a `<g>`, else `{}`. */
export function textFrameAttrOf(el: Element): { textFrame?: true } {
  return tagOf(el) === 'g' && el.getAttribute(TEXT_FRAME_ATTR) === 'true' ? { textFrame: true } : {};
}

/** A framed text group's parts, by where they sit. */
export interface FramedTextParts {
  /** The group holding the box, the edge and the text: the group itself, or the one after its shadow. */
  framed: SvgGroupNode;
  /** The group of the shadow's layers, ahead of `framed`. */
  shadow: SvgGroupNode | null;
  box: SvgPathNode;
  edge: SvgPathNode | null;
  text: SvgTextNode;
}

/** A framed text group as the one text it reads back as: its parts, and the edge and shadow its drawing gives
 *  where its scene metadata states none. */
export interface FramedTextReading {
  parts: FramedTextParts;
  edge?: TextEdge;
  shadow?: TextShadow;
}

/** `g`'s parts where they sit where `svgLeafFromKit` puts a text frame's, else `null`. Where they sit says nothing
 *  of what they draw: {@link framedTextReading} decides whether `g` reads back as one text. */
export function framedTextParts(g: SvgGroupNode): FramedTextParts | null {
  const [first, second] = g.children;
  const shadowed = g.children.length === 2 && first?.kind === 'group' && second?.kind === 'group' && !g.clip;
  const framed = shadowed ? second : g;
  const kids = framed.children;
  const box = kids[0];
  const text = kids.at(-1);
  const edge = kids.length === 3 ? kids[1]! : null;
  if (kids.length < 2 || kids.length > 3 || box?.kind !== 'path' || text?.kind !== 'text') return null;
  if (edge !== null && edge.kind !== 'path') return null;
  return { framed, shadow: shadowed ? first : null, box, edge, text };
}

/**
 * `g` as the one text it was written from, where writing that text back with `svgLeafFromKit` draws every part
 * `g` holds as `g` draws it; else `null`, and `g` reads as the group it now is, so whatever an editor added to or
 * changed in it is kept. The marked group itself may carry its own opacity, id, metadata, hiding, and animation,
 * which the text takes. The edge and shadow are the ones `g`'s scene metadata states, or else the ones its drawing
 * gives.
 */
export function framedTextReading(g: SvgGroupNode): FramedTextReading | null {
  const parts = framedTextParts(g);
  if (!parts || !isPlainPart(parts.text) || parts.text.meta !== undefined) return null;
  const { pose, data } = framedTextDraft(parts);
  const stated = frameOf(sceneMetaOf(g));
  const shadow = stated.shadow ?? (parts.shadow ? shadowOf(parts.shadow, pose) : undefined);
  const edges: (TextEdge | undefined)[] = stated.edge ? [stated.edge] : parts.edge ? edgesOf(parts.edge, data.background, pose) : [undefined];
  const { opacity: _o, id: _i, meta: _m, hidden: _h, animatedFrom: _a, textFrame: _t, ...read } = g;
  for (const edge of edges) {
    const full = { ...data, ...(edge ? { edge } : {}), ...(shadow ? { shadow } : {}) };
    const written = svgLeafFromKit(full, pose);
    const asRead = written?.kind === 'group' ? withText(written, parts.text) : null;
    if (asRead && parts.shadow && fadesEachLayer(parts.shadow)) asRead.children[0] = textShadowFromKit(full, pose, true);
    if (asRead && writtenAlike(asRead, read, parts.shadow !== null)) {
      return { parts, ...(edge && !stated.edge ? { edge } : {}), ...(shadow && !stated.shadow ? { shadow } : {}) };
    }
  }
  return null;
}

/** A part's own opacity, hiding, id, or animation, none of which the one text it reads back as has room for. */
const isPlainPart = (n: SvgNode): boolean =>
  n.opacity === undefined && !n.hidden && n.id === undefined && n.animatedFrom === undefined;

/** The written frame `w` with `text` in place of its own, where the two set out the same box; else `null`. The text
 *  is compared by where it lays out alone, since its draft is read from it. */
function withText(w: SvgGroupNode, text: SvgTextNode): SvgGroupNode | null {
  const { textFrame: _t, ...written } = w;
  const at = framedTextParts(written);
  if (!at) return null;
  const box = (t: SvgTextNode): SvgNode => ({
    kind: 'text', text: '', x: t.x, y: t.y, width: t.width, height: t.height, rotation: t.rotation, transform: t.transform,
  });
  if (!writtenAlike(box(at.text), box(text))) return null;
  const framed: SvgGroupNode = { ...at.framed, children: at.framed.children.map((c) => (c === at.text ? text : c)) };
  return at.framed === written ? framed : { ...written, children: written.children.map((c) => (c === at.framed ? framed : c)) };
}

/** Whether the shadow `group`'s layers each hold its alpha, as they were once written, rather than the group. */
const fadesEachLayer = (group: SvgGroupNode): boolean => {
  const layer = group.children.length > 1 ? group.children[0]! : null;
  const path = layer?.kind === 'group' ? layer.children[0] : null;
  return path?.kind === 'path' && path.fill.kind === 'solid' && path.fill.opacity !== undefined;
};

/** The shadow whose layers `svgLeafFromKit` draws as `group` holds them round the box at `pose`, read off its
 *  outermost layer and its alpha; `undefined` where `group` is not a stack of filled layers. */
function shadowOf(group: SvgGroupNode, pose: SvgDraftPose): TextShadow | undefined {
  const layers = group.children;
  const paths = layers.map((l) => (l.kind === 'group' && l.children.length === 1 && l.children[0]!.kind === 'path' ? l.children[0] as SvgPathNode : null));
  const first = paths[0];
  if (!first || paths.some((p) => p === null) || first.fill.kind !== 'solid') return undefined;
  const outer = boundsOfPath(boxContentIn(first, pose).path);
  const n = paths.length;
  const blur = n === 1 ? 0 : outer.width - pose.width;
  // Where each layer holds the alpha, layer i is drawn at 1 / (n - alpha·i), so the last one gives it to the places
  // its opacity is written.
  const alpha = n === 1 ? first.fill.opacity ?? 1
    : fadesEachLayer(group) ? (n - 1 / (layers[n - 1]!.opacity ?? 1)) / (n - 1) : group.opacity ?? 1;
  return { x: outer.x - pose.x + blur / 2, y: outer.y - pose.y + blur / 2, blur, alpha };
}

/** The edges `svgLeafFromKit` could have drawn as `edge` over `background` at `pose`: its width as written, and taken
 *  back through the pose's scale where that scaled it. */
function edgesOf(edge: SvgPathNode, background: Fill | null | undefined, pose: SvgDraftPose): TextEdge[] {
  const stroke = edge.stroke;
  if (!background || !stroke || stroke.paint.kind !== 'solid' || typeof stroke.width !== 'number') return [];
  const shade = shadeOf(background, stroke.paint.color);
  if (shade === null) return [];
  const frame = poseFrameOf(pose);
  const s = frame ? uniformScaleOf(frame) : 1;
  return [stroke.width, ...(s > 0 && Math.abs(s - 1) > 1e-9 ? [stroke.width / s] : [])].map((width) => ({ width, shade }));
}

/** The shade that mixes `background` to `color` as `edgeColor` does, or `null` where none does. */
function shadeOf(background: Fill, color: string): number | null {
  const lightness = (c: string): number | null => {
    try {
      const [r, g, b] = parseColor(c);
      return r + g + b;
    } catch {
      return null;
    }
  };
  const at = (s: number): string | null => edgeColor(background, s);
  const ends = [at(0), at(1)].map((c) => (c === null ? null : lightness(c)));
  const target = lightness(color);
  if (ends[0] == null || ends[1] == null || target === null) return null;
  const falling = ends[1] < ends[0];
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if ((lightness(at(mid)!)! > target) === falling) lo = mid;
    else hi = mid;
  }
  const want = color.toLowerCase();
  return [Math.round(lo * 1000) / 1000, lo, hi].find((s) => at(s)?.toLowerCase() === want) ?? null;
}

/**
 * One text leaf's draft from a framed group's parts, before any opacity fades it: the box's pose, its paint, if any, as
 * `background`, the text's inset as `padding`, and `overflow: 'clip'` where the group clips. The inset is the larger
 * of the two, since a padding past half the box's shorter side is clamped on that axis alone (`textBoxOf`).
 */
export function framedTextDraft(parts: FramedTextParts): { pose: SvgDraftPose; data: SvgKitLeafData } {
  const text = leafDraft(parts.text, NO_INHERIT);
  const content = boxContentIn(parts.box, text.pose);
  const box = boxOfPath(content.path);
  const fill = fillDataFromSvg(content.fill, box);
  const pose: SvgDraftPose = { ...text.pose, ...box };
  const padding = Math.max(0, text.pose.x - box.x, text.pose.y - box.y);
  return {
    pose,
    data: {
      ...text.data,
      ...(fill ? { background: { paint: fill } } : {}),
      ...(padding > 0 ? { padding } : {}),
      ...(parts.framed.clip ? { overflow: 'clip' as const } : {}),
    },
  };
}
