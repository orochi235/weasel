import { asNodeId, departedPoses, sameValue } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { LayoutStrategy } from '@weasel-js/core/engine';
import type { MoveSession } from '../session';

/** What a drop makes the containers it takes children out of do. */
export interface DepartureAsked {
  /** The children leaving each container, by its id. */
  readonly leaving: ReadonlyMap<string, ReadonlySet<NodeId>>;
  /** The poses the rest of the drop gives. */
  readonly first: ReadonlyMap<NodeId, unknown>;
  /** The container taking the drop, which arranges its own children. */
  readonly dest: NodeId | null;
}

/** Where everything but the drag stands once a drop is made: its `first` poses, then what the containers left do. */
export type Departures = (session: MoveSession, asked: DepartureAsked) => ReadonlyMap<NodeId, unknown>;

function sameLeaving(a: DepartureAsked['leaving'], b: DepartureAsked['leaving']): boolean {
  if (a.size !== b.size) return false;
  for (const [src, ids] of a) {
    const other = b.get(src);
    if (other?.size !== ids.size) return false;
    for (const id of ids) if (!other.has(id)) return false;
  }
  return true;
}

function samePoses(a: ReadonlyMap<NodeId, unknown>, b: ReadonlyMap<NodeId, unknown>): boolean {
  if (a.size !== b.size) return false;
  for (const [id, pose] of a) if (!b.has(id) || !sameValue(pose, b.get(id))) return false;
  return true;
}

/** One drag's {@link Departures}. The last answer is kept while the document, what is asked and every layout it was
 *  worked out with stay as they were, so moving on over one target lays nothing out again. */
export function createDepartures(): Departures {
  let last: { version: number | undefined; asked: DepartureAsked; layouts: Map<NodeId, LayoutStrategy<unknown> | null>; poses: ReadonlyMap<NodeId, unknown> } | null = null;
  return (session, asked) => {
    const { scene, startPoses, descriptorOf } = session;
    const layoutOf = (id: NodeId) => (id === asked.dest ? null : session.layout?.getLayout(id) ?? null);
    // A host's partial scene may not say when it changed, and then nothing is kept.
    const version = typeof scene.getVersion === 'function' ? scene.getVersion() : undefined;
    if (last !== null && version !== undefined && last.version === version && last.asked.dest === asked.dest
      && sameLeaving(last.asked.leaving, asked.leaving) && samePoses(last.asked.first, asked.first)
      && [...last.layouts].every(([id, layout]) => layoutOf(id) === layout)) return last.poses;
    const layouts = new Map<NodeId, LayoutStrategy<unknown> | null>();
    const { poses } = departedPoses(
      scene, new Map([...asked.leaving].map(([src, ids]) => [asNodeId(src), [...ids]])),
      (id) => {
        const layout = layoutOf(id);
        layouts.set(id, layout);
        return layout;
      },
      descriptorOf, { poses: asked.first },
    );
    // The dragged ids keep their pointer-following ghosts.
    const shown = new Map([...asked.first, ...poses].filter(([id]) => !startPoses.has(id)));
    last = { version, asked, layouts, poses: shown };
    return shown;
  };
}
