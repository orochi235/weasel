/**
 * A trimmed stroke in SVG, which has no trim: the fill keeps the whole outline
 * in one element, and the stroke traces only the span it draws in another, cut
 * where the canvas cuts it, so markers land at the window's ends.
 */
import {
  lengthAtCurve, pathLengthTable, rotateAboutPoint, splitSubpaths, transformPath, type Path,
} from '@weasel-js/geom';
import { resolveTrim, trimSpan, trimmedPath, trimmedPathWithSources, type TrimmedPath } from '@weasel-js/stroke';
import { drawsAsGroup, paintOnWhole, withoutEndMarkers } from './openSubpathFill';
import { IDENTITY_MATRIX, type Matrix, type SvgGroupNode, type SvgNode, type SvgPathNode, type SvgStroke } from '../types';
import { isIdentity, multiply } from '../geometry/transform';
import { isFrameGroup } from '../geometry/framedWrite';
import { pathBounds } from '../geometry/pathBounds';
import { strokeRunsOf, writesOutlineOn } from './outlinedStroke';
import { midsNeedOwnPath } from './midMarks';
import { withoutInherited } from './resolvedDashes';

const TRIM_SOURCE = Symbol('trim source');
const MID_SOURCE = Symbol('trimmed mid source');

interface TrimSource {
  path: Path;
  trim: NonNullable<SvgStroke['trim']>;
  dashOffset?: number;
}

type TrimmedLeaf = SvgPathNode & { [TRIM_SOURCE]?: TrimSource; [MID_SOURCE]?: TrimSource };

export const trimSourceOf = (node: TrimmedLeaf): TrimSource | undefined => node[TRIM_SOURCE];

export const trimmedMidSourceOf = (node: TrimmedLeaf): TrimSource | undefined => trimSourceOf(node) ?? node[MID_SOURCE];

const NONE = { kind: 'none' } as const;

/** One element a trimmed node is drawn in. */
type StrokedPart = Pick<TrimmedLeaf, 'kind' | 'path' | 'fill' | 'stroke' | typeof MID_SOURCE>;

/** Whether `stroke`'s trim leaves part of `path` unstroked. */
export function trimCuts(path: Path, stroke: SvgStroke): boolean {
  if (stroke.trim === undefined) return false;
  const table = pathLengthTable(path);
  const span = resolveTrim(table, stroke.trim);
  const slack = 1e-9 * Math.max(1, table.total);
  return !span || span.from > slack || span.to < table.total - slack;
}

/**
 * `node`, under `ctm` from the root, with its stroke's `trim` drawn into the geometry. Untrimmed, and
 * written as an outline, which the trim cuts itself, it is `node` as it is, and under a trim that covers
 * the whole path it is `node` without the trim;
 * `null` when it then draws nothing at all. A cut stroke's result states its paint
 * outright rather than inheriting it, so the fill and the cut stroke each
 * keep their own.
 */
export function withTrimDrawn(node: SvgPathNode, ctm: Matrix = IDENTITY_MATRIX, warn?: (message: string) => void): TrimmedLeaf | SvgGroupNode | null {
  const { stroke, inherits, ...rest } = node;
  if (!stroke || stroke.trim === undefined || writesOutlineOn(node.path, stroke)) return node;
  const { trim, ...own } = stroke;
  if (!trimCuts(node.path, stroke)) {
    const kept = withoutInherited(inherits, 'stroke');
    return { ...rest, stroke: own, ...(kept ? { inherits: kept } : {}) };
  }
  // A run's own box is not the node's: a box-relative paint is placed on the whole path first.
  const bare = { ...own, paint: paintOnWhole(own.paint, node.path) };
  const roundedMids = midsNeedOwnPath(node.path, stroke);
  const parts = trimmedStrokeParts(node, stroke, bare, trim, ctm, roundedMids);
  const children: StrokedPart[] = [
    ...(node.fill.kind === 'none' ? [] : [{ kind: 'path', path: node.path, fill: node.fill } as const]),
    ...parts,
  ];
  if (children.length === 0) return null;
  const onlyStroke = children.length === 1 && children[0].stroke ? children[0] : null;
  const singlePath = onlyStroke && (onlyStroke.path.kind !== 'polygon' || splitSubpaths(onlyStroke.path).length === 1);
  if (roundedMids && singlePath && node.path.kind === 'polygon' && splitSubpaths(node.path).length === 1) {
    const kept = {
      ...onlyStroke, [TRIM_SOURCE]: { path: node.path, trim, dashOffset: stroke.dashOffset },
    };
    if (node.rotation) return drawsAsGroup(node, [kept]);
    return { ...rest, ...kept };
  }
  if (roundedMids && children.some((child) => child.stroke)) {
    warn?.('a trimmed stroke with rounded mid markers spans multiple SVG paths, so its editable corners and trim cannot be restored');
  }
  if (children.length === 1 && !node.rotation) {
    const [only] = children;
    const kept = only.fill === node.fill ? withoutInherited(inherits, 'stroke') : undefined;
    return { ...rest, ...only, ...(kept ? { inherits: kept } : {}) };
  }
  return drawsAsGroup(node, children);
}

