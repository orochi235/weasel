/**
 * What every animated-SVG writer decides alike: which tracks it can write and on which node, how
 * long a pass is and how often it plays, each key's value as text, and how its own markup joins the
 * caller's decoration.
 */
import type { Clip, ClipKey, ClipSampledTrack, ClipTrack } from '@weasel-js/animator';
import { multiply, pathFromD } from '@weasel-js/geom';
import { serializeSvg } from '../write/serialize';
import type { SerializeOptions } from '../write/serializeOptions';
import { smilKind, STACKS } from '../smil/smilValues';
import { framedContentOf } from '../geometry/framedPath';
import { inSeatFrame } from '../stroke/seatCut';
import { trimCuts, withTrimsDrawn } from '../stroke/trimmedStroke';
import { withTextMode } from '../text/textModes';
import { IDENTITY_MATRIX, type SvgNode, type SvgPathNode, type SvgStroke } from '../types';
import { transformSplit } from '../binder/transformTarget';
import { keysWithin } from './cutKeys';
import { fineText, numText, stepsPastBudget, stepsPastBudgetWarning } from './easing';
import { framedOverPlan } from './framing';
import { groupReachesIn, type GroupReach } from './reach';
import { lerpFor, scaleValueFor } from './lerpFor';
import { withOwnPaints } from './ownPaints';
import { dashTracksOf, drawnSubpathsOf, holdsFractions, trimEdgesOf, trimmedIdOf, trimsByLength, writesOnePath } from './trim';

/** Where a writer reports what it could not write as given. */
export type Warn = (message: string) => void;

/** The formats the writers sharing this plan write. */
export type ClipFormat = 'CSS' | 'SMIL' | 'Lottie';

/** A key of a planned track, with its value as the document writes it. */
export interface Frame { t: number; value: ClipKey['value']; text: string; easing: ClipKey['easing'] }

/** One track a writer writes, on node `id`'s `prop`. */
export interface PlannedTrack {
  id: string;
  prop: string;
  /** The key it holds throughout, where it never moves. */
  still?: Frame;
  /** Its keys, held out to 0 and the duration where they stop short of them; empty where `still`. */
  frames: Frame[];
  /** `'add'` where its values add onto what is beneath it, as SMIL's additive="sum" and CSS's
   *  `animation-composition: add` do; such a track is never `still`, since a static value does not add. */
  composite?: 'add';
}

/** A clip worked out once into the tracks every writer writes, with its timing. */
export interface ClipPlan {
  /** One pass, in ms. */
  duration: number;
  /** How many passes play: `Infinity` for a clip that loops. */
  passes: number;
  tracks: PlannedTrack[];
}

/** The decoration a writer adds to the document. */
export interface Written { style?: string; childrenOf?(id: string): string | undefined }

/** Each id in `nodes`, with the kind of node that has it. */
export function nodeKindsIn(nodes: readonly SvgNode[], out = new Map<string, SvgNode['kind']>()): Map<string, SvgNode['kind']> {
  for (const node of nodes) {
    if (node.id !== undefined) out.set(node.id, node.kind);
    if (node.kind === 'group') nodeKindsIn(node.children, out);
  }
  return out;
}

/** The properties SVG lets CSS and SMIL animate on any element. */
const PRESENTATION = new Set([
  'opacity', 'fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-opacity', 'stroke-width', 'stroke-dasharray',
  'stroke-dashoffset', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'visibility', 'display', 'color',
  'font-family', 'font-size', 'font-style', 'font-weight', 'letter-spacing', 'word-spacing', 'text-decoration',
]);

/** What each format can animate on a node of each kind, as the writers write that node. */
const CARRIES: Record<ClipFormat, Partial<Record<SvgNode['kind'], ReadonlySet<string>>>> = {
  CSS: { path: new Set([...PRESENTATION, 'd']), group: PRESENTATION, text: PRESENTATION, image: PRESENTATION },
  SMIL: { path: new Set([...PRESENTATION, 'd']), group: PRESENTATION, text: PRESENTATION, image: PRESENTATION },
  Lottie: { path: new Set(['opacity', 'trim.start', 'trim.end']) },
};

/** The element a node of each kind is written as, for warnings. */
const ELEMENTS: Record<SvgNode['kind'], string> = { path: 'a path', group: 'a group', text: 'text', image: 'an image' };

