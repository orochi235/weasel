/**
 * Shape-painter registries: which painter draws a node, asked of a registry rather than of the
 * process. {@link defaultNodeShapes} holds the kit's built-ins and whatever `registerNodeShape`
 * adds, for every scene. Each scene has a registry of its own ({@link nodeShapesOf}), resolved
 * ahead of the default's, which is where a canvas installs the painters its presets bring: a
 * painter given to one scene paints nothing in another.
 */
import { createEmitter, createHolds, createPart, ExtensionConflictError } from '@weasel-js/registry';
import { bumpNodeMemoGeneration, nodeMemoGeneration } from 'core/scene/nodeState/nodeMemo';
import { documentScene } from 'core/scene/sessions/editingSession';
import { addOutsideSource } from 'core/scene/derived/outsideReads';
import { validateLadder } from '../lod/ladder';
import type { NodeShapeEntry } from './nodeShapeTypes';
import { DERIVED_PAINTER } from '../nodeShapes/derivedPainter';
import { IMAGE_PAINTER } from '../nodeShapes/imagePainter';
import { PATH_PAINTER } from '../nodeShapes/pathPainter';
import { PATH_POSE_PAINTER } from '../nodeShapes/pathPosePainter';
import { RECT_FALLBACK_PAINTER } from '../nodeShapes/rectFallbackPainter';
import { SHAPE_PAINTER } from '../nodeShapes/shapePainter';

/** Options for `registerNodeShape` and {@link NodeShapes.register}. */
export interface RegisterNodeShapeOptions {
  /** `'high'` puts the painter ahead of all normally-registered ones (so
   *  it can win over a kit built-in). `'normal'`, the default, appends after
   *  the built-ins that claim a node by its data, ahead of the path-pose and rect fallbacks. */
  priority?: 'high' | 'normal';
  /** Take the place of a different painter this registry holds under the same `id`, instead of
   *  throwing, as on hot reload. The displaced painter's disposer then does nothing. */
  replace?: boolean;
}

const registryBrand: unique symbol = Symbol('NodeShapes');

/** A table of shape painters, falling back to a parent's. */
export interface NodeShapes {
  readonly [registryBrand]: true;
  /** The registry consulted after this one's own painters, or null for a root: the default, or one made with
   *  `parent: null`. Only the default holds the built-ins; every registry resolves them. */
  readonly parent: NodeShapes | null;
  /** Register a painter here. Returns a disposer that removes this registration, and only it:
   *  a painter registered twice stays until both are disposed. A different painter under an `id`
   *  this registry already holds throws, unless `opts.replace` is set. */
  register<TData, TPose>(painter: NodeShapeEntry<TData, TPose>, opts?: RegisterNodeShapeOptions): () => void;
  /** Every painter this registry resolves, its parent's included, in evaluation order. */
  entries(): readonly NodeShapeEntry[];
  /** Distinguishes this registry's memoized lookups from another's; `0` for the default. */
  readonly serial: number;
}

/** One registration. A painter registered twice is two of these, so each disposer takes out its own. */
interface Registration { readonly entry: NodeShapeEntry; readonly release: () => void }

interface Tiers { high: Registration[]; normal: Registration[] }

const tiersOf = new WeakMap<NodeShapes, Tiers>();
/** Registries other than the default holding a painter of their own, parentless ones included; one leaves when it
 *  empties. */
const scoped = new Set<WeakRef<NodeShapes>>();
const collectedScopes = new FinalizationRegistry<{
  ref: WeakRef<NodeShapes>;
  releases: Set<() => void>;
}>(({ ref, releases }) => {
  scoped.delete(ref);
  for (const release of releases) release();
});
const builtins: Registration[] = [];
const fallback: Registration[] = [];
const changes = createEmitter();
let serials = 0;
let builtInsRegistered = false;

const generationRefOf = createPart((entry: NodeShapeEntry) => new WeakRef(entry));
const generations = createHolds<WeakRef<NodeShapeEntry>>((ref) => {
  let last = 0;
  return addOutsideSource(() => {
    const entry = ref.deref();
    if (entry) last = entry.geometryGeneration!();
    return last;
  });
});

/** Count a registered painter's `geometryGeneration` among the scene's outside sources while any
 *  registration of it stands, so a derivation that read its geometry re-derives when it moves. */
function holdGeneration(entry: NodeShapeEntry): () => void {
  if (!entry.geometryGeneration) return () => {};
  return generations.hold(generationRefOf(entry));
}

