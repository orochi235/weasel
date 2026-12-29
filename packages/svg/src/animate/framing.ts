/** The box a document's own `viewBox` frames when a clip moves its ink: all of it, at rest and at every value the clip gives it. */
import { DEFAULT_MITER_LIMIT, resolveScreenLength, type ScreenLength } from '@weasel-js/paint';
import { boundsOfPath, poseFrameOf, type Path } from '@weasel-js/core';
import { pathFromD, rectPath, rotateAboutPoint, unionRects, type Rect } from '@weasel-js/geom';
import { resolveTextStyle } from '@weasel-js/text';
import { computedFontSize, DEFAULT_FONT_SIZE, emsPer, fixedPx } from '../properties/fontSize';
import { withFramesWrapped, type FramedLeaf } from '../geometry/framedWrite';
import { dimension } from '../properties/propertyLengths';
import { strokesAsWritten } from '../write/pathForm';
import { fitSvgBounds } from '../write/serializeBounds';
import { textInkBox, type TextLayoutOf } from '../text/textBounds';
import type { SvgGroupNode, SvgNode, SvgPathNode, SvgStroke, SvgTextNode } from '../types';
import { easingRange } from './easing';
import { grownLines } from './grownLines';
import { resolveLengthSum } from './lengthSum';
import { lerpFor } from './lerpFor';
import type { ClipPlan, PlannedTrack } from './plan';

type Value = PlannedTrack['frames'][number]['value'];
/** The values a clip gives each property of one node. */
interface Move { values: Value[]; additions: Value[][] }
type Moves = ReadonlyMap<string, Move>;

const valuesAt = (moves: Moves, prop: string): readonly Value[] => moves.get(prop)?.values ?? [];
const additionsAt = (moves: Moves, prop: string): readonly Value[][] => moves.get(prop)?.additions ?? [];

function addedTo(moves: Moves, prop: string, resolve: (values: readonly Value[]) => number[]): number {
  return additionsAt(moves, prop).reduce((sum, values) => sum + Math.max(0, ...resolve(values)), 0);
}

const STROKE_PROPS: ReadonlySet<string> = new Set(['stroke', 'stroke-width', 'stroke-linejoin', 'stroke-linecap', 'stroke-miterlimit', 'stroke-dasharray', 'stroke-dashoffset']);
const FONT_PROPS: ReadonlySet<string> = new Set(['font-size', 'letter-spacing', 'word-spacing']);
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

/** Where framing says what it cannot resolve: a property and the value of it the automatic viewBox leaves out. */
type LeftOut = (prop: string, value: string) => void;

/** The finite numbers among `prop`'s values, a string one with no unit counted. */
function numbersOf(values: readonly Value[]): number[] {
  return values.map((v) => (typeof v === 'string' ? dimension(v.trim()) : undefined)?.unit === '' ? Number(v) : v)
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
}

/**
 * `prop`'s values as lengths in user units, read as the writer writes them: a number, an absolute or font-relative
 * length, an `em` taken against `em`. A value in a unit nothing here resolves (`%`, `vw`) is left out through `leftOut`.
 */
function lengthsOf(values: readonly Value[], prop: string, em: number, leftOut: LeftOut): number[] {
  return values.flatMap((v): number[] => {
    if (typeof v === 'number') return Number.isFinite(v) ? [v] : [];
    if (typeof v !== 'string') return [];
    const length = resolveLengthSum(v, ({ n, unit }) => {
      const ems = emsPer(unit);
      const scale = ems === undefined ? fixedPx(unit) : ems * em;
      return scale === undefined ? undefined : n * scale;
    });
    if (length !== undefined && Number.isFinite(length)) return [length];
    leftOut(prop, v);
    return [];
  });
}

/** The font sizes `moves` gives, in user units, each relative one taken against every size in effect above. */
function fontSizesOf(values: readonly Value[], above: readonly number[], leftOut: LeftOut): number[] {
  return values.flatMap((v): number[] => {
    if (typeof v === 'number') return Number.isFinite(v) ? [v] : [];
    if (typeof v !== 'string') return [];
    const sizes = above.map((size) => computedFontSize(v, size)
      ?? resolveLengthSum(v, ({ n, unit }) => computedFontSize(`${n}${unit}`, size)));
    if (sizes.every((n): n is number => n !== undefined && Number.isFinite(n))) return sizes;
    leftOut('font-size', v);
    return [];
  });
}

const paints = (moves: Moves, prop: string): boolean => valuesAt(moves, prop).some((v) => v !== 'none');
/** Whether a display track ever shows its node: a clip holds display as 1, or 0 for `none` (`smilValue`). */
const shows = (moves: Moves): boolean => valuesAt(moves, 'display').some((v) => v !== 'none' && v !== 0);

const BLACK = { kind: 'solid', color: '#000000' } as const;

type Cap = NonNullable<SvgStroke['cap']>;
type Join = NonNullable<SvgStroke['join']>;
interface Line { width?: ScreenLength; cap?: Cap; join?: Join; miterLimit?: number }