/**
 * Dash properties, written to 7 decimals: a trim's dash is measured on `pathLength="1"`, where 4
 * decimals would place its edges only to 1e-4 of the path's length.
 */
const FINE = new Set(['stroke-dasharray', 'stroke-dashoffset']);

/** A key's value as `prop` takes it, or null where it has no text form. */
export function valueText(prop: string, value: ClipKey['value']): string | null {
  const text = FINE.has(prop) ? fineText : numText;
  // The inverse of `smilValue`, which reads display as 1 or 0 and a dash of none as the empty list.
  const kind = smilKind(prop);
  if (kind === 'display' && typeof value === 'number') return value === 0 ? 'none' : 'inline';
  if (kind === 'dashes' && Array.isArray(value) && value.length === 0) return 'none';
  if (typeof value === 'number') return text(value);
  if (typeof value === 'string') return value;
  if (!Array.isArray(value) || (kind === 'color' && value.length !== 4) || !value.every((v) => typeof v === 'number')) return null;
  if (kind === 'color') {
    const [r, g, b, a] = value as number[];
    return `rgba(${[r * 255, g * 255, b * 255].map(numText).join(', ')}, ${numText(a)})`;
  }
  return (value as number[]).map(text).join(' ');
}

/** `frames` held out to 0 and `duration` where they stop short of them. */
function heldOut(frames: Frame[], duration: number): Frame[] {
  const first = frames[0];
  const last = frames[frames.length - 1];
  return [
    ...(first.t > 0 ? [{ ...first, t: 0, easing: undefined }] : []),
    ...frames,
    ...(last.t < duration ? [{ ...last, t: duration, easing: undefined }] : []),
  ];
}

/** The key a track shows at 0: its last key there, else its first. */
function frameAtStart(frames: readonly Frame[]): Frame {
  let i = 0;
  while (i + 1 < frames.length && frames[i + 1].t <= 0) i++;
  return frames[i];
}

/** `onWarn`, saying each message once. */
export function createWarnOnce(onWarn: Warn | undefined): Warn {
  const said = new Set<string>();
  return (message) => {
    if (said.has(message)) return;
    said.add(message);
    onWarn?.(message);
  };
}

const TRIM_EDGE = /^(.*)\.(trim\.(?:start|end))$/;

/**
 * A track target split into its node id and property: a trim edge's property is `trim.start` or
 * `trim.end`, as `dashTracksOf` reads it, and any other is the part after the last dot, so an id may
 * hold dots. Null where there is no dot.
 */
function targetOf(target: string): [id: string, prop: string] | null {
  const edge = TRIM_EDGE.exec(target);
  if (edge) return [edge[1], edge[2]];
  const dot = target.lastIndexOf('.');
  return dot < 0 ? null : [target.slice(0, dot), target.slice(dot + 1)];
}

/** How long a written pass of a clip is and how often it plays. */
export interface ClipTiming { duration: number; passes: number }

/**
 * The timing of `clip` as given: its duration, else its last key. A clip whose duration is null plays for good on
 * one pass, which no second pass follows whatever `loop` says, holding its last value: it is written to its last key,
 * once.
 */
export function clipTimingOf(clip: Clip): ClipTiming {
  let last = 0;
  for (const track of clip.tracks) if (track.kind === 'sampled') for (const k of track.keys) last = Math.max(last, k.t);
  if (clip.duration === null) return { duration: last, passes: 1 };
  const passes = clip.loop === true ? Infinity : typeof clip.loop === 'number' ? Math.max(1, clip.loop) : 1;
  return { duration: clip.duration ?? last, passes };
}

/** The tracks that can contribute at their declared strength in this format. */
export function writableTracks(clip: Clip, duration: number, format: ClipFormat, warn: Warn): Clip {
  const tracks = clip.tracks.flatMap((track): ClipTrack[] => {
    if (track.kind !== 'sampled' || !track.target || !track.keys.length) return [track];
    const { target, weight } = track;
    if (weight === 0) return [];
    const prop = targetOf(target)?.[1];
    if (prop === undefined || transformSplit(target)) return [track];
    const adds = track.composite === 'add';
    if (adds && (format === 'Lottie' || !STACKS.has(smilKind(prop)) || !(duration > 0))) {
      const why = duration > 0 ? `which ${format} cannot add for it` : 'which a clip of no duration cannot carry';
      warn(`${target} adds onto the ${prop} beneath it, ${why}; it is skipped`);
      return [];
    }
    if (weight === undefined || weight === 1) return [track];
    if (adds && typeof weight === 'number' && Number.isFinite(weight)) {
      const values = track.keys.map((key) => scaleValueFor(prop, key.value, weight));
      if (values.every((value) => value !== null)) {
        return [{ ...track, weight: 1, keys: track.keys.map((key, i) => ({ ...key, value: values[i]! })) }];
      }
    }
    const weighting = Array.isArray(weight) ? 'mixes with what is beneath it by a weight that moves' : `has weight ${String(weight)}`;
    warn(`${target} ${weighting}, which ${format} cannot carry; it is skipped`);
    return [];
  });
  return { ...clip, tracks };
}