function trackScope(registry: NodeShapes) {
  const ref = new WeakRef(registry);
  const releases = new Set<() => void>();
  return {
    hold(entry: NodeShapeEntry): () => void {
      const release = holdGeneration(entry);
      if (releases.size === 0) {
        scoped.add(ref);
        collectedScopes.register(registry, { ref, releases }, ref);
      }
      releases.add(release);
      return () => {
        releases.delete(release);
        release();
        if (releases.size === 0) {
          scoped.delete(ref);
          collectedScopes.unregister(ref);
        }
      };
    },
  };
}

/** The painter set is state lookups read, and a memo keyed on the node alone cannot see it
 *  change; neither can a canvas that already painted. See `nodeMemo`. */
export function nodeShapesChanged(): void {
  bumpNodeMemoGeneration();
  changes.emit();
}

/** Hear every registration and release, in any registry, and every `refreshNodeShapes`:
 *  what a mounted canvas repaints on. */
export function subscribeNodeShapes(listener: () => void): () => void {
  return changes.subscribe(listener);
}

/** Fill the built-in tiers, once. They go in on first use, not at module load, and from this module rather than
 *  one that imports it: a bundler may drop a module kept only for its side effect, and a reader that imports only
 *  the registry would find it empty. */
export function ensureBuiltInShapes(): void {
  if (builtInsRegistered) return;
  builtInsRegistered = true;
  // Ahead of path/shape/image: a derived node whose `data` also carries a
  // `path`, `shape` or `image` means the derived path, and those three match
  // on the presence of the field alone.
  addBuiltInShape(DERIVED_PAINTER as NodeShapeEntry, 'builtin');
  addBuiltInShape(PATH_PAINTER as NodeShapeEntry, 'builtin');
  addBuiltInShape(SHAPE_PAINTER as NodeShapeEntry, 'builtin');
  addBuiltInShape(IMAGE_PAINTER as NodeShapeEntry, 'builtin');
  addBuiltInShape(PATH_POSE_PAINTER as NodeShapeEntry, 'fallback');
  addBuiltInShape(RECT_FALLBACK_PAINTER as NodeShapeEntry, 'fallback');
}

/** Add a built-in: `tier` `'builtin'` claims a node by its data, `'fallback'` takes what nothing else did. */
function addBuiltInShape(entry: NodeShapeEntry, tier: 'builtin' | 'fallback'): void {
  (tier === 'builtin' ? builtins : fallback).push({ entry, release: holdGeneration(entry) });
}

/** Test-only: forget every painter, the built-ins included; the next lookup registers them again. */
export function resetNodeShapesForTests(): void {
  const root = tiersOf.get(defaultNodeShapes)!;
  for (const r of [...root.high, ...root.normal, ...builtins, ...fallback]) r.release();
  root.high.length = 0;
  root.normal.length = 0;
  builtins.length = 0;
  fallback.length = 0;
  builtInsRegistered = false;
  nodeShapesChanged();
}

/** Make a registry consulted ahead of `parent`, which defaults to {@link defaultNodeShapes}. With `parent: null` it is
 *  a root of its own: it still resolves the built-ins, but it cannot remove or replace them. */
export function createNodeShapes(opts: { parent?: NodeShapes | null } = {}): NodeShapes {
  const parent = opts.parent === undefined ? defaultNodeShapes : opts.parent;
  if (parent !== null && !tiersOf.has(parent)) {
    throw new TypeError('createNodeShapes parent must be a NodeShapes registry made by the kit');
  }
  return makeNodeShapes(parent, false);
}

