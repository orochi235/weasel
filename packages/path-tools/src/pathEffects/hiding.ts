/**
 * The scene's `hidden` flag on a path effect's sources: an effect with
 * `hideSources` hides them while it shows them, and a source two such
 * effects hide stays hidden until neither does. One hidden before any effect
 * hid it stays hidden.
 */
import {
  pathEffectOf, foundHiddenIn, withFoundHidden, type AnyNode, sourcesHiddenBy, sourcesOf, type AnyScene,
} from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { Op } from '@weasel-js/history';
import * as ops from '@weasel-js/core/ops';

/** Whether an effect other than those `leaving` holds `source` hidden. */
export function hiddenByOthers(scene: AnyScene, source: NodeId, leaving: ReadonlySet<NodeId> = new Set()): boolean {
  return scene.removalClosure([source]).some((id) => !leaving.has(id) && sourcesHiddenBy(scene, id).includes(source));
}

/** Whether `source` is hidden by something other than an effect, apart from those `leaving`. */
export const hiddenOnItsOwn = (scene: AnyScene, source: NodeId, leaving?: ReadonlySet<NodeId>): boolean =>
  scene.get(source)?.hidden === true && !hiddenByOthers(scene, source, leaving);

/** The op setting `id`'s own `hidden` flag to `to`, or none where it has it already. */
export function hiddenOps(scene: AnyScene, id: NodeId, to: boolean, label: string): Op[] {
  const from = scene.get(id)?.hidden === true;
  return from === to ? [] : [ops.setHidden({ id, from, to, label })];
}

/** The ops showing `source` as `leaving` stop reading it: shown where one of
 *  `by` (all of `leaving`, unless named) hid it and no other effect still does. */
export function releasedOps(
  scene: AnyScene, source: NodeId, leaving: readonly AnyNode[], label: string, by: readonly AnyNode[] = leaving,
): Op[] {
  const held = by.some((effect) => sourcesHiddenBy(scene, effect.id).includes(source));
  return held && !hiddenByOthers(scene, source, new Set(leaving.map((e) => e.id))) ? hiddenOps(scene, source, false, label) : [];
}

/**
 * The ops pointing `effect` at the sources `to`. Where it hides its sources,
 * one it takes on is hidden, or, hidden already on its own, recorded in
 * `foundHidden` so letting it go leaves it hidden; one it drops leaves the
 * record. {@link releasedOps} shows a dropped one.
 */
export function retargetedOps(scene: AnyScene, effect: AnyNode, to: readonly NodeId[], label: string): Op[] {
  const sources = sourcesOf(effect);
  const retarget = ops.setDependsOn({ id: effect.id, from: effect.dependsOn, to, label });
  const record = pathEffectOf(effect);
  if (record?.hideSources !== true) return [retarget];
  const held = foundHiddenIn(record, sources);
  const found = to.filter((id) => (sources.includes(id) ? held.includes(id) : hiddenOnItsOwn(scene, id, new Set([effect.id]))));
  const pathEffect = withFoundHidden(record, found);
  return [
    retarget,
    ...(pathEffect === record ? [] : [ops.setData<unknown>({ id: effect.id, from: effect.data, to: { ...(effect.data as object), pathEffect }, label })]),
    ...to.flatMap((id) => (sources.includes(id) || found.includes(id) ? [] : hiddenOps(scene, id, true, label))),
  ];
}