const pastEndWarning = (target: string, duration: number): string => `${target} has no key before the clip ends at ${numText(duration)} ms; it is skipped`;

/**
 * The tracks of `clip` a writer in `format` can put on the nodes in `kinds` (see `nodeKindsIn`),
 * warning through `warn` for each it cannot. `reaches` says what can move each node written as a group
 * of elements (see `groupReachesIn`). `timing` is the clip's as given (see `clipTimingOf`), which tracks removed
 * before planning do not shorten.
 */
export function planClip(
  clip: Clip, kinds: ReadonlyMap<string, SvgNode['kind']>, format: ClipFormat, warn: Warn, reaches: ReadonlyMap<string, GroupReach> = new Map(),
  timing: ClipTiming = clipTimingOf(clip),
): ClipPlan {
  const { duration, passes } = timing;
  const eligible = writableTracks(clip, duration, format, warn);
  const sampled = eligible.tracks.filter((t): t is ClipSampledTrack => t.kind === 'sampled');
  if (sampled.length < eligible.tracks.length) warn(`the clip has event or nested timeline tracks, which ${format} cannot carry; they are skipped`);
  const tracks: PlannedTrack[] = [];
  for (const track of sampled) {
    const target = track.target;
    if (target === undefined || track.keys.length === 0) continue;
    if (transformSplit(target)) {
      warn(`${target} moves a transform, which this writer does not write yet; it is skipped`);
      continue;
    }
    const split = targetOf(target);
    if (!split) {
      warn(`${target} names no property after its node id; it is skipped`);
      continue;
    }
    const [id, prop] = split;
    const kind = kinds.get(id);
    if (kind === undefined) {
      warn(`the clip moves #${id}, which no node has; its tracks are skipped`);
      continue;
    }
    if (!CARRIES[format][kind]?.has(prop)) {
      warn(`${target} moves ${prop}, which ${format} cannot animate on ${ELEMENTS[kind]}; it is skipped`);
      continue;
    }
    const reach = reaches.get(id);
    if (reach && !reach.through.has(prop)) {
      warn(`${target} moves ${prop}, which ${format} cannot animate on ${reach.as}; it is skipped`);
      continue;
    }
    const adds = track.composite === 'add';
    const keys = keysWithin(track.keys, duration, (a, b, k) => lerpFor(prop, a, b, k));
    if (keys.length === 0) {
      warn(pastEndWarning(target, duration));
      continue;
    }
    // CSS writes steps as steps(n); the others write them out as points, up to a budget.
    const many = format === 'CSS' ? null : keys.map((k) => stepsPastBudget(k.easing)).find((n) => n !== null);
    if (many) warn(stepsPastBudgetWarning(target, many, format));
    const texts = keys.map((k) => valueText(prop, k.value));
    if (texts.some((v) => v === null)) {
      warn(`${target} holds a value ${format} cannot write; it is skipped`);
      continue;
    }
    const frames = keys.map((k, i): Frame => ({ t: k.t, value: k.value, text: texts[i]!, easing: k.easing }));
    // An adding track that never moves is written as an animation holding its value, as only an animation adds.
    if (adds) tracks.push({ id, prop, frames: heldOut(keys.length === 1 ? [frameAtStart(frames)] : frames, duration), composite: 'add' });
    else if (keys.length === 1 || !(duration > 0)) tracks.push({ id, prop, still: frameAtStart(frames), frames: [] });
    else tracks.push({ id, prop, frames: heldOut(frames, duration) });
  }
  return { duration, passes, tracks };
}

/** `#label`'s stroke losing `dropped` in a writer: the warning every writer gives alike. */
export function strokeLossWarning(label: string, dropped: readonly string[]): string {
  return `${label}'s stroke has ${dropped.join(', ')}, which this writer does not write; the stroke is written without`;
}