/** A registry; `ownsBuiltIns` for {@link defaultNodeShapes} alone, which holds the shared built-in tiers. */
function makeNodeShapes(parent: NodeShapes | null, ownsBuiltIns: boolean): NodeShapes {
  const tiers: Tiers = { high: [], normal: [] };
  const registry: NodeShapes = {
    [registryBrand]: true,
    parent,
    serial: serials++,
    register(painter, o = {}) {
      ensureBuiltInShapes();
      const entry = painter as NodeShapeEntry;
      if (entry.ladder) validateLadder(entry.id, entry.ladder);
      // The default registry holds the built-ins too, so its ids conflict with theirs. Any other registry, a
      // parentless one included, touches only its own tiers: the built-ins are every canvas's.
      const lists = [tiers.high, tiers.normal];
      const visible = ownsBuiltIns ? evaluationOrder(registry) : lists.flat();
      const held = visible.filter((r) => r.entry.id === entry.id && r.entry !== entry);
      if (held.length > 0) {
        if (!o.replace) throw new ExtensionConflictError('node shape', entry.id);
        for (const r of held) {
          for (const list of lists) {
            const i = list.indexOf(r);
            if (i < 0) continue;
            list.splice(i, 1);
            r.release();
          }
        }
      }
      const list = o.priority === 'high' ? tiers.high : tiers.normal;
      const registration: Registration = { entry, release: scope ? scope.hold(entry) : holdGeneration(entry) };
      list.push(registration);
      nodeShapesChanged();
      return () => {
        const i = list.indexOf(registration);
        if (i < 0) return;
        list.splice(i, 1);
        registration.release();
        nodeShapesChanged();
      };
    },
    entries: () => evaluationOrder(registry).map((r) => r.entry),
  };
  const scope = ownsBuiltIns ? null : trackScope(registry);
  tiersOf.set(registry, tiers);
  return registry;
}

/** Every painter, the kit's built-ins and `registerNodeShape`'s: what a scene with no registry of
 *  its own, a headless render or an export with no canvas resolves through. */
export const defaultNodeShapes: NodeShapes = makeNodeShapes(null, true);

/** `shapes` and its ancestors, nearest first. */
function chainOf(shapes: NodeShapes): Tiers[] {
  const out: Tiers[] = [];
  for (let s: NodeShapes | null = shapes; s; s = s.parent) out.push(tiersOf.get(s)!);
  return out;
}

const orders = new WeakMap<NodeShapes, { generation: number; list: readonly Registration[] }>();

/** High painters nearest first, then the built-ins, then normal ones nearest first, then the fallback. */
export function evaluationOrder(shapes: NodeShapes): readonly Registration[] {
  ensureBuiltInShapes();
  // Every change bumps the memo generation, so it keys this cache too.
  const generation = nodeMemoGeneration();
  const held = orders.get(shapes);
  if (held?.generation === generation) return held.list;
  const chain = chainOf(shapes);
  const root = tiersOf.get(defaultNodeShapes)!;
  const replacements = chain.includes(root) ? [...root.high, ...root.normal] : [];
  const shared = (r: Registration): boolean =>
    !replacements.some(({ entry }) => entry.id === r.entry.id && entry !== r.entry);
  const list = [...chain.flatMap((t) => t.high), ...builtins.filter(shared),
    ...chain.flatMap((t) => t.normal), ...fallback.filter(shared)];
  orders.set(shapes, { generation, list });
  return list;
}

/** Whether `shapes` holds a painter of its own, so a lookup through it can answer other than its
 *  parent's. */
export function hasOwnShapes(shapes: NodeShapes): boolean {
  const t = tiersOf.get(shapes)!;
  return t.high.length + t.normal.length > 0;
}

/** The nearest registry from `shapes` up that holds a painter of its own, or the default: the one
 *  whose answers `shapes`'s equal, so lookups through an empty scene registry share the default's memo. */
export function effectiveShapes(shapes: NodeShapes): NodeShapes {
  let s = shapes;
  while (s.parent && !hasOwnShapes(s)) s = s.parent;
  return s;
}

/** Whether a painter some scene's own registry holds claims `node`: for a caller with no scene to
 *  ask, which must not take such a node for one drawn by the default painters. */
export function scopedShapeClaims(node: Parameters<NodeShapeEntry['matches']>[0]): boolean {
  for (const ref of scoped) {
    const shapes = ref.deref();
    if (!shapes) {
      scoped.delete(ref);
      continue;
    }
    const t = tiersOf.get(shapes)!;
    if ([...t.high, ...t.normal].some((r) => r.entry.matches(node))) return true;
  }
  return false;
}

const ofScene = createPart((_scene: object): NodeShapes => createNodeShapes());

/**
 * The painters `scene` paints with: its own, made on first ask, ahead of
 * {@link defaultNodeShapes}. `<SceneCanvas>` installs its presets' painters
 * here, and every lookup made for the scene — drawing, picking, bounds, chrome,
 * export — passes it. An editing session and a `documentOf` reading answer
 * their scene's registry.
 */
export function nodeShapesOf(scene: object): NodeShapes {
  return ofScene(documentScene(scene));
}
