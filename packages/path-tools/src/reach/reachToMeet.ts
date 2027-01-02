/** Reach: carry an open end on until it meets a stroke. */
import { type ActionDeps, ActionDisabledReason, defineAction } from '@weasel-js/routing';
import {
  anchorAt, DEG_TO_RAD, distance, editAnchorSetTracked, reachPathEnd, openEndAt, openEndRay,
  openPathEnds, pathDistanceToPoint, pathEndAnchorIndex, pathToAnchors, splitSubpaths, scale, transformPath,
  type AnchorSet, type ReachToMeetOptions, type OpenPathEnd, type PenAnchor, type PointOrigin, type PolygonPath,
} from '@weasel-js/geom';
import { pref } from '@weasel-js/prefs-schema';
import {
  anchorDataPatch, commitOps, type PathNode, reshapeOps, operandPathNodes, pathNodesOf, planeOf, type AnyScene,
  pathOperationTags,
} from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import {
  outlinesBesides, pressOf, scenePathNodes, strokeOutlines, strokeReachPref, type StrokePress, type StrokePressParams,
} from '../shared/scenePaths';
import { icon } from '../icons.gen';
import type {} from '../actionParamSchema';
import { isFiniteNumber } from '@weasel-js/registry';
import * as groups from '@weasel-js/core/groups';

const REACH_LABEL = 'Reach';

/** What the `reachToMeet` action reads from its params. */
export type ReachToMeetParams = {
  /** The curve an end travels along: easing out of its bend into a straight
   *  run, or straight on along its tangent. Default `'eased'`. */
  shape?: 'eased' | 'straight';
  /** How far, in radians, an eased end turns before it runs straight. Default π/6, at most π/2: a larger value is
   *  held to π/2. */
  easeTurn?: number;
} & StrokePressParams;

/** Reach's params as a form, for the last-operation panel. */
export const REACH_TO_MEET_PARAMS = pref.group(REACH_LABEL, {
  shape: pref.enum<'eased' | 'straight'>('Shape', 'eased', [
    { value: 'eased', label: 'Eased' },
    { value: 'straight', label: 'Straight' },
  ], { description: 'Ease a curved end out of its bend, or carry it straight on along its tangent.', control: 'radio' }),
  easeTurn: pref.number('Ease turn', 30 * DEG_TO_RAD, {
    description: 'How far an eased end keeps turning before it runs straight.',
    min: 5 * DEG_TO_RAD, max: 90 * DEG_TO_RAD, step: DEG_TO_RAD, control: 'slider', unit: { scale: DEG_TO_RAD, suffix: '°', places: 0 },
  }),
  radiusPx: strokeReachPref(),
});

/** `params` as `reachToMeet` options. */
function extendOptions(p: Readonly<ReachToMeetParams> = {}): ReachToMeetOptions {
  if (p.shape === 'straight') return { mode: 'tangent' };
  const turn = p.easeTurn;
  return isFiniteNumber(turn) && turn > 0 ? { mode: 'eased', easeTurn: turn } : { mode: 'eased' };
}

/** The open ends of `path` whose anchors are in `anchors`, flat-indexed;
 *  every open end when none of the anchors is one. */
function endsAt(path: PolygonPath, anchors: ReadonlySet<number>): OpenPathEnd[] {
  const ends = openPathEnds(path);
  if (anchors.size === 0) return ends;
  const set = pathToAnchors(path) as AnchorSet;
  const at = [...anchors].map((flat) => openEndAt(set, flat));
  const picked = ends.filter((e) => at.some((o) => o?.sub === e.sub && o.end === e.end));
  return picked.length > 0 ? picked : ends;
}

/** The topmost stroke with an open end on a contour within reach of `press`, and the end of those contours nearest
 *  the press: a closed contour nearer it, or an open one whose ends lie further, does not hide a nearer end. */
function endNearPress(all: readonly PathNode[], press: StrokePress) {
  const { x: sx, y: sy } = press.scale;
  const toScreen = scale(sx, sy);
  const at = { x: press.at.x * sx, y: press.at.y * sy };
  const gapToPress = (point: { x: number; y: number }) => distance(at, { x: point.x * sx, y: point.y * sy });
  for (let i = all.length - 1; i >= 0; i--) {
    const node = all[i];
    const reached = new Set<number>();
    splitSubpaths(node.path).forEach((path, index) => {
      if (pathDistanceToPoint(transformPath(path, toScreen), at.x, at.y) <= press.radiusPx) reached.add(index);
    });
    if (reached.size === 0) continue;
    let near: { end: OpenPathEnd; gap: number } | null = null;
    for (const end of openPathEnds(node.path)) {
      if (!reached.has(end.sub)) continue;
      const ray = openEndRay(node.path, end);
      if (!ray) continue;
      const gap = gapToPress(ray.at);
      if (!near || gap < near.gap) near = { end, gap };
    }
    if (near) return [{ node, ends: [near.end] }];
  }
  return [];
}

/** What Reach makes of one node: its path, where its anchors came from, and the flat indexes of
 *  `selected` once the ends have grown, an end anchor following its end. */
