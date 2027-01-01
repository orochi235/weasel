/**
 * Cut at Crossings and Join: the path commands that change how many paths
 * there are. Join spans a gap straight; `createJoinPathsAction` builds a join that
 * spans it some other way.
 */
import {
  type AnyScene, commitOps, hasDerivedPathGeometry, type NodeId, pathCopy, type PathNode, pathOperationTags, reshapeOps,
  operandPathNodes, pathOperandIds, scenePoseFrame, withPath,
} from '@weasel-js/core';
import type { Action, ActionDeps, ImmediateInvoker } from '@weasel-js/routing';
import { ActionDisabledReason } from '@weasel-js/routing';
import {
  anchorsToPath, nearestOpenEnds, editAnchorSetTracked, joinSubpathEnds, pathToAnchors, type AnchorSet, type JoinOptions,
  type PolygonPath,
} from '@weasel-js/geom';
import { snipPathsAtCrossingsTracked, type SnippedPiece } from '@weasel-js/geom/booleans';
import { turnedOrigins, turnedSubpathsFor } from './turnedOrigins';
import { joinedAnchorData } from './joinAnchorData';
import { icon } from '../icons.gen';
import { BETWEEN_GESTURES } from '@weasel-js/routing';
import * as groups from '@weasel-js/core/groups';
import { dataMovedUnder } from '@weasel-js/editing';
import { landingOf, planReplace, replaceOps, type ReplacePlan } from '../shared/replaceNodes';

const CUT_LABEL = 'Cut at Crossings';

/** Each selected path another selected path crosses, with its pieces, and which of them can be replaced. */
function planCut(deps: ActionDeps | undefined): { cut: { node: PathNode; pieces: SnippedPiece[] }[]; plan: ReplacePlan } {
  const nodes = operandPathNodes(deps);
  const pieces = nodes.length < 2 ? [] : snipPathsAtCrossingsTracked(nodes.map((n) => n.path));
  const cut = pieces.flatMap((runs, i) => (runs ? [{ node: nodes[i]!, pieces: runs }] : []));
  const plan = planReplace(deps?.scene as AnyScene, cut.map(({ node, pieces: runs }) => ({
    id: node.id, standIn: () => (runs.length === 1 ? 'path' : 'none'),
  })));
  return { cut: cut.filter(({ node }) => plan.going.has(node.id)), plan };
}

/**
 * Cut every selected path wherever another selected path
 * crosses it (`snipPathsAtCrossings`): each cut path is replaced, in its
 * slot, by its pieces, which take its paint, and the pieces are selected. Its
 * children stay, lifted out above the pieces. A locked path, or one a live
 * effect or a constraint still reads, is left whole.
 */
export const snipAtCrossingsAction: Action & { requires: string[] } = {
  id: 'snipAtCrossings',
  label: CUT_LABEL,
  icon: icon('core:cutAtCrossings'),
  group: groups.path,
  tags: pathOperationTags('command'),
  eligible: { capability: 'shape.create' },
  requires: ['operands', 'scene', 'applyOps', 'view'],
  invoker: {
    timing: 'immediate',
    run: (deps) => {
      const scene = deps.scene as AnyScene | undefined;
      if (!scene) return;
      const { cut, plan } = planCut(deps);
      if (cut.length === 0) return;
      const made = new Map(cut.map(({ node, pieces }) => [node.id, {
        nodes: pieces.flatMap(({ path, origins }) => pathCopy(scene, node, path, origins) ?? []),
      }]));
      const selected = pathOperandIds(scene, deps.operands?.get() ?? []);
      commitOps(deps, replaceOps(scene, plan, made, CUT_LABEL), CUT_LABEL, {
        select: selected.flatMap((id) => made.get(id as NodeId)?.nodes.map((n) => n.id) ?? [id]),
      });
    },
  } satisfies ImmediateInvoker,
  enabled: (deps) => {
    if (operandPathNodes(deps).length < 2) return ActionDisabledReason.SelectionRequired;
    return planCut(deps).plan.reason ?? true;
  },
};

/** What a join would do to the selection, or null when it cannot. */
export interface JoinPlan {
  keep: PathNode;
  drop: PathNode | null;
  path: PolygonPath;
  /** Both paths' per-anchor widths and colors through the join, to lay over `keep`'s data; empty when
   *  neither carries any. */
  anchorData: Record<string, unknown>;
}

/**
 * One selected path: close its one open subpath, or join the two nearest
 * ends of its open subpaths. Two: join the nearest pair of open ends, one on
 * each, into the first selected, which takes in the second's other subpaths.
 * `options` says how ends apart are spanned (`joinSubpathEnds`). `scene`, the
 * one the nodes are in, is where an inherited fill or stroke is read from.
 */
