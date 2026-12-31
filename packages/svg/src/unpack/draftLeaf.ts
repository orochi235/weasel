/**
 * One SVG leaf as a draft's pose and kit-painter data, and the pieces of a group a draft walk paints from:
 * its paint, its box, and the leaf a boolean group with an empty result draws.
 */
import type { SvgGroupNode, SvgNode, SvgPathNode, SvgTextNode } from '../types';
import type { SvgKitLeafData } from '../export/fromKit';
import { fadeDataBy } from '../paint/fadePaint';
import { boundsOfPath, poseFrameOf, type Path } from '@weasel-js/geom';
import { INHERIT, type Paint } from '@weasel-js/paint';
import type { ImageNodeData } from '@weasel-js/renderer';
import { INITIAL_TEXT_FILL } from '../paint/readPaint';
import { fillDataFromSvg, fillInBoxFrame, strokeDataFromSvg } from './draftPaint';
import type { SvgDraftBounds, SvgDraftPose } from './draftPose';
import { boxContentIn, storedFramedOf } from '../geometry/framedPath';
import { documentPaintThrough, holdsStill } from '../geometry/paintThroughMatrix';
import { mapTextPaints } from '../geometry/textPaints';
import { multiply } from '../geometry/transform';
import type { FadeWalk } from './draftFades';
import { nodeMarksOf } from '../meta/sceneMetaNode';
import { fieldsOf } from '../meta/sceneMetaFields';
import { sceneMetaOf } from '../meta/sceneMeta';
import { sceneLeafData } from './draftSceneMeta';
import type { SvgLeafNode, SvgNodesToKitDraftsOptions, SvgSceneDraft } from './unpack';

/** What is said of an image drawn with hard pixels, which a kit image node cannot ask for. */
export const SAMPLING_LOST = 'an image shown with hard pixels opens smoothed; a kit image has no sampling of its own';

export const NO_INHERIT = { fill: false, stroke: false };

/** What drafts one leaf into `drafts` from its pose and unfaded data, which `draft` makes, faded by `k`; answering the pose it was drafted with, or null where `options.leaf`
 *  leaves it out. The leaf's data carries what the scene vocabulary on `source` says. */
export function leafPusher<TData>(
  drafts: SvgSceneDraft<TData>[], nextId: (source: SvgNode) => string, options: SvgNodesToKitDraftsOptions<TData>, fades: FadeWalk,
) {
  let saidSampling = false;
  return (source: SvgLeafNode, parentId: string | null, draft: () => { pose: SvgDraftPose; data: SvgKitLeafData }, k: number): SvgDraftPose | null => {
    const id = nextId(source);
    const { pose, data } = draft();
    const attrs = sceneMetaOf(source);
    const read = fadeDataBy(sceneLeafData(data, attrs), k);
    const out = options.leaf ? options.leaf(id, { pose, data: read }, source) : (read as TData);
    if (out === null) return null;
    if (!saidSampling && source.kind === 'image' && source.sampling === 'nearest') {
      saidSampling = true;
      options.onWarn?.(SAMPLING_LOST);
    }
    const fade = fades.fadeOf(source, () => sceneLeafData(draft().data, attrs));
    drafts.push({
      kind: 'mark', id, parentId, pose, data: out, ...(source.hidden ? { hidden: true } : {}),
      ...(source.id !== undefined ? { source: source.id } : {}), ...(fade ? { fade } : {}),
      ...(source.animatedFrom ? { animatedFrom: source.animatedFrom } : {}),
      ...(source.kind === 'path' && source.unbaked ? { unbaked: source.unbaked } : {}),
      ...(source.kind !== 'path' && source.unbaked ? { unbakedPose: source.unbaked } : {}),
      ...(nodeMarksOf(attrs).locked ? { locked: true } : {}), ...fieldsOf(attrs),
    });
    return pose;
  };
}

/** How a draft holds a paint of text `n`, whose box is `box`: a held gradient (`SvgTextNode.held`) in the document's
 *  coordinates, and any other placed in coordinates by fractions of the box. */
function textPaintIn(n: SvgTextNode, box: SvgDraftBounds): (p: Paint) => Paint {
  if (!n.held) return (p) => fillInBoxFrame(p, box);
  const frame = poseFrameOf(n);
  const drawn = frame ? multiply(frame, n.held) : n.held;
  // Within the rounding of the matrices a file writes, the text draws the gradient where it was held.
  const still = [1, 0, 0, 1, 0, 0].every((v, i) => Math.abs(v - drawn[i]!) < (i < 4 ? 1e-4 : 1e-2));
  return (p) => {
    if (holdsStill(p)) return still ? p : documentPaintThrough(p, drawn);
    return fillInBoxFrame('units' in p && p.units === 'local' ? { ...p, units: 'world' } as Paint : p, box);
  };
}

