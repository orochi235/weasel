/** What every branch symbol is built from: its types, where its ports go, and
 *  the diamond each one falls back to. */
import type { DataNode, NodeStyle } from '../dataTypes';
import type { DataMark } from '../marks';
import type { PortAnchor, PortSpec } from '../types';
import { splitProblem } from './check';
import { isControl, stageStyle } from './draw';
import type { EffectPipeline, EffectPort, EffectStage } from './types';
import { getOwn } from '@weasel-js/registry';
import { lerp } from '@weasel-js/geom';
import { estimatedLineHeight, estimatedWidth } from '../rowMeasure';

/** What a branch symbol draws: a data node without its id or style, which the look adds. */
export type BranchNode = Pick<DataNode, 'outline' | 'lines' | 'rows' | 'ports' | 'marks' | 'width' | 'height' | 'padding'>;
const EDITOR_PORTS = Symbol('editor ports');

export const withEditorPorts = <T extends object>(options: T) => ({ ...options, [EDITOR_PORTS]: true as const });
export const hasEditorPorts = (options: object | undefined): boolean =>
  getOwn(options as Readonly<Record<PropertyKey, unknown>> | undefined, EDITOR_PORTS) === true;

/** How a look wants a branch symbol drawn. */
export interface BranchOptions {
  /** Which way the signal runs through the symbol: in on the left and out on
   *  the right, or, for `'down'`, in at the top and out at the bottom. Default `'right'`. */
  direction?: 'right' | 'down';
  /** The edge control inputs enter by: the side the stages driving them sit
   *  on, `'top'` or `'bottom'` along a row and `'left'` or `'right'` down a
   *  column. A side the signal runs through counts as the default, `'top'`
   *  along a row and `'left'` down a column. */
  controlSide?: 'top' | 'bottom' | 'left' | 'right';
  /** The style the look draws the stage's node in: lines, dots and ticks
   *  take its `text` color. Default `stageStyle(stage)`. */
  style?: NodeStyle;
  /** The colors of a `bar`'s bands and a `crossover`'s curves, lowest
   *  first, repeating. Default a palette of four, or for a bypassed stage
   *  `style.stroke` for every band; an empty list is taken as left out. */
  tints?: readonly string[];
}
/** The options `flowing` hands the row form of a symbol it turns down a column: marked `turned`, so what stays
 *  upright through the turn, its text, is laid out for the column it will run down. */
export type RowOptions = BranchOptions & { readonly turned?: true };
/** Whether `options` draw the row form of a symbol about to be turned down a column. */
export const isTurned = (options: BranchOptions | undefined): boolean => (options as RowOptions | undefined)?.turned === true;
/** Draws one decision stage, with a port for each of its inputs and outputs. */
export type BranchSymbol = (stage: EffectStage, pipeline: EffectPipeline, options?: BranchOptions) => BranchNode;

export type Side = 'left' | 'top' | 'right' | 'bottom';
/** Puts ports along one side of a symbol, in order. */
export type Place = (ports: readonly EffectPort[], side: Side) => PortSpec[];

/** The `i`th of `n` points spread evenly along one side of the box. */
function along(side: Side, i: number, n: number): PortAnchor {
  const t = (i + 1) / (n + 1);
  if (side === 'left') return { u: 0, v: t };
  if (side === 'right') return { u: 1, v: t };
  return side === 'top' ? { u: t, v: 0 } : { u: t, v: 1 };
}

/** Ports spread evenly along a side of the box. */
export const spread: Place = (ports, side) => ports.map((p, i) => ({ id: p.id, type: p.type, at: along(side, i, ports.length) }));

/** The point `t` of the way along a polyline in the unit square, by length. */
export function alongLine(points: readonly (readonly [number, number])[], t: number): PortAnchor {
  const lengths = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i]![0], p[1] - points[i]![1]));
  let left = t * lengths.reduce((a, b) => a + b, 0);
  for (const [i, len] of lengths.entries()) {
    if (left <= len || i === lengths.length - 1) {
      const k = len === 0 ? 0 : Math.min(left / len, 1);
      const [a, b] = [points[i]!, points[i + 1]!];
      return { u: lerp(a[0], b[0], k), v: lerp(a[1], b[1], k) };
    }
    left -= len;
  }
  return { u: points[0]![0], v: points[0]![1] };
}

/** A `Place` that spreads each side's ports along a polyline of its own. */
export const placeAlong = (sides: Readonly<Record<Side, readonly (readonly [number, number])[]>>): Place =>
  (ports, side) => ports.map((p, i) => ({ id: p.id, type: p.type, at: alongLine(sides[side], (i + 1) / (ports.length + 1)) }));

/** Inputs split into the signal (left) and what steers the branch (`controlSide`). */
export function inputs(
  stage: EffectStage, pipeline: EffectPipeline, options: BranchOptions | undefined, steer?: string, place: Place = spread,
): PortSpec[] {
  const { signal, steering } = splitInputs(stage, pipeline, steer);
  const side = options?.controlSide === 'bottom' ? 'bottom' : 'top';
  return [...place(signal, 'left'), ...place(steering, side)];
}

