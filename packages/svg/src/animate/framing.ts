/** The box a document's own `viewBox` frames when a clip moves its ink: all of it, at rest and at every value the clip gives it. */
import { DEFAULT_MITER_LIMIT, type ScreenLength } from '@weasel-js/paint';
import { boundsOfPath, poseFrameOf, type Path } from '@weasel-js/core';
import { pathFromD, rectPath, rotateAboutPoint, unionRects, type Rect } from '@weasel-js/geom';
import { withFramesWrapped } from '../framedWrite';
import { strokesAsWritten } from '../pathForm';
import { svgBoundsOf } from '../serializeBounds';
import { textInkBox, type TextLayoutOf } from '../textBounds';
import type { SvgGroupNode, SvgNode, SvgPathNode, SvgStroke, SvgTextNode } from '../types';
import { easingRange } from './easing';
import { grownLines } from './grownLines';
import { lerpFor } from './lerpFor';
import type { ClipPlan, PlannedTrack } from './plan';

type Value = PlannedTrack['frames'][number]['value'];
/** The values a clip gives each property of one node. */
type Moves = ReadonlyMap<string, readonly Value[]>;

const STROKE_PROPS: ReadonlySet<string> = new Set(['stroke', 'stroke-width', 'stroke-linejoin', 'stroke-linecap', 'stroke-miterlimit']);
const FONT_PROPS: ReadonlySet<string> = new Set(['font-size', 'letter-spacing']);
/** The properties whose tracks change what is inked, or whether it is. */
const INK_PROPS: ReadonlySet<string> = new Set([...STROKE_PROPS, ...FONT_PROPS, 'd', 'fill', 'display']);
const STILL: Moves = new Map();
/** Where between two keys an arc is measured, as one between two arcs is not between their points. */
const ARC_STEPS = Array.from({ length: 15 }, (_, i) => (i + 1) / 16);

/** The values `track` takes that bound the rest: its keys, how far past them its easings overshoot, and steps between arcs. */
function valuesOf({ prop, still, frames }: PlannedTrack): Value[] {
  if (still) return [still.value];
  return frames.flatMap(({ value, easing }, i) => {
    if (i === 0) return [value];
    const from = frames[i - 1].value;
    const [low, high] = easingRange(easing);
    const arcs = prop === 'd' && /a/i.test(String(value)) && from !== value;
    const at = [...(low < 0 ? [low] : []), ...(arcs ? ARC_STEPS : []), ...(high > 1 ? [high] : [])];
    return [...at.map((k) => lerpFor(prop, from, value, k)).filter((v) => v !== null), value];
  });
}

/** The finite numbers among `prop`'s values, a string one with no unit but px counted. */
function numbersOf(moves: Moves, prop: string): number[] {
  return (moves.get(prop) ?? [])
    .map((v) => (typeof v === 'string' && /^\s*[-+.\de]+(?:px)?\s*$/i.test(v) ? parseFloat(v) : v))
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
}

const paints = (moves: Moves, prop: string): boolean => (moves.get(prop) ?? []).some((v) => v !== 'none');
/** Whether a display track ever shows its node: a clip holds display as 1, or 0 for `none` (`smilValue`). */
const shows = (moves: Moves): boolean => (moves.get('display') ?? []).some((v) => v !== 'none' && v !== 0);

const BLACK = { kind: 'solid', color: '#000000' } as const;

type Cap = NonNullable<SvgStroke['cap']>;
type Join = NonNullable<SvgStroke['join']>;
interface Line { width?: ScreenLength; cap?: Cap; join?: Join; miterLimit?: number }

/** `rest` and each of `prop`'s values `known` holds, once each. */
const wordsOf = <T extends string>(rest: T | undefined, moves: Moves, prop: string, known: readonly T[]): (T | undefined)[] =>
  [...new Set([rest, ...known.filter((w) => moves.get(prop)?.includes(w))])];

