import { createPart, isPlainObject, getOwn, setOwn } from '@weasel-js/registry';
import { nodeAsShown } from 'core/scene/nodeState/nodeAsShown';
import type { NodeId, Scene } from 'core/scene/types';
import type { GesturePreviewSource } from '../frame/gestureBounds';

type Fields = Record<PropertyKey, unknown>;

export interface PreviewDataSnapshot {
  origin: unknown;
  value: unknown;
  apply(stored: unknown): unknown;
  published: boolean;
}

/** What each gesture in flight over a scene has proposed, by the node it proposes it for. */
const trackedOf = createPart((_scene: object) => new WeakMap<GesturePreviewSource, Map<NodeId, PreviewDataSnapshot>>());

export function samplePreviewData(
  scene: object, source: GesturePreviewSource, id: NodeId, value: unknown, stored: unknown,
): PreviewDataSnapshot {
  const sources = trackedOf(scene);
  let fields = sources.get(source);
  if (!fields) sources.set(source, fields = new Map());
  const before = fields.get(id);
  if (before?.value === value && before !== undefined) return before;
  const origin = before === undefined ? stored : withReadBack(before.origin, before.value, value, stored);
  const next = { origin, value, apply: changesOver(origin, value), published: false };
  fields.set(id, next);
  return next;
}

export function trackPreviewData<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>, source: GesturePreviewSource,
): void {
  if (!source.previewData) return;
  for (const raw of source.previewIds?.() ?? []) {
    const id = raw as NodeId;
    const node = scene.get(id);
    const value = node && source.previewData(raw);
    if (node && value !== undefined) samplePreviewData(scene, source, id, value, node.data);
  }
}

export function previewDataLifetime(scene: object): (active: Iterable<GesturePreviewSource>) => void {
  let previous = new Set<GesturePreviewSource>();
  return (active) => {
    const next = new Set(active);
    const tracked = trackedOf(scene);
    for (const source of previous) if (!next.has(source)) tracked.delete(source);
    previous = next;
  };
}

export function previewDataAsShown<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>, source: GesturePreviewSource, id: NodeId, value: unknown,
): unknown {
  const node = scene.get(id);
  if (!node) return value;
  const shown = nodeAsShown(scene.overrides, node).data;
  const tracked = trackedOf(scene).get(source)?.get(id);
  if (tracked?.published) return shown;
  return samplePreviewData(scene, source, id, value, node.data).apply(shown);
}

const enumerable = (record: Fields, key: PropertyKey): boolean =>
  Object.prototype.propertyIsEnumerable.call(record, key);

const sameField = (a: Fields, b: Fields, key: PropertyKey): boolean =>
  enumerable(a, key) === enumerable(b, key) && (!enumerable(a, key) || Object.is(getOwn(a, key), getOwn(b, key)));

/** `key` of `out` as `from` holds it, or gone where `from` has none. */
function takeField(out: Fields, from: Fields, key: PropertyKey): void {
  if (enumerable(from, key)) setOwn(out, key, getOwn(from, key));
  else delete out[key];
}

const changedFields = (a: Fields, b: Fields): PropertyKey[] =>
  [...new Set([...Reflect.ownKeys(a), ...Reflect.ownKeys(b)])].filter((key) => !sameField(a, b, key));

/** `origin` with each field `value` changes to what the node stores `now`, where the handle's value for it moved there
 *  since `previous`: a write made mid-gesture that the handle read back. A field `previous` already held at that value
 *  is one the handle was proposing, and a write that happens to match it does not make it a read-back. */
function withReadBack(origin: unknown, previous: unknown, value: unknown, now: unknown): unknown {
  if (now === origin || !isPlainObject(origin) || !isPlainObject(value) || !isPlainObject(now)) return origin;
  const was = isPlainObject(previous) ? previous : undefined;
  const read = changedFields(origin, value)
    .filter((key) => sameField(now, value, key) && (was === undefined || !sameField(was, value, key)));
  if (read.length === 0) return origin;
  const out: Fields = { ...origin };
  for (const key of read) takeField(out, now, key);
  return out;
}

/** `value`'s changes from `origin`, laid over what the node stores. */
function changesOver(origin: unknown, value: unknown): (stored: unknown) => unknown {
  if (!isPlainObject(origin) || !isPlainObject(value)) return () => value;
  const changed = changedFields(origin, value);
  return (stored) => {
    if (stored === origin || !isPlainObject(stored)) return value;
    const out: Fields = { ...stored };
    for (const key of changed) takeField(out, value, key);
    return out;
  };
}