/** A trim on `#label`, which has no stroke: the warning every writer gives alike. */
export function strokelessTrimWarning(label: string): string {
  return `${label}'s trim tracks move a stroke it does not have; they are skipped`;
}

/** `nodes` with `edit` applied to each path node whose id is in `ids`. */
function withPathsEdited(nodes: readonly SvgNode[], ids: ReadonlySet<string>, edit: (node: SvgPathNode) => SvgPathNode): SvgNode[] {
  return nodes.map((n) => (n.kind === 'group' ? { ...n, children: withPathsEdited(n.children, ids, edit) }
    : n.kind === 'path' && n.id !== undefined && ids.has(n.id) ? edit(n) : n));
}

/** The path nodes under `nodes`, by id. */
export function pathsIn(nodes: readonly SvgNode[], out = new Map<string, SvgPathNode>(), parent = IDENTITY_MATRIX): Map<string, SvgPathNode> {
  for (const n of nodes) {
    if (n.kind === 'group') pathsIn(n.children, out, n.transform ? multiply(parent, n.transform) : parent);
    else if (n.kind === 'path' && n.id !== undefined) out.set(n.id, inSeatFrame(n, parent));
  }
  return out;
}

const DASH_PROPS: ReadonlySet<string> = new Set(['stroke-dasharray', 'stroke-dashoffset']);

const bareStroke = ({ trim: _trim, dash: _dash, dashOffset: _offset, ...rest }: SvgStroke): SvgStroke => rest;

/** Why a trim on `id`, whose edges' tracks are `tracks`, cannot be drawn as a dash; null where it can. */
function trimRefusal(
  id: string, node: SvgPathNode | undefined, kind: SvgNode['kind'], tracks: readonly ClipTrack[], d: readonly ClipKey[] | undefined,
): string | null {
  if (tracks.some((t) => t.kind === 'sampled' && !holdsFractions(t.keys))) return `#${id}'s trim holds a value that is not a number; its trim tracks are skipped`;
  if (!node) return `#${id}'s trim is drawn as a dash along one <path>, but the node is ${ELEMENTS[kind]}; its trim tracks are skipped`;
  if (!node.stroke) return strokelessTrimWarning(`#${id}`);
  if (!writesOnePath({ ...node, stroke: bareStroke(node.stroke) })) {
    return `#${id}'s trim is drawn as a dash along one <path>, but the node is not written as one; its trim tracks are skipped`;
  }
  const { markerStart, markerMid, markerEnd } = node.stroke;
  if (markerStart ?? markerMid ?? markerEnd) return `#${id}'s trim is drawn as a dash, which SVG leaves the stroke's markers out of; its trim tracks are skipped`;
  // A dash starts again on each subpath of the path as it is at every time, a morph's included.
  const shapes = [node, ...(d ?? []).filter((k) => typeof k.value === 'string').map((k) => ({ ...node, path: pathFromD(k.value as string) }))];
  if (shapes.some((shape) => drawnSubpathsOf(shape) > 1)) return `#${id}'s trim is drawn as a dash along one <path>, which SVG starts again on each of its subpaths; its trim tracks are skipped`;
  return null;
}

/**
 * The trims of `clip` as dashes a writer can draw, and `nodes` ready to carry them: each trimmed
 * node's own trim and dash come off its stroke, its own trim becoming where an edge with no track
 * rests. A trim on a node that is not one stroked `<path>` is skipped with a warning; one on an id
 * no node has is left for `planClip` to warn about.
 */