/** The stage's inputs as the signal and what steers the branch: control inputs, and `steer` where it is not the only input. */
function splitInputs(stage: EffectStage, pipeline: EffectPipeline, steer?: string): { signal: EffectPort[]; steering: EffectPort[] } {
  const all = stage.inputs ?? [];
  const steering = all.filter((p) => isControl(pipeline, p.type) || (p.id === steer && all.length > 1));
  return { signal: all.filter((p) => !steering.includes(p)), steering };
}

/** The stage's title on the side of the symbol away from its control inputs,
 *  `gap` from that edge: under it, or over it when control comes from below. */
export const title = (stage: EffectStage, options: BranchOptions | undefined, gap = 4): DataMark =>
  (options?.controlSide === 'bottom'
    ? { text: stage.title, at: { u: 0.5, v: 0 }, self: { u: 0.5, v: 1 }, offset: { x: 0, y: -gap } }
    : { text: stage.title, at: { u: 0.5, v: 1 }, self: { u: 0.5, v: 0 }, offset: { x: 0, y: gap } });

/** The point `s` edges along the diamond's left half, from its top vertex (0) through its left one (1) to its bottom one (2). */
const onDiamondLeft = (s: number): PortAnchor => (s <= 1 ? { u: 0.5 - s / 2, v: s / 2 } : { u: (s - 1) / 2, v: s / 2 });

/**
 * Inputs on a diamond whose control comes from below, as points on its drawn outline. Signals are centered on the
 * left vertex, `1 / n` of an edge apart, so they stay within half an edge of it. Controls spread along the left half
 * below the lowest signal (below the left vertex when there is none), short of the bottom vertex, which is the
 * second exit's. So every signal sits above every control and no two inputs share a point, for any counts.
 */
function belowDiamond(signal: readonly EffectPort[], steering: readonly EffectPort[]): PortSpec[] {
  const ns = signal.length;
  const signalAt = (i: number) => 1 + (i - (ns - 1) / 2) / Math.max(ns, 1);
  const lowest = ns > 0 ? signalAt(ns - 1) : 1;
  const step = (2 - lowest) / (steering.length + 1);
  return [
    ...signal.map((p, i) => ({ id: p.id, type: p.type, at: onDiamondLeft(signalAt(i)) })),
    ...steering.map((p, j) => ({ id: p.id, type: p.type, at: onDiamondLeft(lowest + (j + 1) * step) })),
  ];
}

/** Two exits leave by the right vertex and by the bottom one, or the top
 *  when that faces the wire better and no input holds it. Control from below enters by the lower-left edge. */
export const diamond: BranchSymbol = (stage, pipeline, options) => {
  const exits = stage.outputs ?? [];
  const split = options?.controlSide === 'bottom' ? splitInputs(stage, pipeline) : undefined;
  const ins = split ? belowDiamond(split.signal, split.steering) : inputs(stage, pipeline, options);
  const topFree = !ins.some((p) => p.at.v === 0);
  const out: PortSpec[] = exits.length === 2
    ? [
        { id: exits[0]!.id, type: exits[0]!.type, at: { u: 1, v: 0.5 } },
        { id: exits[1]!.id, type: exits[1]!.type, at: { u: 0.5, v: 1 }, ...(topFree ? { sites: [{ u: 0.5, v: 0 }] } : {}) },
      ]
    : spread(exits, 'right');
  return { outline: 'diamond', lines: [stage.title], ports: [...ins, ...out] };
};

const BAND_TINTS = ['#c58bff', '#6fb3ff', '#5ad07f', '#f2c14e'];

export const styleOf = (stage: EffectStage, options: BranchOptions | undefined): NodeStyle => options?.style ?? stageStyle(stage);

/** The colors a symbol draws its bands in, lowest first. */
export const tintsOf = (stage: EffectStage, options: BranchOptions | undefined): readonly string[] =>
  (options?.tints?.length ? options.tints : undefined) ?? (stage.bypassed === true ? [styleOf(stage, options).stroke] : BAND_TINTS);

/** Whether the stage has a sound split to band. */
export const canBand = (stage: EffectStage): stage is EffectStage & { split: NonNullable<EffectStage['split']> } =>
  stage.split !== undefined && splitProblem(stage) === null;

/** Whether the stage has exactly two exits, as a `switch` and a `comparator` need. */
export const twoExits = (stage: EffectStage): boolean => (stage.outputs ?? []).length === 2;

/** Each exit of a banded symbol on the right edge, at the middle of its band, lowest at the bottom. */
export const bandExits = (exits: readonly EffectPort[]): PortSpec[] =>
  exits.map((p, i) => ({ id: p.id, type: p.type, at: { u: 1, v: 1 - (i + 0.5) / exits.length } }));