/** `rest` and each of `prop`'s values `known` holds, once each. */
const wordsOf = <T extends string>(rest: T | undefined, moves: Moves, prop: string, known: readonly T[]): (T | undefined)[] =>
  [...new Set([rest, ...known.filter((w) => valuesAt(moves, prop).includes(w))])];

/** `stroke`, already painted, at the widest `moves` makes it, an `em` of it at `em`, with each join and cap it takes. */
function widestOf<S extends Line>(stroke: S, moves: Moves, em: number, leftOut: LeftOut): S[] {
  const { width: w = 1 } = stroke;
  const widths = (values: readonly Value[]) => lengthsOf(values, 'stroke-width', em, leftOut);
  const widest = Math.max(typeof w === 'number' ? w : w.px, ...widths(valuesAt(moves, 'stroke-width'))) + addedTo(moves, 'stroke-width', widths);
  const limits = numbersOf(valuesAt(moves, 'stroke-miterlimit'));
  const limitAdded = addedTo(moves, 'stroke-miterlimit', numbersOf);
  const wide: S = {
    ...stroke, width: typeof w === 'number' ? widest : { px: widest },
    ...(limits.length > 0 || limitAdded > 0 ? { miterLimit: Math.max(stroke.miterLimit ?? DEFAULT_MITER_LIMIT, ...limits) + limitAdded } : {}),
  };
  return wordsOf(stroke.join, moves, 'stroke-linejoin', ['miter', 'round', 'bevel'])
    .flatMap((join) => wordsOf(stroke.cap, moves, 'stroke-linecap', ['butt', 'round', 'square'])
      .map((cap) => ({ ...wide, ...(join ? { join } : {}), ...(cap ? { cap } : {}) })));
}

/** A path's stroke as `moves` makes it; the one absent it stands for where nothing paints one. */
function pathStrokes(stroke: SvgStroke | undefined, moves: Moves, em: number, leftOut: LeftOut): (SvgStroke | undefined)[] {
  const shown = paints(moves, 'stroke');
  if (!stroke) return shown ? widestOf<SvgStroke>({ paint: BLACK, width: 1 }, moves, em, leftOut) : [undefined];
  const painted = shown && stroke.paint.kind === 'none' ? { ...stroke, paint: BLACK } : stroke;
  if (!moves.has('stroke-dasharray') && !moves.has('stroke-dashoffset')) return widestOf(painted, moves, em, leftOut);
  const { dash: _dash, dashOffset: _offset, ...solid } = painted;
  return widestOf(solid, moves, em, leftOut).flatMap((wide) => {
    if (wide.cap !== 'square') return [wide];
    // A square cap can turn with the tangent anywhere inside an animated dash.
    const width = typeof wide.width === 'number' ? wide.width * Math.SQRT2 : { px: wide.width.px * Math.SQRT2 };
    return [wide, { ...wide, width, cap: 'round', join: 'round' }];
  });
}

/** The paths `moves` puts on `d`, less any that draws nothing. */
const pathsOf = (moves: Moves): Path[] => valuesAt(moves, 'd')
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

function pathEm(moves: Moves, above: readonly number[], leftOut: LeftOut): number {
  const resolve = (values: readonly Value[]) => fontSizesOf(values, above, leftOut);
  return Math.max(...above, ...resolve(valuesAt(moves, 'font-size'))) + addedTo(moves, 'font-size', resolve);
}