function withTrimsAsDashes(
  nodes: readonly SvgNode[], given: Clip, duration: number, format: ClipFormat, warn: Warn,
): { nodes: SvgNode[]; clip: Clip; trimmed: ReadonlySet<string> } {
  // An edge that starts after the pass never plays in it: it rests at the node's own trim, as an edge with no track.
  const clip = { ...given, tracks: given.tracks.filter((t) => {
    if (trimmedIdOf(t) === undefined) return true;
    const { target, keys } = t as ClipSampledTrack;
    if (keys[0].t > duration) {
      warn(pastEndWarning(target!, duration));
      return false;
    }
    // The dash is keyed through steps it cannot carry as they are.
    const many = keys.map((k) => stepsPastBudget(k.easing)).find((n) => n !== null);
    if (many) warn(stepsPastBudgetWarning(target!, many, format));
    return true;
  }) };
  const paths = pathsIn(nodes);
  const kinds = nodeKindsIn(nodes);
  const refused = new Set<string>();
  const kept = new Set<string>();
  const dOf = (id: string): ClipKey[] | undefined => {
    const track = clip.tracks.find((t) => t.kind === 'sampled' && t.target !== undefined && !TRIM_EDGE.test(t.target)
      && targetOf(t.target)?.[0] === id && targetOf(t.target)?.[1] === 'd');
    return (track as ClipSampledTrack | undefined)?.keys;
  };
  for (const id of new Set(clip.tracks.map(trimmedIdOf))) {
    const kind = id === undefined ? undefined : kinds.get(id);
    if (id === undefined || kind === undefined) continue;
    const node = paths.get(id);
    const refusal = trimRefusal(id, node, kind, clip.tracks.filter((t) => trimmedIdOf(t) === id), dOf(id));
    if (refusal) {
      warn(refusal);
      refused.add(id);
      continue;
    }
    kept.add(id);
    if (node!.stroke!.dash?.length) warn(strokeLossWarning(`#${id}`, ['dashes']));
  }
  // One dash cannot draw both: a node's own dash tracks give way to its trim, as its own dash does.
  const tracks = clip.tracks.filter((t) => {
    if (refused.has(trimmedIdOf(t) ?? '')) return false;
    const split = t.kind === 'sampled' && t.target !== undefined ? targetOf(t.target) : null;
    if (!split || !kept.has(split[0]) || !DASH_PROPS.has(split[1])) return true;
    warn(`#${split[0]}'s ${split[1]} track gives way to its trim, which is drawn as a dash; it is skipped`);
    return false;
  });
  const restOf = (id: string) => {
    const node = paths.get(id);
    return node && trimEdgesOf(node);
  };
  const { clip: lowered, trimmed } = dashTracksOf(trimsByLength({ ...clip, tracks }, (id) => paths.get(id), dOf), restOf);
  return { nodes: withPathsEdited(nodes, kept, (n) => ({ ...n, stroke: bareStroke(n.stroke!) })), clip: lowered, trimmed };
}

/** Why a `d` track on `node` cannot be written onto its one `<path>`; null where it can. */
function morphRefusal(id: string, node: SvgPathNode): string | null {
  const head = `#${id}'s d is animated on one <path>, but`;
  if (!writesOnePath(node)) return `${head} the node is written as an outline or as more than one element; its d track is skipped`;
  const { path, stroke } = framedContentOf(node) ?? node;
  if (stroke && trimCuts(path, stroke)) return `${head} its stroke's trim is drawn into that path's geometry; its d track is skipped`;
  return null;
}

/** `clip` less each `d` track on a path node whose `d` a writer cannot animate (see `morphRefusal`), warning for each. */
function withoutUnwritableMorphs(nodes: readonly SvgNode[], clip: Clip, warn: Warn): Clip {
  const paths = pathsIn(nodes);
  const tracks = clip.tracks.filter((track) => {
    const split = track.kind === 'sampled' ? targetOf(track.target ?? '') : null;
    const node = split?.[1] === 'd' ? paths.get(split[0]) : undefined;
    const refusal = node && morphRefusal(split![0], node);
    if (refusal) warn(refusal);
    return !refusal;
  });
  return tracks.length === clip.tracks.length ? clip : { ...clip, tracks };
}

/**
 * `nodes` written by `serializeSvg` with `clip` added in `format` by `write`, given the plan of
 * what it can carry. Trim tracks are lowered first (see `dashTracksOf`) and their nodes drawn on
 * `pathLength="1"`; a `d` track on a path not written as one `<path>` of its own geometry is skipped. With no `viewBox` given, the document frames all the clip inks (`framedOverPlan`). Each warning is said once through `opts.onWarn`; `opts.decorate` is kept and
 * added to.
 */
