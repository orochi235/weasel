/**
 * A path effect as a scene node: a leaf whose `dependsOn` names its sources,
 * whose `data.pathEffect` says what to make of them, and whose path and pose
 * are both derived — the path to paint and pick, the pose as that path's
 * bounds, so selection chrome and marquee see where it is.
 *
 * Reading a source's outline and paint is its painter's business, which sits
 * above the scene, so the derivations are made from a reader:
 * `createPathEffectDerivations(read)`. The canvas layer makes the kit's, and
 * a scene that holds path effects registers them under {@link PATH_EFFECT}.
 */
import { boundsOfPath, type Path, type Rect } from '@weasel-js/geom';
import { deriveRecorded, emptyDepRecord, sameDepsOf, type DepRecord } from '../derived/depMemo';
import { derivedPartsOf, pathFromParts, type DerivedPart } from '../derived/derivedParts';
import { nodeMemoGeneration } from '../nodeState/nodeMemo';
import type { DerivedDep } from '../types';
import type { NodeId } from '@weasel-js/routing';
import { effectParts, RENAMED_KINDS, sourceCountFault, type PathEffect } from './effects';
import { foundHiddenIn, withFoundHidden } from './foundHidden';
import type { EffectSourceReader } from './source';
import { createPart, getOwn } from '@weasel-js/registry';

/** The registry key both derivations go by, for `derivePath` and `derivePose`. */
export const PATH_EFFECT = 'kit:pathEffect';

/** Each effect saved under an old kind, as read under its new one: one copy per record, so readers keyed on the
 *  effect's identity see the same object every frame. */
const renamed = createPart((effect: PathEffect): PathEffect => ({ ...effect, kind: getOwn(RENAMED_KINDS, effect.kind)! }) as PathEffect);

/** A node's path effect, or `null` when its data holds none. An effect saved under a kind's earlier name reads as
 *  that kind, and the next edit writes it under the new one. */
export function pathEffectOf(node: { data?: unknown } | undefined): PathEffect | null {
  const effect = (node?.data as { pathEffect?: PathEffect } | null | undefined)?.pathEffect;
  if (!effect || typeof effect !== 'object' || typeof effect.kind !== 'string') return null;
  return getOwn(RENAMED_KINDS, effect.kind) === undefined ? effect : renamed(effect);
}

/** `data` with its path effect's found-hidden record naming the sources by id, each as `named` gives it: what a
 *  loaded node and a copy reading copied sources are stored with. `data` itself where that changes nothing. */
export function foundHiddenNamed<T>(data: T, sources: unknown, named: (id: NodeId) => NodeId = (id) => id): T {
  const effect = pathEffectOf({ data });
  if (!effect?.foundHidden) return data;
  const next = withFoundHidden(effect, foundHiddenIn(effect, Array.isArray(sources) ? sources : []).map(named));
  return next === effect ? data : { ...data, pathEffect: next };
}

/** A path-effect node's two derivations. */
export interface PathEffectDerivations {
  /** What it paints and picks by. */
  derivePath(node: { data?: unknown }, deps: readonly (DerivedDep<unknown> | undefined)[]): Path | null;
  /** The bounds of what it paints, or `null` — its authored pose — while it
   *  paints nothing. */
  derivePose(node: { data?: unknown }, deps: readonly (DerivedDep<unknown> | undefined)[]): Rect | null;
}

interface Derived {
  data: unknown;
  /** What it read of its dependencies, checked as the scene's own memo checks a derivation's. */
  deps: DepRecord<unknown>;
  path: Path | null;
  /** The node-memo generation it was worked out under: a painter registered or replaced moves it. */
  memo: number;
}

/** The derivations of a path effect whose sources `read` reads. */
export function createPathEffectDerivations(read: EffectSourceReader): PathEffectDerivations {
  /** One result per effect node, shared by its two derivations: the pose is
   *  the path's bounds, and working the effect out twice a frame would double
   *  its cost. */
  const results = new WeakMap<object, Derived>();
  const derive = (node: { data?: unknown }, deps: readonly (DerivedDep<unknown> | undefined)[]): Derived => {
    const held = results.get(node);
    if (held !== undefined && held.data === node.data && held.memo === nodeMemoGeneration() && sameDepsOf(held.deps, deps)) {
      return held;
    }
    const effect = pathEffectOf(node);
    const memo = nodeMemoGeneration();
    const record = emptyDepRecord<unknown>();
    const parts = deriveRecorded(record, deps, (handed) => (effect === null
      ? null
      : effectParts(effect, handed.map((d) => (d === undefined ? null : read(d))))));
    const result: Derived = { data: node.data, deps: record, path: parts === null ? null : pathFromParts(parts), memo };
    results.set(node, result);
    return result;
  };
  return {
    derivePath: (node, deps) => derive(node, deps).path,
    derivePose: (node, deps) => {
      const path = derive(node, deps).path;
      if (path === null) return null;
      const { x, y, width, height } = boundsOfPath(path);
      return { x, y, width, height };
    },
  };
}

/** The parts a path-effect node paints, as its sources stand, or `null` when
 *  it has no derivation or nothing to paint. */
export function pathEffectParts(
  node: { data?: unknown; derivePath?: unknown },
  deps: readonly (DerivedDep<unknown> | undefined)[],
): readonly DerivedPart[] | null {
  if (typeof node.derivePath !== 'function') return null;
  return derivedPartsOf((node.derivePath as PathEffectDerivations['derivePath'])(node, deps)) ?? null;
}

/** What to hand `Scene.add` (or an insert op) for a path-effect node over
 *  `sources`, in the order its kind reads them, deriving through
 *  `derivations` — the ones the scene registers under {@link PATH_EFFECT}. */
export function pathEffectNode<TLayer extends string>(
  effect: PathEffect,
  sources: readonly NodeId[],
  layer: TLayer,
  derivations: PathEffectDerivations,
): {
  kind: 'mark';
  layer: TLayer;
  pose: Rect;
  data: { pathEffect: PathEffect };
  dependsOn: readonly NodeId[];
  derivePath: PathEffectDerivations['derivePath'];
  derivePose: PathEffectDerivations['derivePose'];
} {
  const fault = sourceCountFault(effect.kind, sources.length);
  if (fault) throw new RangeError(fault);
  return {
    kind: 'mark',
    layer,
    pose: { x: 0, y: 0, width: 0, height: 0 },
    data: foundHiddenNamed({ pathEffect: effect }, sources),
    dependsOn: [...sources],
    derivePath: derivations.derivePath,
    derivePose: derivations.derivePose,
  };
}

/** The path-effect derivations `registry` holds under {@link PATH_EFFECT},
 *  or `null` when it holds none. */
export function registeredPathEffects(registry: {
  derivePath?: Readonly<Record<string, unknown>>;
  derivePose?: Readonly<Record<string, unknown>>;
}): PathEffectDerivations | null {
  const derivePath = registry.derivePath?.[PATH_EFFECT];
  const derivePose = registry.derivePose?.[PATH_EFFECT];
  return typeof derivePath === 'function' && typeof derivePose === 'function'
    ? { derivePath, derivePose } as PathEffectDerivations
    : null;
}