function boxLeafPose(n: SvgTextNode | Extract<SvgNode, { kind: 'image' }>): SvgDraftPose {
  return {
    x: n.x, y: n.y, width: n.width, height: n.height,
    ...(n.rotation ? { rotation: n.rotation } : {}), ...(n.transform ? { transform: n.transform } : {}),
  };
}

function pathPlacement(n: SvgPathNode) {
  const framed = storedFramedOf(n);
  const own = framed ?? n;
  const pose: SvgDraftPose = boxOfPath(own.path);
  if (framed) {
    if (Math.abs(framed.rotation) > 1e-12) pose.rotation = framed.rotation;
    pose.transform = framed.transform;
  } else if (n.rotation) pose.rotation = n.rotation;
  return { own, pose };
}

/** The box a leaf contributes to its containing group. */
export function leafPose(n: SvgLeafNode): SvgDraftPose {
  return n.kind === 'path' ? pathPlacement(n).pose : boxLeafPose(n);
}

/** A leaf's draft pose and its kit-painter data, before any opacity fades it. `takes` says which paints it
 *  takes from its container as `'inherit'`. */
export function leafDraft(n: SvgLeafNode, takes: { fill: boolean; stroke: boolean }): { pose: SvgDraftPose; data: SvgKitLeafData } {
  if (n.kind === 'text') {
    const pose = boxLeafPose(n);
    const { x, y, width, height } = pose;
    const box = { x, y, width, height };
    const { runs, fill, stroke } = mapTextPaints({ ...n, fill: n.fill === undefined ? INITIAL_TEXT_FILL : n.fill }, textPaintIn(n, box));
    return { pose, data: {
      text: n.text,
      ...(n.style ? { style: n.style } : {}),
      ...(n.verticalAlign ? { verticalAlign: n.verticalAlign } : {}),
      ...(n.fit ? { fit: n.fit } : {}),
      ...(runs ? { runs } : {}),
      // `null` is the document saying `fill="none"`.
      ...(takes.fill ? { fill: INHERIT } : { fill }),
      ...(takes.stroke ? { stroke: INHERIT }
        : stroke !== undefined ? { stroke } : {}),
    } };
  }

  if (n.kind === 'image') {
    const pose = boxLeafPose(n);
    return { pose, data: {
      image: {
        src: n.href,
        ...(n.source ? { source: { ...n.source } } : {}),
        ...(n.flipX ? { flipX: true } : {}),
        ...(n.flipY ? { flipY: true } : {}),
      } satisfies ImageNodeData['image'],
    } };
  }

  // A framed path is stored where its pose's frame draws it, so its stroke is drawn there as SVG draws it.
  const { own, pose } = pathPlacement(n);
  const { x, y, width, height } = pose;
  const box = { x, y, width, height };
  const fill = fillDataFromSvg(own.fill, box);
  const strokeFromSvg = strokeDataFromSvg(own.stroke, box);
  return { pose, data: {
    path: own.path,
    ...(takes.fill ? { fill: INHERIT } : fill !== undefined ? { fill: fill && { paint: fill } } : {}),
    ...(takes.stroke ? { stroke: INHERIT }
      : strokeFromSvg !== undefined ? { stroke: strokeFromSvg } : {}),
  } };
}

/** A group's paint as its container's `data`, which its children's `'inherit'` reads. */
export function containerPaint(
  n: SvgGroupNode, takes: { fill: boolean; stroke: boolean }, box: SvgDraftBounds,
): SvgKitLeafData {
  const fill = fillDataFromSvg(n.fill, box);
  const stroke = strokeDataFromSvg(n.stroke, box);
  return {
    ...(takes.fill ? { fill: INHERIT } : fill ? { fill: { paint: fill } } : {}),
    ...(takes.stroke ? { stroke: INHERIT } : stroke ? { stroke } : {}),
  };
}

/** A painted group's box as the `background` and `border` of the group at `at`. */
export function boxPaint(box: SvgPathNode, at: SvgDraftPose): SvgKitLeafData {
  const content = boxContentIn(box, at);
  const fill = fillDataFromSvg(content.fill, at);
  const stroke = strokeDataFromSvg(content.stroke, at);
  return { ...(fill ? { background: { paint: fill } } : {}), ...(stroke ? { border: stroke } : {}) };
}

/** The leaf a boolean group `n` draws when its result is empty: no outline, in `n`'s paint, named as `n` is. */
export function emptyResultOf(n: SvgGroupNode): SvgLeafNode {
  const path: Path = { kind: 'polygon', commands: new Uint8Array(0), coords: new Float32Array(0), fillRule: 'nonzero' };
  return {
    kind: 'path', path, fill: n.fill ?? { kind: 'none' },
    ...(n.stroke ? { stroke: n.stroke } : {}), ...(n.inherits ? { inherits: n.inherits } : {}),
    ...(n.id !== undefined ? { id: n.id } : {}), ...(n.meta ? { meta: n.meta } : {}),
  };
}

export function boxOfPath(path: Path): SvgDraftBounds {
  const b = boundsOfPath(path);
  return { x: b.x, y: b.y, width: b.width, height: b.height };
}
