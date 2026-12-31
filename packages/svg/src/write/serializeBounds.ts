import { strokedBounds } from '@weasel-js/core';
import { resolveScreenLength, type Stroke } from '@weasel-js/paint';
import { pathAsSvgDraws } from '../stroke/openSubpathFill';
import { drawsAlignedCopy } from '../stroke/alignedPathStroke';
import { drawsOutline } from './pathForm';
import { pathBounds } from '../geometry/pathBounds';
import { clipSilhouette } from '../geometry/clipSilhouette';
import {
  alignedRibbonStroke, headParts, headRing, markerHeads, paintedMarkerParts, strokeToPath, withoutHeadsApart,
  resolveMarkerSize,
} from '@weasel-js/stroke';
import { midsNeedOwnPath, midSitesPath } from '../stroke/midMarks';
import { isNonUniform, uniformScaleOf } from '../geometry/paintThroughMatrix';
import { kitStroke } from '../stroke/strokeOutlineSvg';
import { framedContentOf } from '../geometry/framedPath';
import { type Matrix, type SvgNode, type SvgPathNode, type SvgStroke, IDENTITY_MATRIX } from '../types';
import { grown, textInkBox, type Box, type TextLayoutOf } from '../text/textBounds';
import { multiply } from '../geometry/transform';
import { pathContainsRect, rectPath, transformPath, type Rect, poseFrameOf, type Path } from '@weasel-js/geom';
import { pathIntersect } from '@weasel-js/geom/booleans';

/**
 * Tight bounding box around everything the tree draws, in the root's
 * coordinates — the fallback `viewBox` when the caller supplies none. A
 * node's `rotation` and a group's `transform` both move ink, so both are
 * applied here, and a path's `frame` is what its stroke is drawn in; a box
 * taken from unrotated geometry crops the document, and a group's `clip` cuts what its children add. A `hidden` node draws nothing
 * and is left out. Live text is its box, grown by its stroke, and given
 * `layoutOf` (`@weasel-js/text`'s `layoutTextPose`), by the lines it lays out into, which
 * an unwrapped line can run past the box. Screen lengths use `pxPerUnit`, which defaults to one.
 */
export function svgBoundsOf(nodes: SvgNode[], layoutOf?: TextLayoutOf, pxPerUnit = 1): Rect {
  let all: Box | null = null;
  const visit = (n: SvgNode, ctm: Matrix, clip: Clip | undefined): void => {
    if (n.hidden) return;
    if (n.kind === 'path' && n.frame) {
      const content = framedContentOf(n);
      if (content) {
        visit({ kind: 'path', ...content }, multiply(ctm, n.frame), clip);
        return;
      }
    }
    if (n.kind === 'group') {
      const childCtm = n.transform ? multiply(ctm, n.transform) : ctm;
      const inner = n.clip ? addClip(clip, n.clip, childCtm) : clip;
      if (inner !== null) for (const c of n.children) visit(c, childCtm, inner);
      return;
    }
    const drawn = n.kind === 'path' && !n.frame ? pathAsSvgDraws(n) : n;
    if (drawn.kind === 'group') {
      visit(drawn, ctm, clip);
      return;
    }
    const leaf = leafBox(drawn, ctm, layoutOf, pxPerUnit);
    const ink = clip ? clipLeaf(clip, leaf, drawn, ctm, pxPerUnit) : leaf;
    if (ink) all = all ? union(all, ink) : ink;
  };
  for (const n of nodes) visit(n, IDENTITY_MATRIX, undefined);
  const b = all as Box | null;
  if (!b) return { x: 0, y: 0, width: 0, height: 0 };
  return { x: b.minX, y: b.minY, width: b.maxX - b.minX, height: b.maxY - b.minY };
}

