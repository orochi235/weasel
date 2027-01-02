/** The reorders an editor installs under a look that places stages itself:
 *  a main-line stage dragged along the line, a lane dragged by its header,
 *  and a cluster dragged along the line by its title. */
import type { Contribution } from '@weasel-js/core';
import { moveItems } from '@weasel-js/ui-input';
import { maxOf, minOf, type Rect } from '@weasel-js/geom';
import { createReorderContribution, slotsAlong, type ReorderMove, type ReorderSlots } from '../reorder';
import { moveInChain, moveRunInChain } from './chainEdit';
import type { LookOrder } from './draw';
import { ensureWireIds, setLaneOrder } from './edit';
import { clusterRuns, clusterSlotsAt, clusterSlotsFor, unitStages } from './clusterOrder';
import { laneTypeOf } from './lanes';
import { mainChain } from './mainChain';
import type { EffectDoc } from './types';

/** The action that drags a lane to another place among the lanes. */
export const REORDER_LANES_ACTION_ID = 'diagram.reorderLanes';

/** The action that drags a cluster by its title to another place along the main line. */
export const REORDER_CLUSTERS_ACTION_ID = 'diagram.reorderClusters';

/** What the reorders read, as of the press. */
export interface ReorderSource {
  doc: EffectDoc;
  order: LookOrder | undefined;
  laneOrder: LookOrder | undefined;
  /** A scene node's box as drawn. */
  boxOf: (id: string) => Rect | undefined;
  /** The lane types the look draws first: the doc's `laneOrder`, or the `lanes` look's options' `lanes`. */
  lanesFirst?: readonly string[];
  onChange: (next: EffectDoc, label: string) => void;
}

/** `order` less the items with no drawn box, which have no slot: a move's indices count only these. */
const drawnOrder = (order: LookOrder | undefined, boxOf: ReorderSource['boxOf']): LookOrder | undefined =>
  order === undefined ? undefined : { ...order, items: order.items.filter((i) => boxOf(i.id) !== undefined) };

function slotsOf(order: LookOrder | undefined, boxOf: ReorderSource['boxOf']): ReorderSlots | null {
  if (order === undefined) return null;
  const items = order.items.flatMap((i) => {
    const bounds = boxOf(i.id);
    return bounds === undefined ? [] : [{ id: i.id, bounds, ...(i.grip !== undefined ? { grip: i.grip } : {}) }];
  });
  return items.length < 2 ? null : slotsAlong(order.axis, items);
}

/** `next`, or `null` where it splits a cluster whose stages sat together on the chain in `doc`. */
function keepsClusters(doc: EffectDoc, next: EffectDoc | null): EffectDoc | null {
  if (next === null) return null;
  const after = clusterRuns(next.pipeline, mainChain(next.pipeline));
  for (const [id, run] of clusterRuns(doc.pipeline, mainChain(doc.pipeline))) if (run !== null && after.get(id) === null) return null;
  return next;
}

/** The first move to a chain index in the drawn gap at `to` that keeps every
 *  cluster whole: `to` itself, then back over the undrawn stages before it,
 *  then forward over those after it. */
function dropInGap(doc: EffectDoc, chain: readonly string[], drawn: ReadonlySet<string>, to: number, at: (to: number) => EffectDoc | null): EffectDoc | null {
  const tries = [to];
  for (let k = to; k > 0 && !drawn.has(chain[k - 1]!); k--) tries.push(k - 1);
  for (let k = to; k < chain.length && !drawn.has(chain[k]!); k++) tries.push(k + 1);
  for (const t of tries) {
    const next = keepsClusters(doc, at(t));
    if (next !== null) return next;
  }
  return null;
}

const drawnOf = (order: LookOrder) => new Set(order.items.map((i) => i.id));

/** The doc with the drawn stage moved as `move` says. A look may leave stages
 *  of the main chain out of its order, as rack does a skip it draws as an arc,
 *  so the drawn gap is read as any chain index between the drawn stages either
 *  side of it. `null` where every such move would split a cluster whose stages
 *  sat together on the chain. */
export function stageMove(doc: EffectDoc, order: LookOrder, move: ReorderMove): EffectDoc | null {
  const chain = mainChain(doc.pipeline);
  const before = order.items[move.to];
  const to = before === undefined ? chain.length : chain.indexOf(before.id);
  const wired = ensureWireIds(doc);
  return dropInGap(doc, chain, drawnOf(order), to, (t) => moveInChain(wired, move.id, t));
}

/**
 * The doc with `move.id`, one of the drawn `units` (clusters and stages), moved
 * along the chain as one. The gap is the one before that unit's first drawn
 * stage, read as {@link stageMove} reads it, and past the end the one after
 * the last unit's last drawn stage. `null` where the unit is not whole on the
 * chain, or every move into the gap would split a cluster.
 */
