import {
  MOVE_NODES_REQUIRES, moveNodes, type AnyScene, type Contribution, type RectPose, type SnapMods,
} from '@weasel-js/core';
import type { ActionDeps } from '@weasel-js/routing';
import {
  createItemDropContribution, stencilDropAt, stencilKind, type ContainerStencil, type DiagramDrop, type DiagramStencil, type ItemDrop, type ParticipantSource,
} from '@weasel-js/diagram';

type Point = { x: number; y: number };

const DROP_REQUIRES = ['insert', 'snap', 'canDropInto', ...MOVE_NODES_REQUIRES] as const;

/** How far a move of `id` pressed at `press` snaps it before it has moved. */
function landingDelta(deps: ActionDeps, id: string, press: Point, mods: SnapMods): { dx: number; dy: number } {
  if (!deps.snap) return { dx: 0, dy: 0 };
  const session = deps.snap.begin({ gesture: 'move', press, ids: [id] });
  try {
    const landed = session.at(press, mods).point;
    return { dx: landed.x - press.x, dy: landed.y - press.y };
  } finally {
    session.end();
  }
}

/** Inserts the stencil `drop` carries centered on the drop point, through the `insert` dep, then moves it as far
 *  as a move of it from there would snap it: one undo step. */
function dropStencil(drop: ItemDrop, deps: ActionDeps, mods: SnapMods): void {
  const { insert, scene } = deps;
  if (typeof drop.item !== 'string' || !insert || !scene) return;
  const kind = stencilKind(drop.item);
  const { at } = drop;
  scene.batch('Drop', () => {
    const id = insert.commit({ x: at.x, y: at.y, width: 0, height: 0 }, { kind });
    if (id !== null) moveNodes(deps, [id], landingDelta(deps, id, at, mods), 'Drop');
  });
}

/** Takes a stencil carried in from the Shapes panel, outlining the container it would become a member of on the way:
 *  where the `insert` dep's own rule puts it, for its role, as the canvas's `canDropInto` dep allows. Its item is the
 *  stencil's id, one of `stencils`. The stencil lands at the pointer, so no insertion place is drawn. */
export function stencilDrop(
  participants: ParticipantSource<RectPose>, stencils: readonly (DiagramStencil | ContainerStencil)[],
): Contribution {
  const landing = (item: unknown, at: Point, deps: ActionDeps): DiagramDrop | null => {
    const stencil = stencils.find((s) => s.id === item);
    return stencil === undefined || deps.scene === undefined ? null : stencilDropAt(deps.scene as AnyScene, stencil, at, deps.canDropInto);
  };
  return createItemDropContribution({ participants, requires: DROP_REQUIRES, report: dropStencil, landing });
}
