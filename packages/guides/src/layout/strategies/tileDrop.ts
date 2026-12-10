import type { DropTarget, LayoutChild, LayoutContainer, LayoutDrop, LayoutDropMember, LayoutSnap } from '@weasel-js/core';
import type { Rect } from '@weasel-js/geom';
import { landedFollowers, landingTarget, pickFollowers, wholeDropLandings, type Offer, type OffersFor } from './followers';
import { nearestFreeCell, tileGridOf, tileIndexOf, tileMetaOf, type TileGrid, type TileMeta, type TileShape } from './tileCells';

type CellToPose<TPose> = (cell: Rect, dragged: TPose) => TPose;

/** A tile grid as one drop finds it, with every member taken out of it. */
interface TileDrop<TPose> {
  grid: TileGrid<TPose>;
  /** Who stays in each cell. */
  residentAt: Map<number, LayoutChild<TPose>>;
  /** The cells the drop may use: the grid's, then, in a grid that overflows, as many past its end as it takes
   *  to give every child and member one. */
  slots: number;
  /** The cells a member from outside may take: every one of `slots` nobody stays in, or none when the grid
   *  refuses overflow and the drop would overfill it. */
  open: number[];
}

/** `container`'s grid as it stood before the drop: sized for what stays and the members that came from it. */
function tileDropOf<TPose>(
  shape: TileShape<TPose>, container: LayoutContainer, children: ReadonlyArray<LayoutChild<TPose>>, drop: LayoutDrop<TPose>,
): TileDrop<TPose> {
  const inside = drop.members.filter((m) => m.sourceContainerId === container.id).length;
  const grid = tileGridOf(shape, container.bounds, children.length + inside);
  const residentAt = new Map<number, LayoutChild<TPose>>();
  for (const c of children) {
    const idx = grid.indexOf(c.pose);
    if (idx !== null && !residentAt.has(idx)) residentAt.set(idx, c);
  }
  // Room is counted in children, not occupied cells: two stacked in one cell still need a cell each.
  const needed = children.length + drop.members.length;
  const slots = shape.overflow === 'reject' ? grid.cells : Math.max(grid.cells, needed);
  const open: number[] = [];
  if (needed <= slots) for (let i = 0; i < slots; i++) if (!residentAt.has(i)) open.push(i);
  return { grid, residentAt, slots, open };
}

/** What each member is offered: any cell for one from inside, which swaps with whoever is there, and only the
 *  open ones for one from outside, which has nobody to swap with; never one an earlier member holds. */
function tileOffers<TPose>(
  shape: TileShape<TPose>, cellToPose: CellToPose<TPose>, containerId: string, td: TileDrop<TPose>,
): OffersFor<TPose, number> {
  const every = Array.from({ length: td.grid.cells }, (_, i) => i);
  return (m, held) => (m.sourceContainerId === containerId ? every : td.open)
    .filter((i) => !held.includes(i))
    .map((i): Offer<TPose, number> => {
      const cellRect = td.grid.rectAt(i);
      return {
        at: i,
        target: {
          pose: cellToPose(cellRect, m.pose),
          origin: { x: cellRect.x + cellRect.width / 2, y: cellRect.y + cellRect.height / 2 },
          meta: tileMetaOf(shape, i, cellRect) satisfies TileMeta,
        },
      };
    });
}

/**
 * Where the children the members land on go: into the cells members from inside left, in cell order, and past
 * those into the free cell nearest each. `null` when one finds none.
 */
function displacedBy<TPose>(
  shape: TileShape<TPose>, td: TileDrop<TPose>, members: ReadonlyArray<LayoutDropMember<TPose>>, containerId: string,
  cells: readonly number[],
): Map<string, number> | null {
  const taken = new Set(cells);
  const displaced = cells.filter((i) => td.residentAt.has(i)).sort((a, b) => a - b);
  if (displaced.length === 0) return new Map();
  const vacated = members
    .filter((m) => m.sourceContainerId === containerId)
    .map((m) => td.grid.indexOf(m.originPose))
    .filter((i): i is number => i !== null && i < td.grid.cells && !taken.has(i))
    .sort((a, b) => a - b);
  for (const i of td.residentAt.keys()) taken.add(i);
  const out = new Map<string, number>();
  for (const [k, cell] of displaced.entries()) {
    const resident = td.residentAt.get(cell)!;
    const to = k < vacated.length ? vacated[k]! : nearestFreeCell(td.grid, td.slots, taken, shape.centerOf(resident.pose));
    if (to < 0) return null;
    taken.add(to);
    out.set(resident.id, to);
  }
  return out;
}

/** The drop targets a tile grid offers a whole drop: each a cell for the lead under which every member and
 *  every child it displaces finds a cell. */
export function tileDropTargets<TPose>(
  shape: TileShape<TPose>, cellToPose: CellToPose<TPose>, snap: LayoutSnap<TPose>,
  container: LayoutContainer, children: ReadonlyArray<LayoutChild<TPose>>, drop: LayoutDrop<TPose>,
): DropTarget<TPose>[] {
  const [lead, ...followers] = drop.members;
  if (!lead) return [];
  const td = tileDropOf(shape, container, children, drop);
  const offered = tileOffers(shape, cellToPose, container.id, td);
  return wholeDropLandings(snap, followers, offered(lead, []), offered, (a, b) => a === b)
    .filter((l) => displacedBy(shape, td, drop.members, container.id, [l.lead.at, ...l.followers]) !== null)
    .map(landingTarget);
}

/** Where a drop on `target` puts its members, and the children they displace. */
export function tileLanding<TPose>(
  shape: TileShape<TPose>, cellToPose: CellToPose<TPose>, snap: LayoutSnap<TPose>,
  container: LayoutContainer, children: ReadonlyArray<LayoutChild<TPose>>, drop: LayoutDrop<TPose>,
  target: DropTarget<TPose> | null,
): Map<string, TPose> {
  const [lead, ...followers] = drop.members;
  if (!lead || !target) return new Map();
  const td = tileDropOf(shape, container, children, drop);
  const leadCell = tileIndexOf(shape, target.meta as TileMeta);
  const picks = landedFollowers<number>(target, followers.length)
    ?? pickFollowers(snap, followers, [leadCell], tileOffers(shape, cellToPose, container.id, td)) ?? [];
  const out = new Map<string, TPose>([[lead.id, target.pose]]);
  picks.forEach((cell, i) => {
    out.set(followers[i]!.id, cellToPose(td.grid.rectAt(cell), followers[i]!.pose));
  });
  const displaced = displacedBy(shape, td, drop.members, container.id, [leadCell, ...picks]) ?? new Map<string, number>();
  for (const [id, cell] of displaced) {
    const resident = children.find((c) => c.id === id)!;
    out.set(id, cellToPose(td.grid.rectAt(cell), resident.pose));
  }
  return out;
}
