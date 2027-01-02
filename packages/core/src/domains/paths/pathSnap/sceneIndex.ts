import { nodeAsShown, shownGateSource } from 'core/scene/nodeState/nodeAsShown';
import { createPart } from '@weasel-js/registry';
import { nodeShapesOf } from 'canvas/shapeTrait/nodeShapeRegistry';
import {
  createPathSnapIndex, pathContainsPoint, transformPath, transformPoint, type Path, type PathSnapIndex, type PathSnapQuery, type PathSnapTarget,
} from '@weasel-js/geom';
import type { Node, Scene } from 'core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import { isAnnotationLayer } from 'core/scene/layers/annotation';
import { nodeGates } from 'core/scene/nodeState/nodeGates';
import { DRAWS_SELF } from 'core/scene/nodeFields/drawnParts';
import { drawnNodeOf, nodeFramesOf, shownIn } from '../nodeFrame';
import type { SnapGeometry } from 'interactions/actions/depTypes/snapDep';
import { drawnBoundsScene, scenePaintPathOf, showsComputedPath } from 'canvas/nodeDraw/derivedPath';
import { paintsOwn } from 'canvas/bounds/drawnBounds';
import { derivesPath } from 'core/scene/derived/builtInOutlines';
import { dependencyIdsOf } from 'core/scene/derived/dependents';
import { snapPlacementsOf, type SnapPlacement } from './snapPlacements';
import { nodeSnapGeometry, type NodeSnapGeometry } from './snapGeometry';
import { geometryGenerationOf } from 'canvas/shapeTrait/nodeOutline';
import { nodeMemoGeneration } from 'core/scene/nodeState/nodeMemo';

type SnapScene = Scene<unknown, string, unknown>;

/** A scene's paths indexed for snapping; `ids[i]` is the node path `i` came
 *  from, or null for a path of the query's own (`also`). */
export interface SceneSnapIndex {
  ids: (string | null)[];
  index: PathSnapIndex;
  admits?: NonNullable<PathSnapQuery['admits']>;
  dependents?: ReadonlyMap<string, readonly string[]>;
}

/** Indexes every node of `scene` with geometry (`nodeSnapGeometry`) that draws itself (`nodeGates` `parts`:
 *  not hidden, nor consumed by a Boolean group above it) and is on no annotation layer, each at the
 *  pose it is drawn at, once per scene version and override write, and again when a query brings geometry of its own. The scene
 *  alone and the scene with the last `also` are cached apart, so a query
 *  without geometry does not evict a gesture's. */
export function createSceneSnapIndexer(scene: SnapScene): (also?: SnapGeometry) => SceneSnapIndex {
  type Slot = {
    version: number; overrides: number; scroll: number; shapes: number; geometry: number; layers: unknown;
    also: SnapGeometry | undefined; built: SceneSnapIndex;
  };
  const slots: { bare: Slot | null; also: Slot | null } = { bare: null, also: null };
  return (also) => {
    const version = scene.getVersion();
    const overrides = scene.overrides.getGeneration();
    const scroll = scene.scroll?.getGeneration() ?? 0;
    // An outline is a painter's silhouette, which the painter set and each painter's geometry
    // generation decide with no change to the scene.
    const shapes = nodeMemoGeneration(), geometry = geometryGenerationOf(nodeShapesOf(scene));
    const layers = scene.layers;
    const key = also ? 'also' : 'bare';
    const cached = slots[key];
    if (
      cached?.version === version && cached.overrides === overrides && cached.scroll === scroll && cached.shapes === shapes
      && cached.geometry === geometry
      && cached.layers === layers && cached.also === also
    ) return cached.built;
    const built = buildSceneIndex(scene, also);
    slots[key] = { version, overrides, scroll, shapes, geometry, layers, also, built };
    return built;
  };
}

