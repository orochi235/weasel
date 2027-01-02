/**
 * What a memoized derivation was derived *from*, so a hit can re-check it.
 *
 * A derivation keyed on the deriving node's own authored pose only notices a
 * change someone pushed. A dependency that changed with nothing pushed behind
 * it — an ancestor's frame moving, a removal, a dependency appearing, a lookup
 * answering nodes no scene edits — is invisible to that key. Recording what
 * the derivation was handed and comparing it on the hit path is what notices
 * it without a trigger.
 *
 * What is recorded is what a derivation may read of a dependency: its node (an
 * identity), its pose (by value), its `data` (a reference, which every edit
 * replaces), its scene field revision, and its path and inherited paint where the
 * derivation read them. Anything
 * else on the node — its parent, its children — still needs a push. A
 * derivation that read glyph outlines also records the face generation, since
 * a face landing changes its result with nothing in the scene changed.
 */
import type { Affine, Path } from '@weasel-js/geom';
import { nodeFieldRevision } from '../nodeState/nodeMemo';
import type { InheritedPaint } from '../nodeFields/inheritedPaint';
import { noteOutsideRead, outsideGeneration, withOutsideReads } from './outsideReads';
import { samePoseValue, snapshotPose } from '../poseWrites/poseSnapshot';
import type { DerivedDep, Node } from '../types';
import type { NodeId } from '@weasel-js/routing';

/** Each dependency's node — an identity, so a restored clone is a different
 *  one — with a copy of the pose it resolved to, its `data` and field revision, and
 *  the path it answered, `undefined` where the derivation never asked. */
export interface DepRecord<TPose> {
  nodes: (object | undefined)[];
  poses: (TPose | undefined)[];
  data: unknown[];
  fields: (number | string | undefined)[];
  paths: (Path | null | undefined)[];
  frames: Map<number, Affine | null> | null;
  worldPoses: Map<number, TPose> | null;
  visibility: Map<number, boolean> | null;
  /** The paint each dependency inherited, {@link UNREAD} where the derivation never asked. */
  inherited: (InheritedPaint | undefined | typeof UNREAD)[];
  /** What each dependency's children resolved to, where the derivation read
   *  them: `null` where they answered none, `undefined` where never read. */
  children: (DepRecord<TPose> | null | undefined)[];
  /** The outside generation it was derived under, or `null` when it read
   *  nothing outside the scene. */
  outside: number | null;
}

/** A dependency's inherited paint was never read: `undefined` is a value it can answer. */
export const UNREAD: unique symbol = Symbol('unread');

export function emptyDepRecord<TPose>(): DepRecord<TPose> {
  return { nodes: [], poses: [], data: [], fields: [], paths: [], frames: null, worldPoses: null, visibility: null, inherited: [], children: [], outside: null };
}

/** A dependency as the derivation is handed it, noting a read of its path. A
 *  class for the reason `SceneDep` is one: a prototype accessor is cheap. */
class RecordedDep<TPose> implements DerivedDep<TPose> {
  readonly node: Node<unknown, string, TPose>;
  readonly pose: TPose;
  private kids: readonly (DerivedDep<TPose> | undefined)[] | undefined | typeof UNREAD = UNREAD;

  constructor(
    private readonly dep: DerivedDep<TPose>,
    private readonly record: DepRecord<TPose>,
    private readonly index: number,
  ) {
    this.node = dep.node;
    this.pose = dep.pose;
  }

  get path(): Path | null {
    const path = this.dep.path;
    this.record.paths[this.index] = path;
    return path;
  }

  get worldToFrame(): Affine | null {
    const map = this.dep.worldToFrame ?? null;
    (this.record.frames ??= new Map()).set(this.index, map);
    return map;
  }

  get worldPose(): TPose {
    const pose = this.dep.worldPose ?? this.pose;
    (this.record.worldPoses ??= new Map()).set(this.index, snapshotPose(pose));
    return pose;
  }

  get layerVisible(): boolean {
    const visible = this.dep.layerVisible ?? true;
    (this.record.visibility ??= new Map()).set(this.index, visible);
    return visible;
  }

  get inherited(): InheritedPaint | undefined {
    const inherited = this.dep.inherited;
    this.record.inherited[this.index] = inherited;
    return inherited;
  }

  get scene(): object | undefined {
    return this.dep.scene;
  }

  get children(): readonly (DerivedDep<TPose> | undefined)[] | undefined {
    // Read once: a second read must not clear what was read through the first.
    if (this.kids !== UNREAD) return this.kids;
    const kids = this.dep.children;
    if (kids === undefined) {
      this.record.children[this.index] = null;
      this.kids = undefined;
      return undefined;
    }
    const into = emptyDepRecord<TPose>();
    this.record.children[this.index] = into;
    this.kids = recordDeps(into, kids);
    return this.kids;
  }
}