/** `stroke`, already painted, at the widest `moves` makes it, with each join and cap it takes. */
function widestOf<S extends Line>(stroke: S, moves: Moves): S[] {
  const { width: w = 1 } = stroke;
  const widest = Math.max(typeof w === 'number' ? w : w.px, ...numbersOf(moves, 'stroke-width'));
  const limits = numbersOf(moves, 'stroke-miterlimit');
  const wide: S = {
    ...stroke, width: typeof w === 'number' ? widest : { px: widest },
    ...(limits.length > 0 ? { miterLimit: Math.max(stroke.miterLimit ?? DEFAULT_MITER_LIMIT, ...limits) } : {}),
  };
  return wordsOf(stroke.join, moves, 'stroke-linejoin', ['miter', 'round', 'bevel'])
    .flatMap((join) => wordsOf(stroke.cap, moves, 'stroke-linecap', ['butt', 'round', 'square'])
      .map((cap) => ({ ...wide, ...(join ? { join } : {}), ...(cap ? { cap } : {}) })));
}

/** A path's stroke as `moves` makes it; the one absent it stands for where nothing paints one. */
function pathStrokes(stroke: SvgStroke | undefined, moves: Moves): (SvgStroke | undefined)[] {
  const shown = paints(moves, 'stroke');
  if (!stroke) return shown ? widestOf<SvgStroke>({ paint: BLACK, width: 1 }, moves) : [undefined];
  return widestOf(shown && stroke.paint.kind === 'none' ? { ...stroke, paint: BLACK } : stroke, moves);
}

/** The paths `moves` puts on `d`, less any that draws nothing. */
const pathsOf = (moves: Moves): Path[] => (moves.get('d') ?? [])
  .filter((v) => typeof v === 'string').map((d) => pathFromD(d)).filter((p) => p.commands.length > 0);

/**
 * A stroked box around `paths`, which holds the corners and caps `stroke` turns through on the way from one to the
 * next: a square cap reaches √2 half-widths from a point, a miter as far as its limit, from any vertex in between.
 */
function sweptBox(paths: readonly Path[], stroke: SvgStroke): SvgPathNode {
  const b = unionRects(paths.map((p) => boundsOfPath(p)))!;
  const miters = (stroke.join ?? 'miter') === 'miter';
  const by = Math.max(stroke.cap === 'square' ? Math.SQRT2 : 1, miters ? Math.max(1, stroke.miterLimit ?? DEFAULT_MITER_LIMIT) : 1);
  const { width: w } = stroke;
  return {
    kind: 'path', path: rectPath(b.x, b.y, b.width, b.height), fill: { kind: 'none' },
    stroke: { paint: BLACK, width: typeof w === 'number' ? w * by : { px: w.px * by } },
  };
}

function pathStates(node: SvgPathNode, moves: Moves): SvgNode[] {
  const { rotation, ...rest } = node;
  const strokes = pathStrokes(node.stroke, moves);
  const fill = node.fill.kind === 'none' && paints(moves, 'fill') ? BLACK : node.fill;
  const paths = pathsOf(moves);
  const states: SvgNode[] = strokes.map((stroke) => ({ ...node, fill, stroke }));
  if (paths.length === 0) return states;
  const morphed = strokes.flatMap((stroke): SvgPathNode[] => [
    ...paths.map((path) => ({ ...rest, path, fill, stroke })), ...(stroke && paths.length > 1 ? [sweptBox(paths, stroke)] : []),
  ]);
  if (!rotation) return [...states, ...morphed];
  // Written turning about the center of the path at rest, whatever `d` it is given.
  const b = boundsOfPath(node.path);
  return [...states, { kind: 'group', transform: rotateAboutPoint(b.x + b.width / 2, b.y + b.height / 2, rotation), children: morphed }];
}

/** Each text node framing copies, to the node the caller laid out: a caller's layout is keyed by its own nodes. */
type Origins = WeakMap<SvgTextNode, SvgTextNode>;

/** `copy`, made from `node`, remembered as the node the caller gave. */
function copied<T extends SvgNode>(origins: Origins, node: SvgNode, copy: T): T {
  if (node.kind === 'text' && copy.kind === 'text') origins.set(copy, origins.get(node) ?? node);
  return copy;
}