function buildSceneIndex(scene: SnapScene, also?: SnapGeometry): SceneSnapIndex {
  const layers = scene.layers;
  const notes = new Set(layers.filter(isAnnotationLayer).map((l) => l.id));
  const gates = nodeGates(shownGateSource({ layers, overrides: scene.overrides, get: (id) => scene.nodes.get(id) }));
  const ids: (string | null)[] = [];
  const paths: Path[] = [];
  const extra: PathSnapTarget[] = [];
  let clips: Map<number, readonly Path[]> | undefined;
  let dependents: Map<string, string[]> | undefined;
  const frameOf = nodeFramesOf(scene);
  const shapes = nodeShapesOf(scene);
  const base = { shapes };
  const poseOf = (node: Node<unknown, string, unknown>): unknown =>
    shownIn(frameOf(node), drawnNodeOf(scene, node)).pose;
  const derivedOf = (node: Node<unknown, string, unknown>, pose: unknown): Path | null =>
    drawnBoundsScene(scene).derivedPathOf?.(node.id, pose) ?? null;
  let clipPathOf: ReturnType<typeof scenePaintPathOf<unknown, string, unknown>> | undefined;
  const placementsOf = snapPlacementsOf(scene, poseOf, (node, pose) =>
    showsComputedPath(scene, node) ? (clipPathOf ??= scenePaintPathOf(scene))(node, pose) : undefined, shapes);

  const add = (id: NodeId, g: NodeSnapGeometry, placement?: SnapPlacement): void => {
    const n = paths.length;
    const map = placement?.map;
    if (placement?.clips.length) (clips ??= new Map()).set(n, placement.clips);
    for (const p of g.points) {
      if (map) {
        const [x, y] = transformPoint(map, p.x, p.y);
        extra.push({ kind: p.kind, x, y, paths: [n] });
      } else extra.push({ ...p, paths: [n] });
    }
    ids.push(id);
    paths.push(map ? transformPath(g.path, map, { expandCorners: true }) : g.path);
  };

  for (const stored of scene.nodes.values()) {
    if (stored.dependsOn !== undefined && (stored.derivePath !== undefined || stored.derivePose !== undefined)) {
      for (const source of dependencyIdsOf(stored, (id) => scene.childrenOf(id))) {
        const index = dependents ??= new Map();
        const linked = index.get(source);
        if (linked) linked.push(stored.id);
        else index.set(source, [stored.id]);
      }
    }
    if (notes.has(stored.layer) || (gates.parts(stored.id) & DRAWS_SELF) === 0) continue;
    const node = nodeAsShown(scene.overrides, stored);
    const pose = poseOf(node);
    const derives = derivesPath(node);
    const overridden = scene.overrides.read(node.id)?.path !== undefined;
    const path = derives || overridden ? derivedOf(node, pose) : null;
    if (path === null && (derives || !paintsOwn(node, pose))) continue;
    const placed = path === null ? pose : drawnBoundsScene(scene).derivedFrameOf?.(node.id, pose) ?? pose;
    const g = nodeSnapGeometry(node, placed, path === null ? base : { shapes, derivedPath: path });
    if (!g) continue;
    if (node.parent == null) add(node.id, g);
    else for (const placement of placementsOf(node.parent)) add(node.id, g, placement);
  }

  for (const path of also?.paths ?? []) { ids.push(null); paths.push(path); }
  if (also?.anchors) {
    ids.push(null);
    for (const p of also.anchors) extra.push({ kind: 'anchor', x: p.x, y: p.y, paths: [paths.length] });
    paths.push({ kind: 'polygon', commands: new Uint8Array(), coords: new Float32Array(), fillRule: 'nonzero' });
  }
  const held = clips;
  return {
    ids, index: createPathSnapIndex(paths, extra),
    ...(held ? { admits: (i: number, x: number, y: number) => held.get(i)?.every((p) => pathContainsPoint(p, x, y)) ?? true } : {}),
    ...(dependents ? { dependents } : {}),
  };
}

const indexers = createPart(createSceneSnapIndexer);

/** {@link createSceneSnapIndexer}, one per scene, so every source over a
 *  scene shares its index. */
export function sceneSnapIndex(scene: SnapScene, also?: SnapGeometry): SceneSnapIndex {
  return indexers(scene)(also);
}