/** Solve for the scale at which the requested viewport contains the measured ink. */
export function fitSvgBounds(
  nodes: SvgNode[], layoutOf: TextLayoutOf | undefined, { width, height }: { width?: number; height?: number },
): Rect {
  const initial = svgBoundsOf(nodes, layoutOf);
  if (width === undefined && height === undefined) return initial;
  const scaleOf = (b: Rect): number => Math.min(width === undefined ? Infinity : width / b.width,
    height === undefined ? Infinity : height / b.height);
  const startingScale = scaleOf(initial);
  if (!(startingScale > 0 && Number.isFinite(startingScale))) return initial;
  const atScale = (scale: number) => svgBoundsOf(nodes, layoutOf, scale);
  const first = atScale(startingScale);
  const ratio = scaleOf(first) / startingScale;
  if (Math.abs(ratio - 1) < 1e-6) return first;

  let lower = startingScale;
  let upper = startingScale;
  let fitted = ratio >= 1 ? first : undefined;
  for (let step = 0; step < 32; step++) {
    if (fitted) {
      upper *= 2;
      const box = atScale(upper);
      if (scaleOf(box) < upper) break;
      lower = upper;
      fitted = box;
    } else {
      lower /= 2;
      const box = atScale(lower);
      if (scaleOf(box) >= lower) fitted = box;
      else upper = lower;
      if (fitted) break;
    }
  }
  if (!fitted || !(lower < upper)) return initial;
  for (let step = 0; step < 32 && upper / lower > 1 + 1e-6; step++) {
    const scale = (lower + upper) / 2;
    const box = atScale(scale);
    if (scaleOf(box) < scale) upper = scale;
    else {
      lower = scale;
      fitted = box;
    }
  }
  return fitted;
}

/** The root-space box of what leaf `n` draws under `ctm`. */
function leafBox(n: Exclude<SvgNode, { kind: 'group' }>, ctm: Matrix, layoutOf: TextLayoutOf | undefined, pxPerUnit: number): Box {
  const textInk = n.kind === 'text' ? textInkBox(n, layoutOf) : null;
  const b = n.kind === 'path' ? pathBounds(n.path)
    : textInk ? textInk.box
    : { minX: n.x, minY: n.y, maxX: n.x + n.width, maxY: n.y + n.height };
  const frame = n.kind === 'path' ? null : poseFrameOf(n);
  const local = frame ? multiply(ctm, frame)
    : n.rotation ? rotateAboutCenter(ctm, b, n.rotation) : ctm;
  if (n.kind !== 'path') return grown(mapped(b, local), (textInk?.pxReach ?? 0) / pxPerUnit);
  const filled = n.fill.kind !== 'none';
  if (n.stroke && screenStroke(n)) {
    return nonScalingBox(n.path, filled, n.stroke, local, pxPerUnit);
  }
  const stroke = n.stroke && kitStroke(n.stroke);
  if (axisAligned(local)) return mapped(inked(b, filled, stroke && strokeBox(n.path, stroke, b)), local);
  const geometry = pathBounds(transformPath(n.path, local, { expandCorners: true }));
  const ink = stroke && boundsOfRegions(strokeRegions(n.path, stroke, local));
  return inked(geometry, filled, ink);
}

interface Clip {
  box: Box;
  regions: readonly Path[];
}

function addClip(parent: Clip | undefined, path: Path, local: Matrix): Clip | null {
  const silhouette = clipSilhouette(path);
  if (!silhouette) return null;
  const moved = transformPath(silhouette, local, { expandCorners: true });
  const box = intersect(parent?.box, pathBounds(moved));
  if (!box) return null;
  const regions = parent?.regions ?? [];
  return { box, regions: moved.kind === 'rect' ? regions : [...regions, moved] };
}

function boxPath(b: Box): ReturnType<typeof rectPath> {
  return rectPath(b.minX, b.minY, b.maxX - b.minX, b.maxY - b.minY);
}

function clipLeaf(clip: Clip, box: Box, node: Exclude<SvgNode, { kind: 'group' }>, ctm: Matrix, pxPerUnit: number): Box | null {
  const overlap = intersect(clip.box, box);
  if (!overlap || clip.regions.length === 0) return overlap;
  const frame = boxPath(overlap);
  if (clip.regions.every((region) => pathContainsRect(region, frame))) return overlap;
  const regions = node.kind === 'path' ? pathRegions(node, ctm, pxPerUnit) : [boxPath(box)];
  const limits = [boxPath(clip.box), ...clip.regions];
  const kept = regions.map((region) => pathIntersect(region, ...limits)).filter((region) => region.commands.length > 0);
  return boundsOfRegions(kept);
}