function fieldKey(node: Node<unknown, string, unknown>): number | string | undefined {
  // A standalone pose source can still provide its own layer without scene edits.
  return nodeFieldRevision(node) ?? node.layer;
}

/** `deps` wrapped to note what is read of them in `into`, which is cleared first. */
function recordDeps<TPose>(
  into: DepRecord<TPose>,
  deps: readonly (DerivedDep<TPose> | undefined)[],
): (DerivedDep<TPose> | undefined)[] {
  into.nodes.length = 0;
  into.poses.length = 0;
  into.data.length = 0;
  into.fields.length = 0;
  into.paths.length = 0;
  into.frames?.clear();
  into.worldPoses?.clear();
  into.visibility?.clear();
  into.inherited.length = 0;
  into.children.length = 0;
  return deps.map((dep, i) => {
    into.nodes.push(dep?.node);
    into.poses.push(dep === undefined ? undefined : snapshotPose(dep.pose));
    into.data.push(dep?.node.data);
    into.fields.push(dep === undefined ? undefined : fieldKey(dep.node));
    into.paths.push(undefined);
    into.inherited.push(UNREAD);
    into.children.push(undefined);
    return dep === undefined ? undefined : new RecordedDep(dep, into, i);
  });
}

/** Run `derive` against `deps`, recording in place what it was run against.
 *  Mutating the record is what updates the memo slot, which holds this object.
 *  A `derive` that throws leaves the record matching nothing, so the next read
 *  derives again rather than pairing the old value with the new dependencies. */
export function deriveRecorded<TPose, T>(
  into: DepRecord<TPose>,
  deps: readonly (DerivedDep<TPose> | undefined)[],
  derive: (deps: readonly (DerivedDep<TPose> | undefined)[]) => T,
): T {
  const handed = recordDeps(into, deps);
  const generation = outsideGeneration();
  try {
    const { value, outside } = withOutsideReads(() => derive(handed));
    into.outside = outside ? generation : null;
    return value;
  } catch (err) {
    // No derivation has zero dependencies, so an empty record never matches.
    into.nodes.length = 0;
    throw err;
  }
}

/** Whether the dependencies still resolve to what the record was taken from.
 *  Resolves them one at a time rather than taking an array: this is the hit
 *  path, and it walks every derived node's every dependency on every frame. */
export function sameDeps<TPose>(
  record: DepRecord<TPose>,
  ids: readonly NodeId[],
  depOf: (id: NodeId) => DerivedDep<TPose> | undefined,
): boolean {
  if (record.nodes.length !== ids.length) return false;
  if (record.outside !== null && record.outside !== outsideGeneration()) return false;
  for (let i = 0; i < ids.length; i++) if (!sameDep(record, i, depOf(ids[i]))) return false;
  // A hit is still a read, for any derivation enclosing this one.
  if (record.outside !== null) noteOutsideRead();
  return true;
}

/** {@link sameDeps} for a caller handed the dependencies already resolved, as a derivation is. */
export function sameDepsOf<TPose>(record: DepRecord<TPose>, deps: readonly (DerivedDep<TPose> | undefined)[]): boolean {
  if (record.nodes.length !== deps.length) return false;
  if (record.outside !== null && record.outside !== outsideGeneration()) return false;
  for (let i = 0; i < deps.length; i++) if (!sameDep(record, i, deps[i])) return false;
  if (record.outside !== null) noteOutsideRead();
  return true;
}

const sameFrame = (a: Affine | null, b: Affine | null): boolean =>
  a === b || (a !== null && b !== null && a.every((value, i) => value === b[i]));

/** Whether `dep` resolves to what `record` took at `i`, its children too where they were read. */
function sameDep<TPose>(record: DepRecord<TPose>, i: number, dep: DerivedDep<TPose> | undefined): boolean {
  if (record.nodes[i] !== (dep === undefined ? undefined : dep.node)) return false;
  if (dep === undefined) return true;
  if (record.data[i] !== dep.node.data || record.fields[i] !== fieldKey(dep.node)) return false;
  if (!samePoseValue(record.poses[i], dep.pose)) return false;
  const path = record.paths[i];
  if (path !== undefined && path !== dep.path) return false;
  const frame = record.frames?.get(i);
  if (frame !== undefined && !sameFrame(frame, dep.worldToFrame ?? null)) return false;
  const worldPose = record.worldPoses?.get(i);
  if (worldPose !== undefined && !samePoseValue(worldPose, dep.worldPose ?? dep.pose)) return false;
  const visible = record.visibility?.get(i);
  if (visible !== undefined && visible !== (dep.layerVisible ?? true)) return false;
  const inherited = record.inherited[i];
  if (inherited !== UNREAD && inherited !== dep.inherited) return false;
  const kids = record.children[i];
  if (kids === undefined) return true;
  const now = dep.children;
  if (kids === null) return now === undefined;
  if (now === undefined || now.length !== kids.nodes.length) return false;
  return now.every((child, k) => sameDep(kids, k, child));
}