export function clusterMove(doc: EffectDoc, order: LookOrder, units: readonly string[], move: ReorderMove): EffectDoc | null {
  const chain = mainChain(doc.pipeline);
  const drawn = drawnOf(order);
  const indices = (unit: string, drawnOnly: boolean) =>
    [...unitStages(doc, unit)].flatMap((s) => (chain.includes(s) && (!drawnOnly || drawn.has(s)) ? [chain.indexOf(s)] : []));
  const run = indices(move.id, false);
  if (run.length === 0) return null;
  const [i, j] = [minOf(run), maxOf(run)];
  if (j - i + 1 !== run.length) return null;
  const before = units[move.to];
  const edge = before !== undefined ? indices(before, true) : indices(units[units.length - 1] ?? move.id, true).map((k) => k + 1);
  if (edge.length === 0) return null;
  const to = before !== undefined ? minOf(edge) : maxOf(edge);
  const wired = ensureWireIds(doc);
  return dropInGap(doc, chain, drawn, to, (t) => moveRunInChain(wired, chain[i]!, chain[j]!, t));
}

/** The doc with the lane order the drag leaves. The drawn lanes take the places they held
 *  in `first`, the order the look started from, and its types with no lane drawn keep theirs. */
export function laneMove(doc: EffectDoc, order: LookOrder, move: ReorderMove, first: readonly string[] = doc.laneOrder ?? []): EffectDoc {
  const moved = moveItems(order.items.flatMap((i) => laneTypeOf(i.id) ?? []), [move.from], move.to);
  const drawn = new Set(moved);
  let k = 0;
  const kept = [...new Set(first)].map((t) => (drawn.has(t) ? moved[k++]! : t));
  return setLaneOrder(doc, [...kept, ...moved.slice(k)]);
}

/** The drawn units a move was made among, as they stood before it. */
function unitsBefore(move: ReorderMove): string[] {
  const units = move.order.filter((id) => id !== move.id);
  units.splice(move.from, 0, move.id);
  return units;
}

function sameOrder(pressed: readonly { id: string }[], current: readonly { id: string }[] | undefined): boolean {
  return current !== undefined && pressed.length === current.length && pressed.every((item, i) => item.id === current[i]?.id);
}

function orderStands(now: () => ReorderSource, key: 'order' | 'laneOrder', pressed: readonly { id: string }[]): boolean {
  const source = now();
  return sameOrder(pressed, drawnOrder(source[key], source.boxOf)?.items);
}

const pressedOrder = (move: ReorderMove) => unitsBefore(move).map((id) => ({ id }));

function clusterReorder(now: () => ReorderSource): Contribution {
  const stands = (id: string, pressed: readonly { id: string }[], parent?: string) => {
    const current = clusterSlotsFor(now(), id);
    return current?.sequence === parent && sameOrder(pressed, current?.items);
  };
  const moved = (move: ReorderMove) => {
    const { doc, order, boxOf } = now();
    const drawn = drawnOrder(order, boxOf);
    return drawn === undefined ? null : clusterMove(doc, drawn, unitsBefore(move), move);
  };
  return createReorderContribution({
    id: REORDER_CLUSTERS_ACTION_ID,
    label: 'Reorder group',
    slots: (_, at) => clusterSlotsAt(now(), at),
    stands: (_, item, slots) => stands(item.id, slots.items, slots.sequence),
    canDrop: (move) => stands(move.id, pressedOrder(move), move.sequence) && moved(move) !== null,
    commit: (move) => {
      const next = moved(move);
      if (next !== null) now().onChange(next, 'Reorder group');
    },
  });
}

/** All three reorders, each reading `now()` when it is pressed and released. */
export function createEditorReorderContributions(now: () => ReorderSource): Contribution[] {
  return [
    createReorderContribution({
      label: 'Reorder',
      slots: () => slotsOf(now().order, now().boxOf),
      stands: (_, __, slots) => orderStands(now, 'order', slots.items),
      canDrop: (move) => {
        if (!orderStands(now, 'order', pressedOrder(move))) return false;
        const { doc, order, boxOf } = now();
        const drawn = drawnOrder(order, boxOf);
        return drawn !== undefined && stageMove(doc, drawn, move) !== null;
      },
      commit: (move) => {
        const { doc, order, boxOf, onChange } = now();
        const drawn = drawnOrder(order, boxOf);
        const next = drawn === undefined ? null : stageMove(doc, drawn, move);
        if (next !== null) onChange(next, 'Reorder');
      },
    }),
    createReorderContribution({
      id: REORDER_LANES_ACTION_ID,
      label: 'Reorder lanes',
      slots: () => slotsOf(now().laneOrder, now().boxOf),
      stands: (_, __, slots) => orderStands(now, 'laneOrder', slots.items),
      canDrop: (move) => orderStands(now, 'laneOrder', pressedOrder(move)),
      commit: (move) => {
        const { doc, laneOrder, boxOf, lanesFirst, onChange } = now();
        const drawn = drawnOrder(laneOrder, boxOf);
        if (drawn !== undefined) onChange(laneMove(doc, drawn, move, lanesFirst), 'Reorder lanes');
      },
    }),
    clusterReorder(now),
  ];
}