function screenStroke(node: SvgPathNode): boolean {
  return !!node.stroke && typeof node.stroke.width !== 'number'
    && (!drawsOutline(node) || drawsAlignedCopy(node.stroke));
}

function pathRegions(node: SvgPathNode, ctm: Matrix, pxPerUnit: number): Path[] {
  const local = node.rotation ? rotateAboutCenter(ctm, pathBounds(node.path), node.rotation) : ctm;
  const moved = transformPath(node.path, local, { expandCorners: true });
  const stroke = node.stroke && kitStroke(node.stroke);
  const regions = !stroke ? [] : screenStroke(node)
    ? strokeRegions(moved, { ...stroke, width: resolveScreenLength(node.stroke!.width, pxPerUnit) }, IDENTITY_MATRIX)
    : strokeRegions(node.path, stroke, local);
  if (node.fill.kind !== 'none') regions.push(moved);
  return regions;
}

function axisAligned([a, b, c, d]: Matrix): boolean {
  return (b === 0 && c === 0) || (a === 0 && d === 0);
}

function strokeRegions(path: Path, stroke: Stroke, local: Matrix): Path[] {
  const regions: Path[] = [];
  const shell = stroke.paint && strokeToPath(path, withoutHeadsApart(stroke));
  if (shell && shell.commands.length > 0) regions.push(transformPath(shell, local));
  for (const part of headParts(path, stroke)) {
    if (part.paint === 'line') {
      if (stroke.paint) regions.push(transformPath(part.path, local));
    } else {
      const shape = part.ring === undefined ? part.path : headRing(part.path, part.ring);
      regions.push(transformPath(shape, multiply(local, part.map), { expandCorners: true }));
    }
  }
  return regions;
}

function boundsOfRegions(paths: readonly Path[]): Box | null {
  let box: Box | null = null;
  for (const path of paths) {
    const b = pathBounds(path);
    box = box ? union(box, b) : b;
  }
  return box;
}

const HEADS = ['markerStart', 'markerMid', 'markerEnd'] as const;

/** The root-space box of `path` under `local`, its `stroke` drawn after `local` moves it, at a width in root units,
 *  while a head with a size of its own is drawn in the path's user space and scales with it. */
function nonScalingBox(path: Path, filled: boolean, stroke: SvgStroke, local: Matrix, pxPerUnit: number): Box {
  const kit = kitStroke(stroke);
  const width = resolveScreenLength(stroke.width, pxPerUnit);
  const scale = uniformScaleOf(local);
  const scaled: Stroke = { ...kit, width };
  // Its sized heads alone, in the path's user space: `strokedBounds` leaves the line of an inner stroke out.
  const heads: Stroke = { ...kit, width, align: 'inner' };
  for (const role of HEADS) {
    const ref = kit[role];
    delete heads[role];
    if (typeof ref !== 'object' || ref.size === undefined) continue;
    const size = resolveMarkerSize(ref, width, pxPerUnit);
    scaled[role] = { ...ref, size: size * scale };
    heads[role] = { ...ref, size };
  }
  const separateMid = isNonUniform(local) && midsNeedOwnPath(path, stroke);
  const mid = scaled.markerMid;
  if (separateMid) delete scaled.markerMid;
  const moved = transformPath(path, local, { expandCorners: true });
  const b = pathBounds(moved);
  let ink = strokeBox(moved, scaled, b);
  if (separateMid && mid !== undefined) {
    const sites = midSitesPath(path, { ...stroke, width });
    if (sites) {
      const carrier = transformPath(sites, local);
      for (const { entry, path: head, size } of markerHeads(carrier, { ...scaled, markerStart: undefined, markerEnd: undefined, markerMid: mid }, width, undefined)) {
        const paints = paintedMarkerParts(entry, kit);
        const pad = paints.outline && entry.outline ? entry.outline.width * size / 2 : 0;
        if (!paints.fill && !paints.outline) continue;
        const headBox = grown(pathBounds(head), pad);
        ink = ink ? union(ink, headBox) : headBox;
      }
    }
  }
  const box = inked(b, filled, ink);
  // No one size holds a head a stretch bends, so its box is taken before `local` and mapped.
  const bent = isNonUniform(local) ? boxOf(strokedBounds(path, heads, 1)) : null;
  return bent ? union(box, mapped(bent, local)) : box;
}

