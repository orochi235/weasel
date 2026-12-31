import {
  boundsOfPath, pathContainsPoint, type Path, rectContainsPoint, transformPoint, type View,
} from '@weasel-js/geom';
import { caretIndexAt, type StyledRun, type TextFit, type TextStyle, type TextVerticalAlign } from '@weasel-js/text';
import { textBoxOf, textLayoutScale } from '../node/textPainter';
import {
  AUTO_POSE_DESCRIPTOR, derivedPartsOf, effectSourceFor, pickWalk, scenePickSource, scenePointQuery, shownLookup,
  targetTransformOf, toPlane, worldToLocal, type PickQuery, type RectPose, type Scene,
} from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';

/** How a node's text fields are read from its `data`. */
export interface TextReads<TData> {
  isText(data: TData): boolean;
  text(data: TData): string;
  style(data: TData): TextStyle | undefined;
  runs(data: TData): readonly StyledRun[] | undefined;
  verticalAlign(data: TData): TextVerticalAlign | undefined;
  padding(data: TData): number | undefined;
  /** How the text's size answers to its box. Absent reads none. */
  fit?(data: TData): TextFit | undefined;
}

/** Options for {@link textHitAt}. */
export interface TextHitAtOptions {
  /** The view scale, which text sized in `{ px }` is laid out at. Default 1. */
  scale?: number;
  /** The asking view. With it, text on a parallax layer is hit where that layer draws it. */
  camera?: View;
}

/** Where a query met a node: the point in the world the node is drawn in, and the view scale there. */
interface Met<TData, TPose> { node: ShownNode<TData, TPose>; at: TPose; x: number; y: number; scale: number; onLines: boolean }

type ShownNode<TData, TPose> = ReturnType<Scene<TData, string, TPose>['renderOrderNodes']>[number];

/**
 * The top-most unlocked text at world `(cx, cy)`, and the caret there.
 *
 * Text is hit where core's pick hits it: on its lines, or its whole box when
 * it has a background or no lines, and only inside its containers' clips.
 * Nodes that are not text let the point through.
 *
 * A `pickable: false` text is hit too, though a pick passes it over. It is a
 * label of what it lies on, so where the point is on no text's lines, the
 * top-most one whose box holds the point answers.
 *
 * A path effect hiding a text source answers for it within the bounds of any
 * glyph it lays, counters included, with the caret at the end of the text.
 * A curved glyph takes a double-click anywhere in its axis-aligned box, wider
 * than the ink selection picks.
 */
export function textHitAt<TData, TPose extends RectPose>(
  scene: Scene<TData, string, TPose>,
  read: TextReads<TData>,
  cx: number,
  cy: number,
  opts: TextHitAtOptions = {},
): { id: string; caret: number } | null {
  const met = new Map<string, Met<TData, TPose>>();
  const scale = opts.scale ?? 1;
  const base = scenePointQuery<TPose>(AUTO_POSE_DESCRIPTOR, true, 0)(cx, cy, opts.camera?.scale ?? { x: scale, y: scale });
  const src = scenePickSource<TData, string, TPose>(scene, {
    index: { descriptor: AUTO_POSE_DESCRIPTOR },
    ...(opts.camera ? { camera: opts.camera } : {}),
  });
  const hits = pickWalk(src, textQuery(scene, read, base, cx, cy, met)).reverse().map((id) => met.get(id)!);
  const hit = hits.find((h) => h.onLines) ?? hits[0];
  if (hit === undefined) return null;
  const { node } = hit;
  if (read.isText(node.data)) return { id: String(node.id), caret: caretIn(read, node.data, hit) };
  const text = effectText(scene, read, node.id)!;
  return { id: String(text.id), caret: read.text(text.data).length };
}

/** `base`, the canvas's own point query, asked of text and of the effects showing text, and noting in `met` where it
 *  hit each. */
function textQuery<TData, TPose extends RectPose>(
  scene: Scene<TData, string, TPose>,
  read: TextReads<TData>,
  base: PickQuery<TPose>,
  x: number,
  y: number,
  met: Map<string, Met<TData, TPose>>,
): PickQuery<TPose> {
  return {
    ...base,
    includeUnpickable: true,
    hits: (candidate, at, derived, inherited, shapes) => {
      const node = candidate as unknown as ShownNode<TData, TPose>;
      const note = (onLines: boolean): true => {
        met.set(candidate.id, { node, at, x, y, scale: base.scale ?? 1, onLines });
        return true;
      };
      if (!read.isText(node.data)) {
        return derived != null && effectText(scene, read, node.id) !== null && onAGlyph(derived, x, y) && note(true);
      }
      if (base.hits(candidate, at, derived, inherited, shapes)) return note(true);
      return node.pickable === false && inBox(at, x, y) && note(false);
    },
    inPlane: (m) => {
      const p = toPlane(m, { x, y });
      return textQuery(scene, read, base.inPlane!(m), p.x, p.y, met);
    },
    inCopy: (m) => {
      const inCopy = base.inCopy!(m);
      const [px, py] = transformPoint(m, x, y);
      return inCopy && textQuery(scene, read, inCopy, px, py, met);
    },
  };
}

/** The unlocked text that effect `id` hides and shows as its own, or null. */
function effectText<TData, TPose>(scene: Scene<TData, string, TPose>, read: TextReads<TData>, id: NodeId): ShownNode<TData, TPose> | null {
  const source = effectSourceFor(scene, id, 'items');
  const text = source === null || scene.isLocked(source) ? undefined : shownLookup(scene).get(source);
  return text !== undefined && read.isText(text.data) ? text : null;
}

/** Whether world `(x, y)` is in the box drawn at `at`. */
function inBox(at: RectPose, x: number, y: number): boolean {
  const p = worldToLocal(targetTransformOf(at), x, y);
  return p !== null && rectContainsPoint({ x: at.x, y: at.y, width: at.width, height: at.height }, p.x, p.y);
}

/** The caret in a text at the point it was hit, taken back through the frame it is drawn in. */
function caretIn<TData, TPose extends RectPose>(read: TextReads<TData>, d: TData, { at, x, y, scale }: Met<TData, TPose>): number {
  const p = worldToLocal(targetTransformOf(at), x, y) ?? { x, y };
  const pose = {
    ...textBoxOf({ padding: read.padding(d) }, at),
    text: read.text(d),
    runs: read.runs(d) as StyledRun[] | undefined,
    style: read.style(d),
    verticalAlign: read.verticalAlign(d),
    fit: read.fit?.(d),
  };
  return caretIndexAt(p.x, p.y, pose, { scale: textLayoutScale({ style: pose.style, runs: pose.runs }, scale) });
}

/** Whether `(x, y)` is within the bounds of one of `path`'s parts: a glyph's box, so a stem too thin to land on and the
 *  hole in an o still take the click. */
function onAGlyph(path: Path, x: number, y: number): boolean {
  const parts = derivedPartsOf(path);
  if (parts === undefined) return pathContainsPoint(path, x, y);
  return parts.some(({ path: part }) => {
    const b = boundsOfPath(part);
    return rectContainsPoint(b, x, y);
  });
}