function textStates(node: SvgTextNode, moves: Moves, layoutOf: TextLayoutOf | undefined, origins: Origins): SvgNode[] {
  const base = node.stroke?.paint ? node.stroke : paints(moves, 'stroke') ? { ...node.stroke, paint: BLACK } : undefined;
  const strokes = base ? widestOf(base, moves) : [node.stroke];
  const states = strokes.map((stroke): SvgTextNode => copied(origins, node, { ...node, stroke }));
  const [sizes, spacings] = [numbersOf(moves, 'font-size'), numbersOf(moves, 'letter-spacing')];
  if (sizes.length === 0 && spacings.length === 0) return states;
  const frame = poseFrameOf(node);
  const boxes = states.map((state): SvgPathNode => {
    const { box, pxReach } = grownLines(state, textInkBox(state, layoutOf), Math.max(0, ...sizes), Math.max(-Infinity, ...spacings));
    return {
      kind: 'path', path: rectPath(box.minX, box.minY, box.maxX - box.minX, box.maxY - box.minY), fill: BLACK,
      ...(pxReach > 0 ? { stroke: { paint: BLACK, width: { px: 2 * pxReach } } } : {}),
    };
  });
  return [...states, ...(frame ? [{ kind: 'group' as const, transform: frame, children: boxes }] : boxes)];
}

/** What of `above`, a group's moves, `node` inherits: SVG passes down each property nothing between states. */
function inheritedBy(node: SvgNode, above: Moves): Moves {
  if (above.size === 0 || node.kind === 'image') return STILL;
  const { fill, stroke } = node.kind === 'group'
    ? { fill: !node.fill || node.inherits?.fill, stroke: !node.stroke || node.inherits?.stroke } : { fill: node.inherits?.fill, stroke: node.inherits?.stroke };
  const style = node.kind === 'text' ? node.style : undefined;
  const takes = (prop: string): boolean => (prop === 'fill' ? fill === true
    : STROKE_PROPS.has(prop) ? stroke === true
    : prop === 'font-size' ? style?.fontSize == null
    : prop === 'letter-spacing' ? !style?.letterSpacing : false);
  return new Map([...above].filter(([prop]) => takes(prop)));
}

/** `nodes` with each leaf the clip moves followed by copies of it in the states that bound what it inks. */
function withStates(
  nodes: readonly SvgNode[], movesOf: ReadonlyMap<string, Moves>, layoutOf: TextLayoutOf | undefined, origins: Origins, above: Moves = STILL,
): SvgNode[] {
  return nodes.flatMap((given): SvgNode[] => {
    const own = movesOf.get(given.id ?? '') ?? STILL;
    const moves: Moves = new Map([...inheritedBy(given, above), ...own]);
    if (moves.size === 0 && given.kind !== 'group') return [given];
    const node = given.hidden && shows(own) ? copied(origins, given, { ...given, hidden: false }) : given;
    if (node.kind === 'group') return [{ ...node, children: withStates(node.children, movesOf, layoutOf, origins, moves) } satisfies SvgGroupNode];
    if (node.hidden || node.kind === 'image') return [node];
    return [node, ...(node.kind === 'path' ? pathStates(node, moves) : textStates(node, moves, layoutOf, origins))];
  });
}

/**
 * The box around all `nodes`, their text as it is written (`withTextMode`), ink as `plan` plays them: at rest, and with each value its tracks give what changes ink
 * (path data, a stroke's width and corners, a font size, letter spacing) and whether a node shows. A value an easing overshoots
 * to counts. Undefined where no track changes any, so the box at rest is the box.
 */
export function framedOverPlan(nodes: readonly SvgNode[], { tracks }: ClipPlan, layoutOf: TextLayoutOf | undefined): Rect | undefined {
  const movesOf = new Map<string, Map<string, Value[]>>();
  for (const track of tracks) {
    if (!INK_PROPS.has(track.prop)) continue;
    const moves = movesOf.get(track.id) ?? movesOf.set(track.id, new Map()).get(track.id)!;
    moves.set(track.prop, [...(moves.get(track.prop) ?? []), ...valuesOf(track)]);
  }
  if (movesOf.size === 0) return undefined;
  const origins: Origins = new WeakMap();
  const traced = layoutOf && ((node: SvgTextNode) => layoutOf(origins.get(node) ?? node));
  return svgBoundsOf(strokesAsWritten(withStates(withFramesWrapped(nodes), movesOf, traced, origins)), traced);
}