export function planJoin(nodes: readonly PathNode[], options: JoinOptions = {}, scene?: AnyScene): JoinPlan | null {
  if (nodes.length === 0 || nodes.length > 2) return null;
  const [keep, drop = null] = nodes;
  if (hasDerivedPathGeometry(keep.node)) return null;
  const a = pathToAnchors(keep.path) as AnchorSet;
  const fromKeep = a.anchors.length;
  // Both paths as one, `keep`'s subpaths first: what the join's origins index.
  const before = drop
    ? (() => {
      const b = pathToAnchors(drop.path);
      return anchorsToPath([...a.anchors, ...b.anchors], [...a.closed, ...b.closed], keep.path);
    })()
    : keep.path;
  // The subpaths the join turns around: the first one joined by its start, the second by its end.
  const turned = new Set<number>();
  const made = editAnchorSetTracked(before, (set) => {
    const open = set.anchors.flatMap((sub, s) => (!set.closed[s] && sub.length >= 2 ? [s] : []));
    if (!drop && open.length === 1) {
      return joinSubpathEnds(set, { sub: open[0], end: 'first' }, { sub: open[0], end: 'last' }, options);
    }
    const ends = nearestOpenEnds(set, (p, q) => !drop || (p.sub < fromKeep) !== (q.sub < fromKeep));
    if (ends === null) return false;
    for (const s of turnedSubpathsFor(ends[0], ends[1])) turned.add(s);
    return joinSubpathEnds(set, ends[0], ends[1], options);
  });
  if (!made) return null;
  const origins = turnedOrigins(before, made.path, made.origins, turned);
  return { keep, drop, path: made.path, anchorData: joinedAnchorData(keep, drop, before, made.path, origins, scene) };
}


/** The path a join's `drop` gives way to, or why the join cannot be made: it would write or remove a locked node, or
 *  something reading `drop` cannot read `keep` instead. */
function replaceDrop(scene: AnyScene, { keep, drop }: JoinPlan): ReplacePlan | ActionDisabledReason {
  if (scene.isLocked(keep.id)) return ActionDisabledReason.Locked;
  const plan = planReplace(scene, drop ? [{ id: drop.id, standIn: () => ({ keep: keep.id }) }] : []);
  return drop && plan.reason !== null ? plan.reason : plan;
}

/** The ops of a join: `drop` gone with its children lifted out and its readers on `keep`, and `keep` holding the path. */
function joinOps(scene: AnyScene, { keep, path, anchorData }: JoinPlan, plan: ReplacePlan, label: string) {
  const home = keep.node.parent ?? null;
  if (home !== null && plan.going.has(home)) {
    // Lifted out of `drop`, `keep` stores its new shape in the frame it lands in.
    const landing = landingOf(scene, plan.going, keep.id);
    const frame = scenePoseFrame(scene);
    const data = dataMovedUnder(scene, keep.node.data, home, landing);
    const lifted: PathNode = {
      ...keep, node: { ...keep.node, data }, shown: { ...keep.shown, data }, local: (world) => frame.localUnder(landing, world),
    };
    return [...replaceOps(scene, plan, new Map(), label, { keep: keep.id }), ...reshapeOps(lifted, path, label, anchorData)];
  }
  const shape = withPath(keep, path);
  const changed = shape ? new Map([[keep.id, shape.pose]]) : undefined;
  return [...reshapeOps(keep, path, label, anchorData), ...replaceOps(scene, plan, new Map(), label, { keep: keep.id, changed })];
}

/** A command joining the selected paths by {@link planJoin} as one undo step,
 *  spanning gaps as `options` reads from its params. The second path's children
 *  stay, lifted out of it, and what reads it reads the joined path. Disabled in
 *  path edit, where joins act on the selected anchors. */
export function createJoinPathsAction(
  base: Pick<Action, 'id' | 'label' | 'icon' | 'defaultBinding'>,
  options: (params: Readonly<Record<string, unknown>> | undefined) => JoinOptions,
): Action & { requires: string[] } {
  const plan = (deps: ActionDeps | undefined, params?: Readonly<Record<string, unknown>>) =>
    planJoin(operandPathNodes(deps), options(params), deps?.scene as AnyScene | undefined);
  return {
    ...base,
    group: groups.path,
    tags: pathOperationTags('command'),
    eligible: { capability: 'shape.create' },
    requires: ['operands', 'scene', 'applyOps', 'view', 'editAnchors'],
    invoker: {
      timing: 'immediate',
      run: (deps, params) => {
        const scene = deps.scene as AnyScene | undefined;
        if (deps.editAnchors?.editingId) return;
        const made = plan(deps, params);
        if (!scene || !made) return;
        const replace = replaceDrop(scene, made);
        if (typeof replace === 'string') return;
        commitOps(deps, joinOps(scene, made, replace, base.label), base.label, { select: [made.keep.id] });
      },
    } satisfies ImmediateInvoker,
    enabled: (deps?: ActionDeps, _at?: unknown, _carried?: unknown, params?: Readonly<Record<string, unknown>>) => {
      // In path edit these are the selected anchors' commands.
      if (deps?.editAnchors?.editingId) return ActionDisabledReason.NotApplicable;
      if (operandPathNodes(deps).length === 0) return ActionDisabledReason.SelectionRequired;
      const made = plan(deps, params);
      if (!made) return ActionDisabledReason.NotApplicable;
      const replace = replaceDrop(deps!.scene as AnyScene, made);
      return typeof replace === 'string' ? replace : true;
    },
  };
}

/**
 * Join open paths: close a selected path's open end to its
 * start, or connect two selected paths at their nearest open ends into one
 * (`planJoin`). Ends that meet merge into one anchor; ends apart are bridged
 * straight. In path edit, `joinAnchors` joins the two selected anchors
 * instead.
 */
export const joinPathsAction = createJoinPathsAction(
  { id: 'joinPaths', label: 'Join', icon: icon('core:join'), defaultBinding: [{ spec: { kind: 'key', key: 'j', mods: { mod: true }, phase: BETWEEN_GESTURES }, opts: { id: 'joinPaths.key' } }] },
  () => ({}),
);

