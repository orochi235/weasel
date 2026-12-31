/**
 * What the commands that replace a node with others share. A scene's delete takes a node's children and everything
 * that derives from it, so these lift the children out first, point what reads the node at what stands in for it,
 * and leave the node whole where neither can be done.
 */
import {
  type AnyNode, type AnyScene, pathEffectOf, scenePoseFrame, slotOf, hiddenSourcesTakenWith, sourcesOf,
} from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import * as coreOps from '@weasel-js/core/ops';
import { dataMovedUnder } from '@weasel-js/editing';
import { ActionDisabledReason, type NodeId } from '@weasel-js/routing';
import { constraintLinkOf } from '../constraints/constraintLinks';
import { hiddenOnItsOwn, hiddenOps } from '../pathEffects/hiding';

/** What a node reading a replaced one can read in its place: one new path, one new container, a node already in the
 *  scene, or nothing, where several nodes take its place. */
export type StandIn = 'path' | 'container' | 'none' | { keep: NodeId };

/** A node a command replaces. `standIn` is asked only where something the command leaves reads the node. */
export interface Replacement {
  id: NodeId;
  standIn(): StandIn;
}

/** The new nodes taking a replaced node's place, back to front, each posed in that node's parent's frame. `parts`
 *  go inside the one container `nodes` then holds, which gives them no frame of its own. */
export interface MadeNodes {
  nodes: readonly AnyNode[];
  parts?: readonly AnyNode[];
}

export interface ReplacePlan {
  /** The nodes replaced. The others the command was given are left as they are. */
  going: ReadonlySet<NodeId>;
  /** The sources the replaced effects hid, which go too. */
  taken: readonly NodeId[];
  /** Why nothing is replaced, or null where something is. */
  reason: ActionDisabledReason | null;
}

const { Locked, NotApplicable } = ActionDisabledReason;

/** The nearest ancestor of `id` that stays. */
export function landingOf(scene: AnyScene, going: ReadonlySet<NodeId>, id: NodeId): NodeId | null {
  let at = scene.get(id)?.parent ?? null;
  while (at !== null && going.has(at)) at = scene.get(at)?.parent ?? null;
  return at;
}

/** The nodes that name `id` in their own `dependsOn`. */
const readersOf = (scene: AnyScene, id: NodeId): NodeId[] =>
  scene.removalClosure([id]).filter((d) => sourcesOf(scene.get(d)).includes(id));

/** Whether `reader` can read `standIn` where it reads `id` now. */
function canReadInstead(scene: AnyScene, reader: AnyNode, id: NodeId, standIn: StandIn): boolean {
  // A link numbers the anchors of the paths it ties, and a replacement's are others.
  if (standIn === 'none' || constraintLinkOf(reader.data) !== null) return false;
  const effect = pathEffectOf(reader);
  if (effect && (standIn === 'container' || (effect.kind === 'textAlong' && sourcesOf(reader)[0] === id))) return false;
  return typeof standIn === 'string'
    || (!sourcesOf(reader).includes(standIn.keep) && !scene.removalClosure([reader.id]).includes(standIn.keep));
}

/** Why `id` cannot be replaced along with the rest of `going`, or null where it can. */
function blockedBy(scene: AnyScene, id: NodeId, standIn: () => StandIn, going: ReadonlySet<NodeId>): ActionDisabledReason | null {
  const lifted = scene.childrenOf(id).filter((kid) => !going.has(kid));
  const readers = readersOf(scene, id).filter((d) => !going.has(d));
  if ([id, ...lifted, ...readers].some((n) => scene.isLocked(n))) return Locked;
  if (readers.length > 0) {
    const instead = standIn();
    if (!readers.every((d) => canReadInstead(scene, scene.get(d)!, id, instead))) return NotApplicable;
  }
  const landing = landingOf(scene, going, id);
  const moved = landing === (scene.get(id)!.parent ?? null) ? lifted : [id, ...lifted];
  if (moved.length === 0) return null;
  const frame = scenePoseFrame(scene);
  return moved.some((n) => frame.localUnder(landing, frame.world(n)) === null) ? NotApplicable : null;
}

/**
 * Which of `replacements` a command can replace, all of them worked out together. One is left whole where replacing
 * it would write or remove a locked node, or would leave a node that reads it with nothing to read. With `effects`,
 * the hidden sources go as well, and one locked node anywhere holds back the whole command.
 */
export function planReplace(
  scene: AnyScene, replacements: readonly Replacement[], { effects = false }: { effects?: boolean } = {},
): ReplacePlan {
  const going = new Set(replacements.map((r) => r.id));
  let locked = false;
  for (let settled = false; !settled;) {
    settled = true;
    for (const { id, standIn } of replacements) {
      const why = going.has(id) ? blockedBy(scene, id, standIn, going) : null;
      if (why === null) continue;
      going.delete(id);
      locked ||= why === Locked;
      settled = false;
    }
  }
  const replaced = [...going];
  const staying = new Set(replaced.flatMap((id) => [landingOf(scene, going, id), ...readersOf(scene, id)])
    .filter((id): id is NodeId => id !== null && !going.has(id)));
  const taken = effects ? hiddenSourcesTakenWith(scene, replaced, staying, { replacing: true }) : [];
  locked ||= scene.removalClosure(taken, { keep: replaced }).some((id) => scene.isLocked(id));
  if (going.size > 0 && !(effects && locked)) return { going, taken, reason: null };
  return { going: new Set(), taken: [], reason: locked ? Locked : NotApplicable };
}

