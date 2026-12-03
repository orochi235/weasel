/**
 * One SVG leaf as a draft's pose and kit-painter data, and the pieces of a group a draft walk paints from:
 * its paint, its box, and the leaf a boolean group with an empty result draws.
 */
import type { SvgGroupNode, SvgNode, SvgPathNode } from './types';
import { mapFillPaint } from './fillPaint';
import type { SvgKitLeafData } from './fromKit';
import { fadeFill, fadeRun, fadeStroke } from './fadePaint';
import { boundsOfPath, INHERIT, type ImageNodeData, type Path } from '@weasel-js/core';
import { DEFAULT_TEXT_FILL } from '@weasel-js/text';
import { fillDataFromSvg, fillInBoxFrame, runInBoxFrame, strokeDataFromSvg, strokeInBoxFrame } from './draftPaint';
import type { SvgDraftBounds, SvgDraftPose } from './draftPose';
import type { FadeWalk } from './draftFades';
import { nodeMarksOf } from './sceneMetaNode';
import { sceneMetaOf } from './sceneMeta';
import { sceneLeafData } from './draftSceneMeta';
import type { SvgLeafNode, SvgNodesToKitDraftsOptions, SvgSceneDraft } from './unpack';

export const NO_INHERIT = { fill: false, stroke: false };

/** What drafts one leaf into `drafts`, answering the pose it was drafted with, or null where `options.leaf`
 *  leaves it out. The leaf's data carries what the scene vocabulary on `source` says. */
export function leafPusher<TData>(
  drafts: SvgSceneDraft<TData>[], nextId: (source: SvgNode) => string, options: SvgNodesToKitDraftsOptions<TData>, fades: FadeWalk,
) {
  return (source: SvgLeafNode, parentId: string | null, pose: SvgDraftPose, data: SvgKitLeafData, unfaded?: () => SvgKitLeafData): SvgDraftPose | null => {
    const id = nextId(source);
    const attrs = sceneMetaOf(source);
    const read = sceneLeafData(data, attrs);
    const out = options.leaf ? options.leaf(id, { pose, data: read }, source) : (read as TData);
    if (out === null) return null;
    const fade = unfaded && fades.fadeOf(source, unfaded);
    drafts.push({
      kind: 'mark', id, parentId, pose, data: out, ...(source.hidden ? { hidden: true } : {}),
      ...(source.id !== undefined ? { source: source.id } : {}), ...(fade ? { fade } : {}),
      ...(source.animatedFrom ? { animatedFrom: source.animatedFrom } : {}),
      ...(nodeMarksOf(attrs).locked ? { locked: true } : {}),
    });
    return pose;
  };
}

/** A leaf's draft pose and its kit-painter data. `takes` says which paints it
 *  takes from its container as `'inherit'`; `k` is the opacity it is faded by. */
