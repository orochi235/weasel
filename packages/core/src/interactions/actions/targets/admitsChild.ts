import type { NodeId } from '@weasel-js/routing';
import type { ContainerRefusal } from 'core/adapters/types';
import { asFollower, followerLandings } from 'core/pages/pagePlacement';
import { pageIdOf } from 'core/pages/pageNodes';
import { refusalOf, type DropVerdict } from '../previews/dropVerdict';
import type { ArrivingNode, CanDropIntoDep } from '../depTypes/layoutDeps';
import { composesFrames, frameInverts, type PoseComposition } from 'core/scene/posing/composeFrame';
import { scenePoseAdapter } from 'core/scene/store/scenePoseAdapter';
import type { AnyScene } from 'core/scene/anyScene';

/** What deciding whether a parent takes children reads of a scene. A `Scene` satisfies it; one with a
 *  `composition` is a whole scene, whose frames are read too. */
export interface ChildReader {
  get(id: NodeId): {
    kind: string; parent?: NodeId | null; page?: unknown; pageRun?: unknown; dependsOn?: unknown;
  } | undefined;
  isLocked?(id: NodeId): boolean;
  isHidden?(id: NodeId): boolean;
  composition?: PoseComposition<unknown>;
}

/** Whether what lands in `parent` would draw flat: its frame is singular, so no pose stored there keeps a
 *  world place. */
function drawsFlat(scene: ChildReader, parent: NodeId): boolean {
  const c = scene.composition;
  if (c === undefined || !composesFrames(c)) return false;
  return !frameInverts(scenePoseAdapter(scene as unknown as AnyScene), parent, c);
}

/** Where each of `ids` belongs by the follower rule (`followerLandings`) once they land in `parent`: each of
 *  them, and what is under it, is on `parent`'s page. `undefined` for an id that follows none. */
function followerPages(scene: ChildReader, parent: NodeId, ids: readonly string[]): (string | null | undefined)[] {
  const landing = pageIdOf(scene, parent);
  const followers = ids.flatMap((id) => asFollower(id, scene.get(id as NodeId)) ?? []);
  const pages = followerLandings(scene, new Map(ids.map((id) => [id, landing])), followers);
  return ids.map((id) => pages.get(id));
}

/** The one rule for whether `parent` takes `ids` as children, by drop, insert or paste. A parent not in the
 *  scene takes none. A locked parent
 *  takes none, nor does a hidden one, which would put what lands in it out of sight, nor one whose frame is
 *  singular, where nothing can keep its place (`frameInverts`). The page run takes only nodes that follow others across pages, and no insert; a page, and a
 *  container on one, takes a node following others only when everything it follows is on that page. Otherwise `canDropInto` decides
 *  when present, else a group does and a mark does not. `leaving` names children of `parent` that leave it in
 *  the same edit, and `arriving` nodes that join it and are not in the scene yet, both passed on to `canDropInto`. */
export function childVerdict(
  scene: ChildReader,
  parent: NodeId,
  ids: readonly string[],
  canDropInto: CanDropIntoDep | undefined,
  leaving?: readonly string[],
  arriving?: readonly ArrivingNode[],
): DropVerdict {
  const target = scene.get(parent);
  // A parent removed since it was picked (a hover kept across a deletion) takes nothing.
  if (target === undefined) return false;
  if (scene.isLocked?.(parent) === true || scene.isHidden?.(parent) === true || drawsFlat(scene, parent)) return false;
  if (target.pageRun !== undefined) {
    return ids.length > 0 && followerPages(scene, parent, ids).every((page) => page === null);
  }
  const own = pageIdOf(scene, parent);
  if (own !== null && followerPages(scene, parent, ids).some((page) => page !== undefined && page !== own)) {
    return false;
  }
  if (canDropInto !== undefined && arriving !== undefined) return canDropInto(parent as string, ids, leaving ?? [], arriving);
  if (canDropInto !== undefined) return leaving === undefined ? canDropInto(parent as string, ids) : canDropInto(parent as string, ids, leaving);
  return target.kind === 'group';
}

/** Whether {@link childVerdict} lets `ids` land in `parent`. */
export function admitsChild(
  scene: ChildReader,
  parent: NodeId,
  ids: readonly string[],
  canDropInto: CanDropIntoDep | undefined,
  leaving?: readonly string[],
  arriving?: readonly ArrivingNode[],
): boolean {
  return childVerdict(scene, parent, ids, canDropInto, leaving, arriving) === true;
}

/** The refusal of `parent` to take `arriving`, or null where it takes them or says a silent no. */
export function arrivalRefusal(
  scene: ChildReader,
  parent: NodeId,
  arriving: readonly ArrivingNode[],
  canDropInto: CanDropIntoDep | undefined,
): ContainerRefusal | null {
  const reason = refusalOf(childVerdict(scene, parent, [], canDropInto, undefined, arriving));
  return reason === null ? null : { container: parent, reason };
}