/** `made`, minted beside `id`, as it goes under `landing`: drawn where it was, in the paint it had. */
function under(scene: AnyScene, id: NodeId, landing: NodeId | null, made: AnyNode, parent: NodeId | null): AnyNode {
  const home = scene.get(id)!.parent ?? null;
  if (landing === home) return made;
  const frame = scenePoseFrame(scene);
  const world = scenePoseFrame(scene, new Map([[id, made.pose]])).world(id);
  return {
    ...made, parent, pose: frame.localUnder(landing, world), data: dataMovedUnder(scene, made.data, home, landing),
  } as AnyNode;
}

/** The ops moving `kid` to `landing`, just under `before`, where it is drawn now and in the paint it shows.
 *  `changed` holds the poses the command itself gives nodes that stay. */
function liftOps(
  scene: AnyScene, kid: NodeId, landing: NodeId | null, before: NodeId, label: string, changed?: ReadonlyMap<string, unknown>,
): Op[] {
  const node = scene.get(kid)!;
  const from = node.parent ?? null;
  const to = scenePoseFrame(scene, changed).localUnder(landing, scenePoseFrame(scene).world(kid));
  const data = dataMovedUnder(scene, node.data, from, landing);
  return [
    coreOps.reparent({ id: kid, fromParentId: from, toParentId: landing, toSlot: { index: slotOf(scene, before), before }, label }),
    coreOps.setPose({ id: kid, from: node.pose, to, label }),
    ...(data === node.data ? [] : [coreOps.setData<unknown>({ id: kid, from: node.data, to: data, label })]),
  ];
}

/** The ops pointing `reader` at what stands in for the replaced nodes it reads. A source it hid stays hidden. */
function retargetOps(scene: AnyScene, reader: AnyNode, standsIn: ReadonlyMap<NodeId, NodeId>, label: string): Op[] {
  const sources = sourcesOf(reader);
  const retarget = coreOps.setDependsOn({
    id: reader.id, from: sources, to: sources.map((s) => standsIn.get(s) ?? s), label,
  });
  const effect = pathEffectOf(reader);
  if (effect?.hideSources !== true) return [retarget];
  const found = new Set(effect.foundHidden ?? []);
  const hide: Op[] = [];
  sources.forEach((source, at) => {
    const instead = standsIn.get(source);
    if (instead === undefined || scene.get(instead) === undefined) return;
    if (hiddenOnItsOwn(scene, instead, new Set([reader.id]))) { found.add(at); return; }
    found.delete(at);
    if (scene.get(source)!.hidden === true) hide.push(...hiddenOps(scene, instead, true, label));
  });
  // `foundHidden` follows its sources by id through a retarget, so the record is lifted off before it and put back
  // after: undone in that order too, it comes back whole.
  const { foundHidden: held, ...bare } = effect;
  const without = { ...(reader.data as object), pathEffect: bare };
  const withFound = { ...(reader.data as object), pathEffect: { ...bare, foundHidden: [...found].sort((a, b) => a - b) } };
  return [
    ...(held ? [coreOps.setData<unknown>({ id: reader.id, from: reader.data, to: without, label })] : []),
    retarget,
    ...(found.size > 0 ? [coreOps.setData<unknown>({ id: reader.id, from: without, to: withFound, label })] : []),
    ...hide,
  ];
}

/** Deletes of `ids`, whatever derives from or sits in another of them first, so each removes one node only. */
function deletesOf(scene: AnyScene, ids: readonly NodeId[], label: string): Op[] {
  return ids
    .map((id) => ({ id, reach: scene.removalClosure([id]).length }))
    .sort((a, b) => a.reach - b.reach)
    .map(({ id }) => coreOps.deleteNode(scene, scene.get(id)!, label));
}

/**
 * The ops replacing each node `plan` lets go with what `made` holds for it, in its slot. Its children stay, above the
 * new nodes, under the nearest ancestor that stays. `keep` names the node standing in for one that nothing new does.
 */
export function replaceOps(
  scene: AnyScene,
  plan: ReplacePlan,
  made: ReadonlyMap<NodeId, MadeNodes>,
  label: string,
  { keep, changed }: { keep?: NodeId; changed?: ReadonlyMap<string, unknown> } = {},
): Op[] {
  const { going } = plan;
  const readers = new Set([...going].flatMap((id) => readersOf(scene, id)).filter((d) => !going.has(d)));
  const hiding = [...readers].map((d) => scene.get(d)!).filter((d) => pathEffectOf(d)?.hideSources === true);
  const ops: Op[] = [];
  const standsIn = new Map<NodeId, NodeId>();
  const replace = (id: NodeId, landing: NodeId | null, before: NodeId): void => {
    const { nodes, parts = [] } = made.get(id) ?? { nodes: [] };
    const stand = keep ?? nodes[0]?.id;
    if (stand !== undefined) standsIn.set(id, stand);
    const hidden = scene.get(id)!.hidden === true && hiding.some((d) => sourcesOf(d).includes(id));
    for (const node of nodes) {
      const placed = under(scene, id, landing, node, landing);
      ops.push(coreOps.insert({
        node: hidden ? { ...placed, hidden: true } : placed, slot: { index: slotOf(scene, before), before }, label,
      }));
    }
    for (const part of parts) ops.push(coreOps.insert({ node: under(scene, id, landing, part, nodes[0]!.id), label }));
    for (const kid of scene.childrenOf(id)) {
      if (going.has(kid)) replace(kid, landing, before);
      else ops.push(...liftOps(scene, kid, landing, before, label, changed));
    }
  };
  for (const id of going) {
    const parent = scene.get(id)!.parent ?? null;
    if (parent === null || !going.has(parent)) replace(id, parent, id);
  }
  for (const id of readers) ops.push(...retargetOps(scene, scene.get(id)!, standsIn, label));
  ops.push(...deletesOf(scene, [...going], label), ...deletesOf(scene, plan.taken, label));
  return ops;
}