/** Keep each separated carrier with the visible run whose authored vertices it draws. */
function trimmedStrokeParts(
  node: SvgPathNode, stroke: SvgStroke, bare: SvgStroke, trim: TrimSource['trim'], ctm: Matrix, roundedMids: boolean,
): StrokedPart[] {
  const { path } = node;
  if (!roundedMids || path.kind !== 'polygon') {
    const cut = trimmedPath(path, trim);
    return cut ? strokeRuns(phasedForRoot(cut, stroke, path, ctm, node.rotation), bare) : [];
  }
  const { cut, sources } = trimmedPathWithSources(path, trim);
  if (!cut || cut.path.kind !== 'polygon') return [];
  const phased = phasedForRoot(cut, stroke, path, ctm, node.rotation);
  const authored = splitSubpaths(path);
  return splitSubpaths(cut.path).map((part, i) => {
    const [shaft] = strokeRuns({
      path: part, dashPhases: [phased.dashPhases[i]], fromClosed: [cut.fromClosed[i]],
    }, bare);
    const { run, start, end } = sources[i];
    return {
      ...shaft,
      [MID_SOURCE]: { path: authored[run], trim: { start: { length: start }, end: { length: end } } },
    };
  });
}

/** `nodes`, under `ctm` from the root, with every trimmed stroke drawn by {@link withTrimDrawn}, and what then draws
 *  nothing left out: the tree the serializer registers paints from and writes, so a stroke an
 *  empty window hides registers no marker. */
export function withTrimsDrawn(nodes: readonly SvgNode[], ctm: Matrix = IDENTITY_MATRIX, warn?: (message: string) => void): SvgNode[] {
  const out: SvgNode[] = [];
  for (const n of nodes) {
    if (n.kind === 'group') {
      const children = withTrimsDrawn(n.children, n.transform ? multiply(ctm, n.transform) : ctm, warn);
      if (children.length > 0 || !isFrameGroup(n)) out.push({ ...n, children });
    } else {
      const drawn = n.kind === 'path' ? withTrimDrawn(n, ctm, warn) : n;
      if (drawn) out.push(drawn);
    }
  }
  return out;
}

/**
 * `cut` with its runs' dash phases measured in the root's user space, where `ctm` maps `local` turned by `turn`
 * about its center, as the node is written, for a dashed `{ px }` stroke: SVG reads a non-scaling stroke's dash
 * pattern and offset there, which is exact when the document is shown at its `viewBox` size. Any other stroke's
 * phases are in its own user space already.
 */
function phasedForRoot(cut: TrimmedPath, stroke: SvgStroke, local: Path, ctm: Matrix, turn: number | undefined): TrimmedPath {
  if (typeof stroke.width !== 'object' || !(stroke.dash?.length)) return cut;
  const m = turn ? multiply(ctm, turnAboutCenter(local, turn)) : ctm;
  if (isIdentity(m)) return cut;
  // SVG stretches the corner curves already written, rather than cutting new ones after the transform.
  const drawn = transformPath(local, m, { expandCorners: true });
  const there = trimmedPath(drawn, strokeTrimOnPath(stroke, local, drawn).trim);
  return there && there.dashPhases.length === cut.dashPhases.length ? { ...cut, dashPhases: there.dashPhases } : cut;
}

/** The elements `cut` is stroked in: one, unless its runs differ in dash phase
 *  or in taking end markers, which SVG states per element. */
function strokeRuns(cut: TrimmedPath, stroke: SvgStroke): StrokedPart[] {
  const dashed = (stroke.dash?.length ?? 0) > 0;
  return strokeRunsOf(cut, stroke).map(({ path, dashPhase, fromClosed }) => {
    const s = fromClosed ? withoutEndMarkers(stroke) : stroke;
    return { kind: 'path', path, fill: NONE, stroke: dashed && dashPhase > 0 ? { ...s, dashOffset: dashPhase + (s.dashOffset ?? 0) } : s };
  });
}

const NOTHING = { start: 1, end: 0 } as const;

/**
 * `stroke` with its trim, resolved along `local` as the ribbon resolves it,
 * restated as exact lengths along `drawn`: `local` carried through the pose
 * frame the stroke is drawn in, command for command, so the curve positions
 * the trim cuts at name the same points on it.
 */
export function strokeTrimOnPath(stroke: SvgStroke, local: Path, drawn: Path): SvgStroke {
  if (stroke.trim === undefined) return stroke;
  const span = trimSpan(local, stroke.trim);
  if (!span) return { ...stroke, trim: NOTHING };
  const table = pathLengthTable(drawn);
  return { ...stroke, trim: { start: { length: lengthAtCurve(table, span.from) }, end: { length: lengthAtCurve(table, span.to) } } };
}

/** The turn by `angle` about `path`'s center that a node's `rotation` is written as. */
function turnAboutCenter(path: Path, angle: number): Matrix {
  const b = pathBounds(path);
  return rotateAboutPoint((b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2, angle);
}