/** Between a cut label moved off its cut and the cut, in px. */
const CUT_LIFT = 2;
/** The least room between two cut labels along the cut axis, in px. */
const CUT_SPACE = 2;
/** How much longer a banded symbol grows each time its cut labels find no clear arrangement. */
const CUT_GROWTH = 1.125;

/** A banded symbol's length along its cut axis and its cut labels. */
export interface BandLayout {
  /** The box's length along the axis its bands stack on: its height along a row. */
  length: number;
  labels: DataMark[];
}

/** A cut label's placement: where on its cut it is pinned (`self`, 0.5 centered, 1 ending at it, 0 starting at it)
 *  and how far along the axis it is moved off. */
type CutPlace = readonly [self: number, shift: number];
const CUT_PLACES: readonly CutPlace[] = [[0.5, 0], [1, -CUT_LIFT], [0, CUT_LIFT]];

/** The span a label `extent` long covers along the axis, pinned to `y` by `place`. */
const spanOf = (y: number, extent: number, [self, shift]: CutPlace): readonly [number, number] =>
  [y + shift - self * extent, y + shift + (1 - self) * extent];

/** The first placement of each label, centered tried first, whose spans clear every inlet and one another. */
function placeCuts(ys: readonly number[], extents: readonly number[], inlets: readonly number[], choices: readonly CutPlace[]): CutPlace[] | null {
  const chosen: CutPlace[] = [];
  const spans: (readonly [number, number])[] = [];
  const fits = (span: readonly [number, number]) =>
    inlets.every((y) => y <= span[0] || y >= span[1])
    && spans.every(([lo, hi]) => span[1] + CUT_SPACE <= lo || span[0] >= hi + CUT_SPACE);
  const search = (k: number): boolean => {
    if (k === ys.length) return true;
    for (const place of choices) {
      const span = spanOf(ys[k]!, extents[k]!, place);
      if (!fits(span)) continue;
      chosen.push(place);
      spans.push(span);
      if (search(k + 1)) return true;
      chosen.pop();
      spans.pop();
    }
    return false;
  };
  return search(0) ? chosen : null;
}

/** The extent and label positions that leave the cut axis clear. */
export function fitCutLabels(
  fractions: readonly number[], extents: readonly number[], inlets: readonly number[], least: number,
  choices: readonly CutPlace[] = CUT_PLACES,
): { length: number; places: CutPlace[] } {
  const atLength = (length: number) => placeCuts(fractions.map((f) => f * length), extents, inlets.map((f) => f * length), choices);
  let length = least;
  let previous = length;
  let places = atLength(length);
  while (places === null) {
    previous = length;
    length = Math.ceil(length * CUT_GROWTH);
    places = atLength(length);
  }
  // Centered labels with no inlets only gain clearance as their cuts move apart.
  if (choices === centeredCut && inlets.length === 0) {
    while (length - previous > 1) {
      const mid = Math.floor((previous + length) / 2);
      const fit = atLength(mid);
      if (fit === null) previous = mid;
      else {
        length = mid;
        places = fit;
      }
    }
  }
  return { length, places };
}

export const centeredCut = [[0.5, 0]] as const;

/**
 * A banded symbol's cut values, at its signal edge beside each cut, and the length along the cut axis that leaves
 * them clear: each centered on its cut where that is clear, else just above or below it, so that no label covers a
 * signal inlet among `ports` (whose wire meets the edge there) or another label. Where no arrangement is clear at a
 * length, the box grows, which spreads cuts and inlets apart in proportion while the labels keep their size, so one
 * always is. `least` is the shortest the box may be. A label's extent along the axis is its line height along a
 * row; on a symbol turned down a column (`turned`) its text stays upright, so it is the text's width. Text is
 * measured by estimate, at the default size, since a symbol has no measurer.
 */
export function bandLayout(
  cuts: readonly number[], n: number, least: number, ports: readonly PortSpec[], turned: boolean,
): BandLayout {
  const texts = cuts.map(String);
  const extents = texts.map((t) => (turned ? estimatedWidth(t, undefined) : estimatedLineHeight(undefined)));
  const fractions = ports.filter((p) => p.at.u === 0).map((p) => p.at.v);
  const vs = cuts.map((_, k) => 1 - (k + 1) / n);
  const { length, places } = fitCutLabels(vs, extents, fractions, least);
  const labels = texts.map((text, k): DataMark => {
    const [self, shift] = places[k]!;
    return { text, at: { u: 0, v: vs[k]! }, self: { u: 1, v: self }, offset: { x: -10, y: shift } };
  });
  return { length, labels };
}

/** A filled dot of radius `r` at (`cx`, `cy`), in the unit square. */
export const dot = (cx: number, cy: number, r: number): string =>
  `M${cx - r} ${cy} A${r} ${r} 0 1 0 ${cx + r} ${cy} A${r} ${r} 0 1 0 ${cx - r} ${cy} Z`;
