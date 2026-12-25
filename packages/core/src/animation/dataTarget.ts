import { createPart } from '@weasel-js/registry';
import { createTarget, type Target, type TargetAxes } from '@weasel-js/animator';
import type { NodeId, PoseOverride, PoseOverrides } from '../core/scene/types';

/**
 * One field of a node's data, as a target moves it: `get` reads it off the data, and `with` answers
 * the data with it replaced, leaving the data it was given alone. `key` names the field among a
 * node's targets, so two lenses with one key are one field.
 */
export interface DataLens<TData, T> {
  readonly key: string;
  get(data: TData): T;
  with(data: TData, value: T): TData;
  /** Optional: how a field that is not plain numbers maps to them, given the value it starts from,
   *  as `PoseDescriptor.axes`. `sceneDataTarget`'s own `axes` argument wins over it. */
  axes?(like: T): TargetAxes<T> | null;
}

/** The part of a scene {@link sceneDataTarget} reads and writes. A `Scene` satisfies it. */
export interface DataTargetScene<TData> {
  readonly overrides: PoseOverrides<unknown, TData>;
  get(id: NodeId): { data: TData } | undefined;
  /** Optional, as `Scene.incarnation`: with it, a node that takes over the id of one still moving
   *  is not moved. */
  incarnation?(id: NodeId): number | undefined;
  update(id: NodeId, patch: { data: TData }): void;
  untracked<T>(fn: () => T): T;
}

/** One node's animated fields: the values shown now, by lens, and the one ply that shows them. */
interface NodeFields {
  readonly shown: Map<string, { lens: DataLens<unknown, unknown>; value: unknown }>;
  readonly ply: PoseOverride<unknown, unknown>;
}

/** One field's target, and the node it moves, by {@link DataTargetScene.incarnation}. */
interface FieldTarget {
  readonly target: Target<unknown>;
  readonly born: number | undefined;
  /** Stops what moves it, leaving the stored field as it stands, and shows it no more. */
  drop(): void;
}

interface Table {
  readonly targets: Map<string, FieldTarget>;
  readonly nodes: Map<string, NodeFields>;
}

const tables = createPart((_overrides: object): Table => ({ targets: new Map(), nodes: new Map() }));
const publisherOf = createPart((overrides: { commit(): void }): (() => void) => () => overrides.commit());

/** Installs `fields`' ply with a fresh function, so the shown data is made again, or clears it when nothing is shown. */
function reshow(overrides: PoseOverrides<unknown, unknown>, id: NodeId, fields: NodeFields): void {
  if (fields.shown.size === 0) {
    overrides.clear(id, fields.ply);
    return;
  }
  const shown = [...fields.shown.values()];
  fields.ply.data = (stored) => shown.reduce((data, { lens, value }) => lens.with(data, value), stored);
  if (!overrides.has(id, fields.ply)) overrides.set(id, fields.ply);
}

/**
 * Shows node `id`'s `lens` field at `value` through the scene's overrides, leaving its stored
 * data alone: one ply per node, whatever number of its fields are shown, each lens applied in
 * the order its field was first shown. Call `overrides.commit()` once the frame's fields are set.
 * A target's `show` is the usual caller; one value spread over many nodes calls it per node.
 */
export function showDataField<TData, T>(scene: Pick<DataTargetScene<TData>, 'overrides'>, id: string, lens: DataLens<TData, T>, value: T): void {
  const table = tables(scene.overrides);
  let f = table.nodes.get(id);
  if (!f) table.nodes.set(id, f = { shown: new Map(), ply: {} });
  f.shown.set(lens.key, { lens: lens as DataLens<unknown, unknown>, value });
  reshow(scene.overrides as PoseOverrides<unknown, unknown>, id as NodeId, f);
}

/** Stops showing node `id`'s field `key`, so its stored value shows again. Answers whether it was shown. */
export function restDataField(scene: Pick<DataTargetScene<unknown>, 'overrides'>, id: string, key: string): boolean {
  const table = tables(scene.overrides);
  const f = table.nodes.get(id);
  if (!f?.shown.delete(key)) return false;
  reshow(scene.overrides as PoseOverrides<unknown, unknown>, id as NodeId, f);
  if (f.shown.size === 0) table.nodes.delete(id);
  return true;
}

/**
 * The target of one field of node `id`'s data in `scene`: the same one on every call with the same
 * `lens.key`, so everything animating the field adds. Its committed value is the field in the
 * node's stored data, written without recording; the value on screen reaches painting and picking
 * through the scene's overrides, one ply per node however many of its fields move, cleared when
 * they come to rest.
 *
 * A target moves the node it was made for: once another node has the id, as after `loadState`, what
 * was moving the first stops and the second has a target of its own.
 *
 * Undefined for a node not in the scene. Throws, as `createTarget` does, for a field with no
 * axes unless `axes`, or else the lens's own `axes`, maps it. Nothing here reads a pose, so a scene of any pose takes it.
 */
export function sceneDataTarget<TData, T>(
  scene: DataTargetScene<TData>,
  id: string,
  lens: DataLens<TData, T>,
  axes?: TargetAxes<T>,
): Target<T> | undefined {
  const table = tables(scene.overrides);
  const nid = id as NodeId;
  const name = `${id}\u0000${lens.key}`;
  const held = table.targets.get(name);
  if (!scene.get(nid)) {
    if (!held?.target.active) table.targets.delete(name);
    return undefined;
  }
  const born = scene.incarnation?.(nid);
  if (held && held.born === born) return held.target as Target<T>;
  held?.drop();
  /** Whether another node has the id now. */
  const replaced = (): boolean => scene.get(nid) !== undefined && scene.incarnation?.(nid) !== born;
  const own = (): { data: TData } | undefined => (replaced() ? undefined : scene.get(nid));
  let dropped = false;
  let last = lens.get(scene.get(nid)!.data);
  const mapped = axes ?? lens.axes?.(last) ?? undefined;
  const rest = (): void => {
    if (restDataField(scene, id, lens.key) && !scene.get(nid) && table.targets.get(name)?.target === target) table.targets.delete(name);
  };
  const drop = (): void => {
    if (dropped) return;
    dropped = true;
    target.stop({ commit: false });
    rest();
  };
  const target: Target<T> = createTarget<T>({
    get() {
      const n = own();
      if (n) last = lens.get(n.data);
      return last;
    },
    set(value) {
      const n = own();
      if (n) scene.untracked(() => scene.update(nid, { data: lens.with(n.data, value) }));
    },
    axes: mapped,
    show(value) {
      if (dropped) return;
      if (replaced()) {
        drop();
        return;
      }
      if (!target.active) {
        rest();
        return;
      }
      showDataField(scene, id, lens, value);
    },
    publish: publisherOf(scene.overrides),
  });
  table.targets.set(name, { target: target as Target<unknown>, born, drop });
  return target;
}
