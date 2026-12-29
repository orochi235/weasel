/**
 * Writing a sequence's newly laid out parts over the ones drawing it now. A
 * part that stays keeps its node, so what the scene holds on it (hidden, its
 * layer) and what depends on it stay too.
 */
import type { AnyScene, RectPose } from '@weasel-js/core';
import type { DiagramSpec } from '../dataTypes';
import { mapSteps, stepListOf } from './edit';
import { partNodesOf } from './parts';
import { sequencePartOf, sequenceRootOf, type SeqPartTrait } from './trait';
import type { SeqStep, SequenceData } from './types';

type ActivationOpener = SeqStep | string;

/** What opened a bar drawn from `data`: a message's flag, or the mark step itself; `undefined` where that is not one step. */
function activationOpeners(data: SequenceData) {
  const seen = new Set<SeqStep>();
  const repeated = new Set<SeqStep>();
  mapSteps(data.steps, (step) => {
    if (seen.has(step)) repeated.add(step);
    seen.add(step);
    return step;
  });
  return (part: SeqPartTrait): ActivationOpener | undefined => {
    const opener = part.marks?.[0];
    if (opener === undefined) return undefined;
    if ('message' in opener) return JSON.stringify([opener.message, opener.flag]);
    const step = stepListOf(data.steps, opener.place.parent)?.[opener.place.index];
    return step !== undefined && !repeated.has(step) ? step : undefined;
  };
}

/** The id each of root `id`'s part nodes has once `parts` draw `data`, for those that stay. An activation bar's id only
 *  counts the bars, so one is followed by what opened it. */
function partsKept(scene: AnyScene, id: string, data: SequenceData, parts: readonly DiagramSpec[]): Map<string, string> {
  const barOf = new Map<ActivationOpener, string | undefined>();
  const next = new Set<string>();
  const openerNow = activationOpeners(data);
  for (const spec of parts) {
    next.add(spec.id as string);
    const part = sequencePartOf(spec)!;
    const opener = part.part === 'activation' ? openerNow(part) : undefined;
    if (opener !== undefined) barOf.set(opener, barOf.has(opener) ? undefined : spec.id as string);
  }
  const openerBefore = activationOpeners(sequenceRootOf(scene.get(id as never)!)!.sequence);
  const kept = new Map<string, string>();
  for (const [key, node] of partNodesOf(scene, id)) {
    const part = sequencePartOf(scene.get(node as never)!)!;
    const opener = part.part === 'activation' ? openerBefore(part) : undefined;
    const to = part.part !== 'activation' ? `${id}/${key}` : opener === undefined ? undefined : barOf.get(opener);
    if (to !== undefined && next.has(to)) kept.set(node, to);
  }
  return kept;
}

/**
 * `siblings`, a root's children before a rebuild, as they stand after it: `parts` in order, and each child that is no
 * part after the part it followed, or last where it stood over them all.
 */
function childrenAfter(siblings: readonly string[], isPart: ReadonlySet<string>, kept: ReadonlyMap<string, string>, parts: readonly string[]): string[] {
  const top = siblings.map((id) => isPart.has(id)).lastIndexOf(true);
  const after = new Map<string | null, string[]>();
  let last: string | null = null;
  siblings.slice(0, top + 1).forEach((id) => {
    if (isPart.has(id)) last = kept.get(id) ?? last;
    else after.set(last, [...(after.get(last) ?? []), id]);
  });
  return [...(after.get(null) ?? []), ...parts.flatMap((id) => [id, ...(after.get(id) ?? [])]), ...siblings.slice(top + 1)];
}

/** Points every node depending on a part that changes id at its new one, a locked node included: it depends on the same part. */
function retarget(scene: AnyScene, moved: ReadonlyMap<string, string>): void {
  if (moved.size === 0) return;
  const followers = [...scene.nodes.values()].filter((n) => Array.isArray(n.dependsOn) && n.dependsOn.some((dep) => moved.has(dep)));
  scene.unlocked(() => {
    for (const n of followers) {
      scene.setDependsOn(n.id, (n.dependsOn as readonly string[]).map((dep) => moved.get(dep) ?? dep) as never);
    }
  });
}

/** `pose` at `size`, moved so its parts are drawn where they were: a turned box turns about its center, which its size moves. */
function sizedInPlace(scene: AnyScene, pose: RectPose, size: { width: number; height: number }): RectPose {
  const next = { ...pose, width: size.width, height: size.height };
  const corner = (p: RectPose) => scene.composition.compose(p, { x: 0, y: 0, width: 0, height: 0 }) as RectPose;
  const [was, is] = [corner(pose), corner(next)];
  return { ...next, x: next.x + was.x - is.x, y: next.y + was.y - is.y };
}

/**
 * Draws root `id`, which now holds `data`, as `own` and `parts` in the caller's batch, `own` its root's spec. Writes
 * nothing where a part that goes would take a locked node with it.
 */
export function rebuildParts(scene: AnyScene, id: string, data: SequenceData, [own, ...parts]: readonly DiagramSpec[]): void {
  const root = scene.get(id as never)!;
  const isPart = new Set((scene.childrenOf(id as never) as readonly string[]).filter((n) => sequencePartOf(scene.get(n as never)!) !== null));
  const kept = partsKept(scene, id, data, parts);
  const gone = [...isPart].filter((n) => !kept.has(n));
  if (scene.removalClosure(gone as never).some((n) => scene.isLocked(n))) return;
  const selected = scene.getSelection() as readonly string[];
  const order = childrenAfter(scene.childrenOf(id as never) as readonly string[], isPart, kept, parts.map((p) => p.id as string));
  const moved = new Map([...kept].filter(([from, to]) => from !== to));
  const state = new Map([...moved].map(([from, to]) => {
    const { hidden, layer } = scene.get(from as never)!;
    return [to, { hidden: hidden === true, layer }];
  }));

  scene.removeMany(gone as never);
  retarget(scene, moved);
  const next = new Set(parts.map((p) => p.id as string));
  scene.removeMany([...moved.keys()].filter((n) => !next.has(n)) as never);
  scene.update(id as never, { data: own!.data });
  scene.setPose(id as never, sizedInPlace(scene, root.pose as RectPose, own!.pose));
  const stays = new Set([...kept].filter(([from, to]) => from === to).map(([from]) => from));
  for (const spec of parts) {
    const at = spec.id as string;
    if (scene.get(at as never) === undefined) scene.add(spec as never);
    else {
      scene.update(at as never, { data: spec.data });
      scene.setPose(at as never, spec.pose as never);
    }
    if (stays.has(at)) continue;
    const { hidden, layer } = state.get(at) ?? { hidden: false, layer: root.layer };
    scene.setLayer(at as never, layer);
    scene.setHidden(at as never, hidden);
  }
  // Left to right, each move brings a later child forward and leaves every earlier place as it ends.
  scene.unlocked(() => {
    order.filter((child) => scene.get(child as never) !== undefined).forEach((child, i) => {
      if (scene.childrenOf(id as never)[i] !== child) scene.reorder(child as never, i);
    });
  });

  const still = selected.flatMap((n) => (isPart.has(n) ? kept.get(n) ?? [] : scene.get(n as never) === undefined ? [] : n));
  const current = scene.getSelection() as readonly string[];
  if (still.length !== current.length || still.some((n, i) => n !== current[i])) scene.setSelection(still as never);
}