export function leafDraft(n: SvgLeafNode, takes: { fill: boolean; stroke: boolean }, k: number): { pose: SvgDraftPose; data: SvgKitLeafData } {
  if (n.kind === 'text') {
    const pose: SvgDraftPose = {
      x: n.x, y: n.y, width: n.width, height: n.height,
    };
    if (n.rotation) pose.rotation = n.rotation;
    if (n.transform) pose.transform = n.transform;
    const box: SvgDraftBounds = {
      x: pose.x, y: pose.y, width: pose.width, height: pose.height,
    };
    // Absent is SVG's initial black, which a kit text node has to state.
    const fill = n.fill === undefined ? DEFAULT_TEXT_FILL : n.fill;
    return { pose, data: {
      text: n.text,
      ...(n.style ? { style: n.style } : {}),
      ...(n.verticalAlign ? { verticalAlign: n.verticalAlign } : {}),
      ...(n.runs ? { runs: n.runs.map((r) => fadeRun(runInBoxFrame(r, box), k)) } : {}),
      // `null` is the document saying `fill="none"`.
      ...(takes.fill ? { fill: INHERIT } : { fill: fill && mapFillPaint(fill, (p) => fadeFill(fillInBoxFrame(p, box), k)) }),
      ...(takes.stroke ? { stroke: INHERIT }
        : n.stroke !== undefined ? { stroke: fadeStroke(strokeInBoxFrame(n.stroke, box), k) } : {}),
    } };
  }

  if (n.kind === 'image') {
    const pose: SvgDraftPose = { x: n.x, y: n.y, width: n.width, height: n.height };
    if (n.rotation) pose.rotation = n.rotation;
    if (n.transform) pose.transform = n.transform;
    return { pose, data: {
      image: {
        src: n.href,
        ...(k !== 1 ? { opacity: k } : {}),
        ...(n.source ? { source: { ...n.source } } : {}),
        ...(n.flipX ? { flipX: true } : {}),
        ...(n.flipY ? { flipY: true } : {}),
      } satisfies ImageNodeData['image'],
    } };
  }

  const b = boxOfPath(n.path);
  const pose: SvgDraftPose = { x: b.x, y: b.y, width: b.width, height: b.height };
  if (n.rotation) pose.rotation = n.rotation;
  const fill = fillDataFromSvg(n.fill, b);
  const strokeFromSvg = strokeDataFromSvg(n.stroke, b);
  return { pose, data: {
    path: n.path,
    ...(takes.fill ? { fill: INHERIT } : fill !== undefined ? { fill: fill && { paint: fadeFill(fill, k) } } : {}),
    ...(takes.stroke ? { stroke: INHERIT }
      : strokeFromSvg !== undefined ? { stroke: fadeStroke(strokeFromSvg, k) } : {}),
  } };
}

/** A claimed `<g>` with a clip of its own, as a group clipping it: the clip
 *  reaches the mark's own element too, which a mark's own clip does not. */
export function clippingGroup(n: SvgGroupNode): SvgGroupNode {
  const { clip, ...unclipped } = n;
  return {
    kind: 'group', clip, children: [unclipped],
    ...(n.fill ? { fill: n.fill } : {}), ...(n.stroke ? { stroke: n.stroke } : {}), ...(n.inherits ? { inherits: n.inherits } : {}),
  };
}

/** A group's paint as its container's `data`, which its children's `'inherit'` reads. */
export function containerPaint(
  n: SvgGroupNode, takes: { fill: boolean; stroke: boolean }, box: SvgDraftBounds, k: number,
): SvgKitLeafData {
  const fill = fillDataFromSvg(n.fill, box);
  const stroke = strokeDataFromSvg(n.stroke, box);
  return {
    ...(takes.fill ? { fill: INHERIT } : fill ? { fill: { paint: fadeFill(fill, k) } } : {}),
    ...(takes.stroke ? { stroke: INHERIT } : stroke ? { stroke: fadeStroke(stroke, k) } : {}),
  };
}

/** A painted group's box as its `background` and `border`. */
export function boxPaint(box: SvgPathNode, at: SvgDraftBounds, k: number): SvgKitLeafData {
  const fill = fillDataFromSvg(box.fill, at);
  const stroke = strokeDataFromSvg(box.stroke, at);
  return { ...(fill ? { background: { paint: fadeFill(fill, k) } } : {}), ...(stroke ? { border: fadeStroke(stroke, k) } : {}) };
}

/** The leaf a boolean group `n` draws when its result is empty: no outline, in `n`'s paint. */
export function emptyResultOf(n: SvgGroupNode): SvgLeafNode {
  const path: Path = { kind: 'polygon', commands: new Uint8Array(0), coords: new Float32Array(0), fillRule: 'nonzero' };
  return {
    kind: 'path', path, fill: n.fill ?? { kind: 'none' },
    ...(n.stroke ? { stroke: n.stroke } : {}), ...(n.inherits ? { inherits: n.inherits } : {}),
  };
}

export function boxOfPath(path: Path): SvgDraftBounds {
  const b = boundsOfPath(path);
  return { x: b.x, y: b.y, width: b.width, height: b.height };
}