/** The axis-aligned box around `b`'s corners through `m`. */
function mapped(b: Box, m: Matrix): Box {
  const out: Box = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  for (const [x, y] of corners(b)) {
    const px = m[0] * x + m[2] * y + m[4];
    const py = m[1] * x + m[3] * y + m[5];
    out.minX = Math.min(out.minX, px);
    out.minY = Math.min(out.minY, py);
    out.maxX = Math.max(out.maxX, px);
    out.maxY = Math.max(out.maxY, py);
  }
  return out;
}

/** `b` cut to `clip`, `b` itself with no clip, or null where nothing of it is left. */
function intersect(clip: Box | undefined, b: Box): Box | null {
  if (!clip) return b;
  const out = { minX: Math.max(clip.minX, b.minX), minY: Math.max(clip.minY, b.minY), maxX: Math.min(clip.maxX, b.maxX), maxY: Math.min(clip.maxY, b.maxY) };
  return out.minX <= out.maxX && out.minY <= out.maxY ? out : null;
}

const union = (a: Box, b: Box): Box => ({
  minX: Math.min(a.minX, b.minX), minY: Math.min(a.minY, b.minY), maxX: Math.max(a.maxX, b.maxX), maxY: Math.max(a.maxY, b.maxY),
});

/** The box of a path in the box `b`: that box where the path is `filled`, and what its stroke covers, `ink`. One that
 *  draws nothing keeps its own box, so a document of such paths still frames them. */
const inked = (b: Box, filled: boolean, ink: Box | null | undefined): Box =>
  (!ink ? b : filled ? union(b, ink) : ink);

/** The box of what `stroke` paints along `path`, whose own box is `b`: width, joins, caps, trim,
 *  alignment, per-vertex widths and marker heads; null where it paints nothing. A `{ px }` length is taken
 *  at one document unit per pixel, the scale the root draws at without a `width`. */
function strokeBox(path: Path, stroke: Stroke, b: Box): Box | null {
  // SVG draws markers under `stroke="none"` too; a stroke with no paint boxes only the heads with their own.
  const ink = boxOf(strokedBounds(path, stroke, 1));
  if (stroke.align !== 'inner') return ink;
  // `strokedBounds` leaves an inner line out, as it stays inside the path.
  const { markerStart: _start, markerMid: _mid, markerEnd: _end, ...line } = stroke;
  const ribbon = boxOf(strokedBounds(path, alignedRibbonStroke(line), 1));
  const inside = ribbon && intersect(b, ribbon);
  return ink && inside ? union(ink, inside) : ink ?? inside;
}

const boxOf = (r: Rect | null): Box | null => r && { minX: r.x, minY: r.y, maxX: r.x + r.width, maxY: r.y + r.height };

function corners(b: Box): [number, number][] {
  return [[b.minX, b.minY], [b.maxX, b.minY], [b.maxX, b.maxY], [b.minX, b.maxY]];
}

/** `ctm` composed with the same `rotate(angle cx cy)` the element emits. */
function rotateAboutCenter(
  ctm: Matrix,
  b: { minX: number; minY: number; maxX: number; maxY: number },
  angle: number,
): Matrix {
  const cx = (b.minX + b.maxX) / 2;
  const cy = (b.minY + b.maxY) / 2;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return multiply(ctm, [c, s, -s, c, cx - cx * c + cy * s, cy - cx * s - cy * c]);
}
