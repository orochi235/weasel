/**
 * What every animated-SVG writer decides alike: which tracks it can write and on which node, how
 * long a pass is and how often it plays, each key's value as text, and how its own markup joins the
 * caller's decoration.
 */
import type { Clip, ClipKey, ClipSampledTrack, ClipTrack } from '@weasel-js/animator';
import { multiply } from '@weasel-js/geom';
import { serializeSvg } from '../write/serialize';
import type { SerializeOptions } from '../write/serializeOptions';
import { framedContentOf } from '../geometry/framedPath';
import { inSeatFrame } from '../stroke/seatCut';
import { trimCuts, withTrimsDrawn } from '../stroke/trimmedStroke';
import { withTextMode } from '../text/textModes';
import { IDENTITY_MATRIX, type SvgNode, type SvgPathNode, type SvgStroke } from '../types';
import { stepsPastBudget, stepsPastBudgetWarning } from './easing';
import { framedOverPlan } from './framing';
import { groupReachesIn } from './reach';
import { withOwnPaints } from './ownPaints';
import { dashTracksOf, drawnSubpathsOf, holdsFractions, localShapeOf, stillTrimShape, trimEdgesOf, trimmedIdOf, trimsByLength, writesOnePath } from './trim';

import {
  clipTimingOf, createWarnOnce, keysForPass, nodeKindsIn, pastEndWarning, planClip, targetOf, writableTracks,
  type ClipFormat, type ClipPlan, type Warn,
} from './clipPlan';

export {
  clipTimingOf, createWarnOnce, frameAt, nodeKindsIn, planClip, valueText, writableTracks,
  type ClipFormat, type ClipPlan, type Frame, type PlannedTrack, type Warn,
} from './clipPlan';

/** The decoration a writer adds to the document. */
export interface Written { style?: string; childrenOf?(id: string): string | undefined }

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
  const shapes = d ? d.map((k) => localShapeOf(node, k.value as string)) : [node];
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
  const byPath = new Map<string, ClipKey[]>();
  for (const track of clip.tracks) {
    const split = track.kind === 'sampled' && track.target !== undefined ? targetOf(track.target) : null;
    if (track.kind !== 'sampled' || split?.[1] !== 'd' || !paths.has(split[0])) continue;
    const keys = keysForPass(track, 'd', duration);
    if (keys.length && keys.every((key) => typeof key.value === 'string')) byPath.set(split[0], keys);
  }
  const dOf = (id: string) => byPath.get(id);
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
    return node && trimEdgesOf(stillTrimShape(node, dOf(id)));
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