export function serializeAnimated(
  given: SvgNode[], clip: Clip, opts: SerializeOptions, format: ClipFormat, write: (plan: ClipPlan, warn: Warn) => Written,
): string {
  const warn = createWarnOnce(opts.onWarn);
  const copies = copiesIn(given);
  const copied = withCopyTracks(clip, copies);
  // Timed before any track is lowered or refused, so none of that moves where the pass ends.
  const timing = clipTimingOf(copied);
  const { nodes, clip: dashed, trimmed } = withTrimsAsDashes(given, writableTracks(copied, timing.duration, format, warn), timing.duration, format, warn);
  const lowered = withoutUnwritableMorphs(nodes, dashed, warn);
  // Text is planned as what it is written as; `serializeSvg` says what that loses.
  const asWritten = withTextMode(nodes, opts.text ?? 'live', () => {}).nodes;
  // A node its own empty trim leaves out is written as nothing, so nothing of the clip can reach it.
  const drawn = nodeKindsIn(withTrimsDrawn(asWritten));
  const kinds = new Map([...nodeKindsIn(asWritten)].filter(([id]) => drawn.has(id)));
  const texts = new Set([...nodeKindsIn(nodes)].filter(([, kind]) => kind === 'text').map(([id]) => id));
  const decorated = opts.decorate;
  // A copy takes its source's decoration, which the written animation's then joins.
  const own = decorated && {
    ...decorated,
    attrsOf: (id: string) => decorated.attrsOf?.(id) ?? sourceOf(copies, id, (s) => decorated.attrsOf?.(s)),
    childrenOf: (id: string) => decorated.childrenOf?.(id) ?? sourceOf(copies, id, (s) => decorated.childrenOf?.(s)),
  };
  const plan = planClip(withOwnPaints(asWritten, lowered), kinds, format, warn, groupReachesIn(asWritten, texts), timing);
  const written = write(plan, warn);
  // What the plan animates on a group cascades into its children unless they state their own.
  const groupPaints = new Map<string, string[]>();
  for (const { id, prop } of plan.tracks) if (kinds.get(id) === 'group') groupPaints.set(id, [...(groupPaints.get(id) ?? []), prop]);
  const style = [own?.style, written.style].filter(Boolean).join('\n');
  const childrenOf = (id: string): string | undefined => {
    const children = [own?.childrenOf?.(id), written.childrenOf?.(id)].filter(Boolean).join('');
    return children || undefined;
  };
  return serializeSvg(nodes, {
    ...opts,
    viewBox: opts.viewBox ?? framedOverPlan(asWritten, plan, opts.textLayout, warn, opts),
    decorate: {
      ...own,
      ...(style ? { style } : {}),
      attrsOf: (id) => (trimmed.has(id) ? { ...own?.attrsOf?.(id), pathLength: '1' } : own?.attrsOf?.(id)),
      childrenOf,
      paintedOf: (id) => {
        const props = [...(own?.paintedOf?.(id) ?? []), ...(groupPaints.get(id) ?? [])];
        return props.length > 0 ? props : undefined;
      },
    },
  });
}

/** Each node of a copy in `nodes` (`copyOf`), by its id, with the id of the node it repeats. */
function copiesIn(nodes: readonly SvgNode[], out = new Map<string, string>()): Map<string, string> {
  for (const n of nodes) {
    if (n.id !== undefined && n.copyOf !== undefined) out.set(n.id, n.copyOf);
    if (n.kind === 'group') copiesIn(n.children, out);
  }
  return out;
}

/** What `read` gives the node `id` repeats, where `id` is a copy's. */
const sourceOf = <T>(copies: ReadonlyMap<string, string>, id: string, read: (source: string) => T | undefined): T | undefined => {
  const source = copies.get(id);
  return source === undefined ? undefined : read(source);
};

/** `clip` with each track that moves a node moving each copy of it too, as the canvas draws a copy of what moves. */
function withCopyTracks(clip: Clip, copies: ReadonlyMap<string, string>): Clip {
  if (copies.size === 0) return clip;
  const bySource = new Map<string, string[]>();
  for (const [copy, source] of copies) bySource.set(source, [...(bySource.get(source) ?? []), copy]);
  const tracks = clip.tracks.flatMap((t) => {
    const at = t.kind === 'sampled' && t.target !== undefined ? targetOf(t.target) : null;
    const repeats = at ? bySource.get(at[0]) ?? [] : [];
    return [t, ...repeats.map((copy) => ({ ...t, target: `${copy}.${at![1]}` }))];
  });
  return tracks.length === clip.tracks.length ? clip : { ...clip, tracks };
}

/** A frame inserted at `t`, holding a lerp of two values already written, which always has text. */
export function frameAt(prop: string, t: number, value: ClipKey['value']): Frame {
  return { t, value, text: valueText(prop, value)!, easing: undefined };
}