function pathStates(node: SvgPathNode, moves: Moves, em: number, leftOut: LeftOut): SvgNode[] {
  const { rotation, ...rest } = node;
  const strokes = pathStrokes(node.stroke, moves, em, leftOut);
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

function textStates(node: SvgTextNode, moves: Moves, above: readonly number[], c: StateContext): SvgNode[] {
  const { layoutOf, origins, leftOut } = c;
  const sizesOf = (values: readonly Value[]) => fontSizesOf(values, above, leftOut);
  const added = addedTo(moves, 'font-size', sizesOf);
  const given = sizesOf(valuesAt(moves, 'font-size'));
  const sizes = added > 0 ? [...given, resolveTextStyle(node.style).fontSize].map((n) => n + added) : given;
  // Its own lengths in em are of its own size, at its largest.
  const em = Math.max(resolveTextStyle(node.style).fontSize, ...sizes);
  const base = node.stroke?.paint ? node.stroke : paints(moves, 'stroke') ? { ...node.stroke, paint: BLACK } : undefined;
  const strokes = base ? widestOf(base, moves, em, leftOut) : [node.stroke];
  const states = strokes.map((stroke): SvgTextNode => copied(origins, node, { ...node, stroke }));
  // An amount added onto a spacing is added onto the most it is otherwise given or rests at.
  const spacingOf = (prop: string, rest: number): number | undefined => {
    const lengths = (values: readonly Value[]) => lengthsOf(values, prop, em, leftOut);
    const given = lengths(valuesAt(moves, prop));
    const added = addedTo(moves, prop, lengths);
    return given.length === 0 && added === 0 ? undefined : Math.max(rest, ...given) + added;
  };
  const restLetter = resolveScreenLength(node.style?.letterSpacing ?? 0, 1);
  const letter = spacingOf('letter-spacing', restLetter);
  const word = spacingOf('word-spacing', 0);
  if (sizes.length === 0 && letter === undefined && word === undefined) return states;
  const frame = poseFrameOf(node);
  const boxes = states.map((state): SvgPathNode => {
    const largest = Math.max(0, ...sizes);
    const fromZero = largest > 0 && resolveTextStyle(state.style).fontSize === 0;
    const measured = fromZero ? { ...state, style: { ...state.style, fontSize: DEFAULT_FONT_SIZE } } : state;
    const { box, pxReach } = grownLines(measured, textInkBox(measured, fromZero ? undefined : layoutOf), largest, { letter: letter ?? restLetter, word: word ?? 0 });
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
  const stated = (node as FramedLeaf).ownStrokeAttrs;
  const takes = (prop: string): boolean => {
    return prop === 'fill' ? fill === true
    : STROKE_PROPS.has(prop) ? stroke === true && !stated?.includes(prop)
    : prop === 'font-size' ? style?.fontSize == null
    : prop === 'letter-spacing' ? !style?.letterSpacing
    // A text node has no word spacing of its own, so it always takes its group's.
    : prop === 'word-spacing';
  };
  return new Map([...above].filter(([prop]) => takes(prop)));
}

/** What every state framing makes reads alike. */
interface StateContext { movesOf: ReadonlyMap<string, Moves>; layoutOf: TextLayoutOf | undefined; origins: Origins; leftOut: LeftOut }

/**
 * `nodes` with each leaf the clip moves followed by copies of it in the states that bound what it inks. `above` is
 * what their group's moves pass down, and `sizes` each font size in effect there, at rest or animated.
 */
function withStates(nodes: readonly SvgNode[], c: StateContext, above: Moves = STILL, sizes: readonly number[] = [DEFAULT_FONT_SIZE]): SvgNode[] {
  return nodes.flatMap((given): SvgNode[] => {
    const own = c.movesOf.get(given.id ?? '') ?? STILL;
    const moves: Moves = new Map([...inheritedBy(given, above), ...own]);
    if (moves.size === 0 && given.kind !== 'group') return [given];
    const node = given.hidden && shows(own) ? copied(c.origins, given, { ...given, hidden: false }) : given;
    if (node.kind === 'group') {
      // Its font sizes go down resolved, so a child taking them does not take a relative one against itself again.
      const font = moves.get('font-size');
      const resolve = (values: readonly Value[]) => fontSizesOf(values, sizes, c.leftOut);
      const resolved = resolve(font?.values ?? []);
      const additions = font?.additions.map(resolve) ?? [];
      const down: Moves = font ? new Map([...moves, ['font-size', { values: resolved, additions }]]) : moves;
      return [{ ...node, children: withStates(node.children, c, down, [...new Set([...sizes, ...resolved])]) } satisfies SvgGroupNode];
    }
    if (node.hidden || node.kind === 'image') return [node];
    return [node, ...(node.kind === 'path' ? pathStates(node, moves, pathEm(moves, sizes, c.leftOut), c.leftOut) : textStates(node, moves, sizes, c))];
  });
}

/**
 * The box around all `nodes`, their text as it is written (`withTextMode`), ink as `plan` plays them: at rest, and with each value its tracks give what changes ink
 * (path data, a stroke's width and corners, a font size, letter and word spacing) and whether a node shows. A value an easing overshoots
 * to counts. Undefined where no track changes any, so the box at rest is the box.
 */
export function framedOverPlan(
  nodes: readonly SvgNode[], { tracks }: ClipPlan, layoutOf: TextLayoutOf | undefined, warn: (message: string) => void = () => {},
  viewport: { width?: number; height?: number } = {},
): Rect | undefined {
  const movesOf = new Map<string, Map<string, Move>>();
  for (const track of tracks) {
    if (!INK_PROPS.has(track.prop)) continue;
    const moves = movesOf.get(track.id) ?? movesOf.set(track.id, new Map()).get(track.id)!;
    const move = moves.get(track.prop) ?? { values: [], additions: [] };
    if (track.composite === 'add') move.additions.push(valuesOf(track));
    else move.values.push(...valuesOf(track));
    moves.set(track.prop, move);
  }
  if (movesOf.size === 0) return undefined;
  const origins: Origins = new WeakMap();
  const traced = layoutOf && ((node: SvgTextNode) => layoutOf(origins.get(node) ?? node));
  const leftOut: LeftOut = (prop, value) => warn(`${prop} "${value}" is in a unit the automatic viewBox cannot resolve; the frame leaves it out`);
  return fitSvgBounds(strokesAsWritten(withStates(withFramesWrapped(nodes), { movesOf, layoutOf: traced, origins, leftOut })), traced, viewport);
}
