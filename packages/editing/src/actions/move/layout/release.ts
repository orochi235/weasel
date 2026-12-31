import { asNodeId, keepOnPage, pasteboardOn, placedPage } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { composeWorldPose, type PoseAdapter, sceneViewPoseAdapter, visualBoundsViaDescriptor, poseDescriptorForNode, pageIdOf, sceneKeyOf } from '@weasel-js/core/engine';
import type { Op } from '@weasel-js/history';
import type { LayoutChild, LayoutContainer } from '@weasel-js/core/engine';
import { draggedWorldPose, grabbedPoseAdapter } from '../delta';
import { planLandings, type LandingPlan, type RootLanding } from '../commit/landingPlan';
import { rebaseTransformOp } from '../commit/rebase';
import type { MoveRefusal } from '../refusal';
import type { MoveDelta, MoveSession } from '../session';
import { resolveLayoutExits } from './exits';
import { groupBySourceContainer } from './sources';
import { containerView, contentBoxOf, draggedInView, opInWorld } from './view';

/** What a release no container takes does. */
export interface ReleasePlan {
  /** The ops of the source layouts that put a child of theirs back. */
  ops: Op[];
  /** Where each root leaving its layout container lands; `null` for the top of the tree. */
  exits: ReadonlyMap<NodeId, NodeId | null>;
  /** Where every root not put back lands. */
  landings: LandingPlan;
}

/** A release that goes home whole: a container or page refuses a root it would hold, or, with no refusal to show, a
 *  node the source layouts move would land in a singular frame. */
export interface ReleaseRefused {
  readonly refused: MoveRefusal | null;
}

function releaseFrom(
  session: MoveSession,
  delta: MoveDelta,
  srcId: string,
  leaving: Set<NodeId>,
  commitAdapter: PoseAdapter<unknown>,
): { ops: Op[]; released: NodeId[] } | null {
  const pc = session.pc;
  const released: NodeId[] = [];
  const releasedOps: Op[] = [];
  const srcLayout = session.layout?.getLayout(srcId);
  const srcNode = session.scene.get(asNodeId(srcId));
  if (!srcLayout?.releaseDrop || !srcNode) return { ops: releasedOps, released };
  const g = poseDescriptorForNode(session.projection, srcNode);
  const srcWorld = composeWorldPose(commitAdapter, srcId, pc.compose);
  const view = containerView(pc, g, srcWorld);
  if (view === null) return { ops: releasedOps, released };
  // Released children keep their parent.
  const rebaseReleased = (op: Op): Op | null => {
    const id = (op.args as { id?: string } | undefined)?.id;
    if (id === undefined) return op;
    const node = session.scene.get(asNodeId(id));
    return rebaseTransformOp(opInWorld(view, op), commitAdapter, pc, node?.pose, node?.parent ?? null);
  };
  const srcContainer: LayoutContainer = {
    id: srcId,
    bounds: contentBoxOf(g, view, commitAdapter, srcId, srcWorld),
    node: srcNode,
    sceneKey: sceneKeyOf(session.scene),
  };
  // What the container is left holding, as the answers so far leave it: each
  // release puts one of its own home again and may shift the rest.
  let srcChildren: LayoutChild<unknown>[] =
    session.scene.childrenOf(asNodeId(srcId))
      .filter((cid) => !leaving.has(cid))
      .map((cid) => ({
        id: cid as string,
        pose: view.toStrategy(composeWorldPose(commitAdapter, cid as string, pc.compose)),
        node: session.scene.get(cid),
      }));
  for (const id of leaving) {
    const startWorld = composeWorldPose(
      grabbedPoseAdapter(session, commitAdapter), id as string, pc.compose,
    );
    const dragged = draggedInView(view, {
      id: id as string,
      originPose: startWorld,
      pose: draggedWorldPose(session, grabbedPoseAdapter(session, commitAdapter), id, delta),
      sourceContainerId: srcId,
      node: session.scene.get(id),
    });
    const ops = srcLayout.releaseDrop!(srcContainer, srcChildren, dragged);
    if (ops === null) continue;
    released.push(id);
    const posed = new Map<string, unknown>([[id as string, dragged.originPose]]);
    for (const op of ops) {
      const a = op.args as { id: string; to: unknown };
      if (op.name === 'transform') posed.set(a.id, a.to);
      const stored = rebaseReleased(op);
      if (stored === null) return null;
      releasedOps.push(stored);
    }
    srcChildren = [...srcChildren, { id: id as string, pose: posed.get(id as string), node: session.scene.get(id) }]
      .map((c) => (posed.has(c.id) ? { ...c, pose: posed.get(c.id) } : c));
  }
  return { ops: releasedOps, released };
}

/** Where each root leaving its layout container lands. With the pasteboard off, one landing on a page keeps part of
 *  it on that page, as a page drop does. */
function exitLandings(
  session: MoveSession, exits: ReadonlyMap<NodeId, NodeId | null>, delta: MoveDelta, adapter: PoseAdapter<unknown>,
): Map<NodeId, RootLanding> {
  const { scene } = session;
  const pasteboard = pasteboardOn(scene);
  const grabbed = grabbedPoseAdapter(session, adapter);
  const out = new Map<NodeId, RootLanding>();
  for (const [id, into] of exits) {
    const page = pasteboard || into === null ? null : pageIdOf(scene, into);
    const placed = page === null ? null : placedPage(scene, page);
    const shift = placed === null ? { dx: 0, dy: 0 }
      : keepOnPage(placed, visualBoundsViaDescriptor(draggedWorldPose(session, grabbed, id, delta), session.descriptorOf(id)));
    out.set(id, { into, shift });
  }
  return out;
}

/** What the source layouts and the exits decide for a drop no container took, with the rest of the drag landing
 *  as `planLandings` puts it. `undefined` when none of them claims any dragged id. */
export function planRelease(
  session: MoveSession, delta: MoveDelta, dropCenter: { x: number; y: number } | null, pointer: { x: number; y: number },
): ReleasePlan | ReleaseRefused | undefined {
  if (!session.layout) return undefined;
  const commitAdapter = sceneViewPoseAdapter(session.scene);
  const sources = groupBySourceContainer(
    session.landing.map((id) => ({
      id,
      sourceContainerId: (session.scene.get(id)?.parent ?? null) as string | null,
    })),
    null,
  );
  const released = new Set<NodeId>();
  const ops: Op[] = [];
  for (const [srcId, leaving] of sources) {
    const from = releaseFrom(session, delta, srcId, leaving, commitAdapter);
    if (from === null) return { refused: null };
    for (const id of from.released) released.add(id);
    ops.push(...from.ops);
  }
  const exits = resolveLayoutExits(session, dropCenter, session.landing.filter((id) => !released.has(id)), delta);
  if ('refused' in exits) return exits;
  if (released.size === 0 && exits.size === 0) return undefined;
  const landings = planLandings(session, pointer, delta, { released, exits: exitLandings(session, exits, delta, commitAdapter) });
  return 'refused' in landings ? landings : { ops, exits, landings };
}