interface Extended {
  node: PathNode;
  path: PolygonPath;
  origins: readonly (PointOrigin | null)[];
  selected: number[];
}

/** Carry each of `ends` on to meet `boundaries`, as one edit of `path`; null when none meets anything. */
function extendEnds(
  path: PolygonPath, boundaries: Parameters<typeof reachPathEnd>[2], ends: readonly OpenPathEnd[],
  opts: ReachToMeetOptions, selected: ReadonlySet<number>,
): Omit<Extended, 'node'> | null {
  let after: number[] = [];
  const next = editAnchorSetTracked(path, (set) => {
    const kept = new Map<PenAnchor, OpenPathEnd | null>();
    for (const flat of selected) {
      const anchor = anchorAt(set, flat);
      if (anchor) kept.set(anchor, openEndAt(set, flat));
    }
    let changed = false;
    for (const end of ends) {
      if (reachPathEnd(set, path, boundaries, end, opts)) changed = true;
    }
    const flatOf = new Map(set.anchors.flat().map((a, k) => [a, k]));
    after = [...kept].flatMap(([anchor, end]) => {
      const at = end ? pathEndAnchorIndex(set, end) : flatOf.get(anchor) ?? -1;
      return at >= 0 ? [at] : [];
    });
    return changed;
  });
  return next && { ...next, selected: [...new Set(after)].sort((a, b) => a - b) };
}

/** What Reach would make of each node it reaches. */
function planExtend(deps: ActionDeps | undefined, params?: Readonly<ReachToMeetParams>): Map<string, Extended> {
  const out = new Map<string, Extended>();
  const editing = deps?.editAnchors?.editingId;
  const press = deps ? pressOf(deps, params) : null;
  const opts = extendOptions(params);
  const scene = deps?.scene as AnyScene | undefined;
  const edited = editing ? deps?.editAnchors?.getEditablePath(editing) as PolygonPath | undefined : undefined;
  const subjects = press ? endNearPress(scenePathNodes(deps, null), press) : editing
    ? (scene && edited && edited.kind === 'polygon' ? pathNodesOf(scene, [editing], undefined, 'in-place').map((node) => ({
      node: { ...node, path: edited }, ends: endsAt(edited, deps!.editAnchors!.selectedAnchors),
    })) : [])
    : operandPathNodes(deps, 'in-place').map((node) => ({ node, ends: openPathEnds(node.path) }));
  const first = subjects.at(0)?.node;
  if (!first) return out;
  const plane = press ? null : planeOf(deps?.view, first.node.layer);
  const outlines = strokeOutlines(deps, plane);
  for (const { node, ends } of subjects) {
    if (node.path.kind !== 'polygon') continue;
    const selected = node.id === editing ? deps!.editAnchors!.selectedAnchors : new Set<number>();
    const next = extendEnds(node.path, outlinesBesides(outlines, node.id), ends, opts, selected);
    if (next) out.set(node.id, { node, ...next });
  }
  return out;
}

/**
 * Reach: carry each open end of the selected paths to the first
 * stroke it meets (`reachToMeet`), easing a curved end out of its bend unless
 * `params.shape` is `'straight'` ({@link ReachToMeetParams}). In
 * path edit, the selected end anchors of the edited path, or all its open
 * ends when none is selected. Given a press (`press`, as a click
 * binding supplies), the open end nearest it of the topmost stroke within
 * `radiusPx` instead. An end that meets nothing stays put. One undo step.
 */
export const reachToMeetAction = defineAction({
  id: 'reachToMeet',
  icon: icon('reach'),
  label: REACH_LABEL,
  tags: pathOperationTags('click'),
  group: groups.path,
  eligible: { capability: 'shape.create' },
  requires: ['operands', 'scene', 'applyOps', 'editAnchors', 'view'],
  params: REACH_TO_MEET_PARAMS,
  invoker: {
    timing: 'immediate',
    run: (deps, params) => {
      const plan = planExtend(deps, params);
      const dep = deps.editAnchors;
      const edited = dep?.editingId ? plan.get(dep.editingId) : undefined;
      if (dep && edited && plan.size === 1) {
        // The edited path goes through path edit, so what its extensions keep per anchor follows the anchors.
        dep.applyEdit(dep.editingId, edited.path, REACH_LABEL, edited.origins, undefined, edited.selected);
        return;
      }
      const ops: Op[] = [];
      for (const { node, path, origins } of plan.values()) {
        ops.push(...reshapeOps(node, path, REACH_LABEL, anchorDataPatch(node.node.data, node.path, path, origins)));
      }
      commitOps(deps, ops, REACH_LABEL);
    },
  },
  // A click's point arrives here without the binding's reach, so `run` decides there. Handed no params, either
  // shape reaching a stroke enables it, since the last-operation panel can switch shapes; handed params, the
  // run they make does.
  enabled: (deps, at, _carried, params) =>
    (at || planExtend(deps, params).size > 0 || (params === undefined && planExtend(deps, { shape: 'straight' }).size > 0)
      ? true : ActionDisabledReason.NotApplicable),
});
