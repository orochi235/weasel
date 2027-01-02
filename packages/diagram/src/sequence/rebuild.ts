/**
 * Writing a sequence's newly laid out parts over the ones drawing it now. A
 * part that stays keeps its node, so what the scene holds on it (hidden, its
 * layer) and what depends on it stay too.
 */
import { worldPoses, type AnyScene, type RectPose } from '@weasel-js/core';
import type { DiagramSpec } from '../dataTypes';
import { sequenceCorrespondence } from './correspondence';
import { seqPartId } from './partId';
import { partNodesOf, sequencePartIds } from './parts';
import { sequencePartOf, sequenceRootOf, type SeqPartTrait } from './trait';
import type { SequenceData, StepPlace } from './types';

function activationKey(part: SeqPartTrait, follow: (place: StepPlace) => StepPlace | undefined): string | undefined {
  const opener = part.marks?.[0];
  if (opener === undefined) return undefined;
  if ('message' in opener) return JSON.stringify([opener.message, opener.flag]);
  const place = follow(opener.place);
  return place === undefined ? undefined : JSON.stringify([place.parent?.fragment, place.parent?.section, place.index]);
}

/** The generated IDs the existing parts will draw after the edit. */
function partsKept(scene: AnyScene, id: string, data: SequenceData, parts: readonly DiagramSpec[]): Map<string, string> {
  const pairs = sequenceCorrespondence(sequenceRootOf(scene.get(id as never)!)!.sequence, data);
  const bars = new Map<string, string | undefined>();
  const next = new Set<string>();
  for (const spec of parts) {
    const generated = String(spec.id);
    next.add(generated);
    const part = sequencePartOf(spec)!;
    const opener = part.part === 'activation' ? activationKey(part, (place) => place) : undefined;
    if (opener !== undefined) bars.set(opener, bars.has(opener) ? undefined : generated);
  }
  const kept = new Map<string, string>();
  for (const [key, node] of partNodesOf(scene, id)) {
    const part = sequencePartOf(scene.get(node as never)!)!;
    let to = `${id}/${key}`;
    if (part.part === 'activation') {
      const opener = activationKey(part, pairs.mark);
      to = opener === undefined ? '' : bars.get(opener) ?? '';
    } else {
      const suffix = /\/(label|divider):(\d+)$/.exec(key);
      const fragment = part.target && 'fragment' in part.target ? part.target.fragment : part.id;
      if (key.startsWith('frag:') && suffix !== null && fragment !== undefined) {
        const section = pairs.section(fragment, Number(suffix[2]));
        to = section === undefined ? '' : `${id}/${seqPartId('frag', fragment, `/${suffix[1]}:${section}`)}`;
      }
    }
    if (next.has(to)) kept.set(node, to);
  }
  return kept;
}

/**
 * `siblings`, a root's children before a rebuild, as they stand after it: `parts` in order, and each child that is no
 * part after the part it followed, or last where it stood over them all.
 */
function childrenAfter(siblings: readonly string[], isPart: ReadonlySet<string>, kept: ReadonlySet<string>, parts: readonly string[]): string[] {
  const top = siblings.map((id) => isPart.has(id)).lastIndexOf(true);
  const after = new Map<string | null, string[]>();
  let last: string | null = null;
  siblings.slice(0, top + 1).forEach((id) => {
    if (kept.has(id)) last = id;
    else if (!isPart.has(id)) after.set(last, [...(after.get(last) ?? []), id]);
  });
  return [...(after.get(null) ?? []), ...parts.flatMap((id) => [id, ...(after.get(id) ?? [])]), ...siblings.slice(top + 1)];
}

/** `pose` at `size`, moved so its parts are drawn where they were: a turned box turns about its center, which its size moves. */
function sizedInPlace(scene: AnyScene, pose: RectPose, size: { width: number; height: number }): RectPose {
  const next = { ...pose, width: size.width, height: size.height };
  const corner = (p: RectPose) => scene.composition.compose(p, { x: 0, y: 0, width: 0, height: 0 }) as RectPose;
  const [was, is] = [corner(pose), corner(next)];
  return { ...next, x: next.x + was.x - is.x, y: next.y + was.y - is.y };
}

/**
 * Draws root `id` as `own` and `parts` in the caller's batch, `own` its root's spec. Writes
 * nothing where a part that goes would take a locked node with it.
 */
export function rebuildParts(scene: AnyScene, id: string, [own, ...parts]: readonly DiagramSpec[]): void {
  const root = scene.get(id as never)!;
  const isPart = new Set<string>(sequencePartIds(scene, id));
  const kept = partsKept(scene, id, sequenceRootOf(own!)!.sequence, parts);
  const gone = [...isPart].filter((n) => !kept.has(n));
  if (scene.removalClosure(gone as never).some((n) => scene.isLocked(n))) return;
  const siblings = [...scene.childrenOf(id as never)];
  scene.removeMany(gone as never);
  scene.update(id as never, { data: own!.data });
  scene.setPose(id as never, sizedInPlace(scene, root.pose as RectPose, own!.pose));

  const nodeOf = new Map([...kept].map(([node, generated]) => [generated, node]));
  const drawn: string[] = [];
  const world = worldPoses(scene, 'document');
  const reused = new Set<string>();
  for (const spec of parts) {
    const preferred = spec.id as string;
    const existing = nodeOf.get(preferred);
    if (existing === undefined || scene.get(existing as never) === undefined) {
      const id = scene.get(preferred as never) === undefined ? preferred : scene.mintId();
      drawn.push(scene.add({ ...spec, id, layer: root.layer } as never));
    } else {
      const parent = scene.get(existing as never)!.parent;
      if (parent === id || parent == null) {
        scene.setPose(existing as never, spec.pose as never);
        drawn.push(existing);
        reused.add(existing);
      } else {
        const pose = scene.composition.decompose(world(parent), scene.composition.compose(world(id as never), spec.pose));
        if (pose !== null) scene.setPose(existing as never, pose);
      }
      scene.update(existing as never, { data: spec.data });
    }
  }
  const order = childrenAfter(siblings, isPart, reused, drawn);
  scene.unlocked(() => {
    order.filter((child) => scene.get(child as never) !== undefined).forEach((child, index) => {
      if (scene.childrenOf(id as never)[index] !== child) scene.reorder(child as never, index);
    });
  });
}
