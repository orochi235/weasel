import { createPart, isPlainObject, getOwn, setOwn } from '@weasel-js/registry';
import type { PreviewData } from '@weasel-js/routing';
import { nodeAsShown } from 'core/scene/nodeState/nodeAsShown';
import type { NodeId, Scene } from 'core/scene/types';

type Fields = Record<PropertyKey, unknown>;
const REMOVED = Symbol('removed preview field');
const enumerable = (record: Fields, key: PropertyKey): boolean =>
  Object.prototype.propertyIsEnumerable.call(record, key);

type Patch = { fields: ReadonlyMap<PropertyKey, unknown>; value: unknown } | { fields: null; value: unknown };

function patchOf({ base, value }: PreviewData): Patch {
  if (!isPlainObject(base) || !isPlainObject(value)) return { fields: null, value };
  const fields = new Map<PropertyKey, unknown>();
  for (const key of Reflect.ownKeys(base)) {
    if (enumerable(base, key) && !enumerable(value, key)) fields.set(key, REMOVED);
  }
  for (const key of Reflect.ownKeys(value)) {
    if (!enumerable(value, key)) continue;
    const next = getOwn(value, key);
    if (!enumerable(base, key) || !Object.is(getOwn(base, key), next)) fields.set(key, next);
  }
  return { fields, value };
}

function sameFields(a: Fields, b: Fields): boolean {
  for (const key of Reflect.ownKeys(a)) {
    if (enumerable(a, key) && (!enumerable(b, key) || !Object.is(getOwn(a, key), getOwn(b, key)))) return false;
  }
  for (const key of Reflect.ownKeys(b)) {
    if (enumerable(b, key) && !enumerable(a, key)) return false;
  }
  return true;
}

function samePatch(a: Patch, b: Patch): boolean {
  if (!a.fields || !b.fields) return a.fields === b.fields && Object.is(a.value, b.value);
  if (a.fields.size !== b.fields.size) return false;
  // A plain proposal replaces a nonplain input, so keep its carried fields fresh too.
  if (a.value !== b.value && !sameFields(a.value as Fields, b.value as Fields)) return false;
  for (const [key, value] of a.fields) {
    if (!b.fields.has(key) || !Object.is(b.fields.get(key), value)) return false;
  }
  return true;
}

function apply(patch: Patch, shown: unknown): unknown {
  if (!patch.fields || !isPlainObject(shown)) return patch.value;
  let next: Fields | undefined;
  for (const [key, value] of patch.fields) {
    const has = enumerable(shown, key);
    if (value === REMOVED ? !has : has && Object.is(getOwn(shown, key), value)) continue;
    next ??= { ...shown };
    if (value === REMOVED) Reflect.deleteProperty(next, key);
    else setOwn(next, key, value);
  }
  return next ?? shown;
}

export interface DataPreview {
  readonly patch: Patch;
  apply(shown: unknown): unknown;
}

/** Capture a patch at publication. Only a current publication retains its per-id patch. */
export function samplePreviewData(proposal: PreviewData, previous?: DataPreview): DataPreview {
  const patch = patchOf(proposal);
  if (previous && samePatch(previous.patch, patch)) return previous;
  let input: unknown;
  let output: unknown;
  let sampled = false;
  return {
    patch,
    apply(shown) {
      if (!sampled || !Object.is(shown, input)) {
        input = shown;
        output = apply(patch, shown);
        sampled = true;
      }
      return output;
    },
  };
}

const ghostDataOf = createPart((_source: object) => ({ previews: new Map<NodeId, DataPreview>() }));

/** Retain only the proposals read during the current ghost walk. */
export function readGhostData<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>, source: object,
): (id: NodeId, proposal: PreviewData) => unknown {
  const held = ghostDataOf(source);
  const previous = held.previews;
  const current = new Map<NodeId, DataPreview>();
  held.previews = current;
  return (id, proposal) => {
    const node = scene.get(id);
    if (!node) return proposal.value;
    const shown = nodeAsShown(scene.overrides, node).data;
    if (!isPlainObject(shown)) return proposal.value;
    const patch = samplePreviewData(proposal, previous.get(id));
    current.set(id, patch);
    return patch.apply(shown);
  };
}
