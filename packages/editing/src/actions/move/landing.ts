import type { NodeId } from '@weasel-js/routing';
import type { Op } from '@weasel-js/history';
import type { Scene } from '@weasel-js/core/engine';
import type { MoveDelta, MoveSession } from './session';
import { rootTranslateOps } from './translate';

/**
 * The roots among `outer` a drop puts somewhere. A mark that derives its path and not its pose, as a connector
 * does, has no place of its own to land: it stays in its parent and is drawn from what it follows, so no container
 * is asked about it.
 */
export function landingRoots(scene: Scene<unknown, string, unknown>, outer: readonly NodeId[]): NodeId[] {
  return outer.filter((id) => {
    const node = scene.get(id);
    return node === undefined || node.kind !== 'mark' || node.derivePath === undefined || node.derivePose !== undefined;
  });
}

/** What a drop writes for the dragged roots that do not land: the drag's translation in the parent each has, which
 *  carries a connector's free end and bends, less those `followers` already moves to another page. */
export function stayingOps(session: MoveSession, delta: MoveDelta, followers: readonly Op[]): Op[] {
  const landing = new Set(session.landing);
  const moved = new Set(followers.map((op) => (op.args as { id?: string } | undefined)?.id));
  const staying = session.outer.filter((id) => !landing.has(id) && !moved.has(id));
  return staying.length === 0 ? [] : rootTranslateOps(session, staying, delta);
}
