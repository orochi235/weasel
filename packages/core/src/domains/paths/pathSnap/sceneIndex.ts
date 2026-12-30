import { nodeAsShown, shownGateSource } from 'core/scene/nodeAsShown';
import { createPart } from '@weasel-js/registry';
import { nodeShapesOf } from 'canvas/nodeShapeRegistry';
import {
  createPathSnapIndex, type Path, type PathSnapIndex, type PathSnapTarget,
} from '@weasel-js/geom';
import type { Scene } from 'core/scene/types';
import { isAnnotationLayer } from 'core/scene/annotation';
import { nodeGates } from 'core/scene/nodeGates';
import { DRAWS_SELF } from 'core/scene/drawnParts';
import { drawnNodeOf, nodeFramesOf, shownIn } from '../nodeFrame';
import type { SnapGeometry } from 'interactions/actions/snapDep';
import { nodeSnapGeometry } from './snapGeometry';
import { geometryGenerationOf } from 'canvas/nodeOutline';
import { nodeMemoGeneration } from 'core/scene/nodeMemo';

type SnapScene = Scene<unknown, string, unknown>;

/** A scene's paths indexed for snapping; `ids[i]` is the node path `i` came
 *  from, or null for a path of the query's own (`also`). */
export interface SceneSnapIndex {
  ids: (string | null)[];
  index: PathSnapIndex;
}

/** Indexes every leaf of `scene` with geometry (`nodeSnapGeometry`) that draws itself (`nodeGates` `parts`:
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
    const notes = new Set(layers.filter(isAnnotationLayer).map((l) => l.id));
    const gates = nodeGates(shownGateSource({ layers, overrides: scene.overrides, get: (id) => scene.nodes.get(id) }));
    const ids: (string | null)[] = [];
    const paths: Path[] = [];
    const extra: PathSnapTarget[] = [];
    const frameOf = nodeFramesOf(scene);
    const painters = nodeShapesOf(scene);
    for (const node of scene.nodes.values()) {
      if (node.kind !== 'mark' || notes.has(node.layer) || (gates.parts(node.id) & DRAWS_SELF) === 0) continue;
      const g = nodeSnapGeometry(nodeAsShown(scene.overrides, node), shownIn(frameOf(node), drawnNodeOf(scene, node)).pose, painters);
      if (!g) continue;
      for (const p of g.points) extra.push({ ...p, paths: [paths.length] });
      ids.push(node.id);
      paths.push(g.path);
    }
    for (const path of also?.paths ?? []) { ids.push(null); paths.push(path); }
    if (also?.anchors) {
      ids.push(null);
      for (const p of also.anchors) extra.push({ kind: 'anchor', x: p.x, y: p.y, paths: [paths.length] });
      paths.push({ kind: 'polygon', commands: new Uint8Array(), coords: new Float32Array(), fillRule: 'nonzero' });
    }
    const built = { ids, index: createPathSnapIndex(paths, extra) };
    slots[key] = { version, overrides, scroll, shapes, geometry, layers, also, built };
    return built;
  };
}

const indexers = createPart(createSceneSnapIndexer);

/** {@link createSceneSnapIndexer}, one per scene, so every source over a
 *  scene shares its index. */
export function sceneSnapIndex(scene: SnapScene, also?: SnapGeometry): SceneSnapIndex {
  return indexers(scene)(also);
}
