/** What a tree of drafts draws, measured before it is in a scene. */
import {
  contentBoxes, derivedDepOf, IDENTITY_POSE_COMPOSITION, nodeShapesOf, pathEffectNode, sceneContentBounds, unionAabb,
  type DerivedDep, type NodeShapes, type PathEffectDerivations, type RectPose, type Scene, type SceneNode,
} from '@weasel-js/core';
import { INHERIT } from '@weasel-js/paint';
import type { NodeId } from '@weasel-js/routing';
import { boundsOfPath, type Scale2, type Path } from '@weasel-js/geom';
import { drawsInk, strokeShows } from './draftInk';
import type { SettledDrafts } from './draftSettle';
import type { SvgKitLeafData } from '../export/fromKit';
import type { SvgSceneDraft } from './unpack';

/** The layer of each node that paints nothing itself: a layer that is not shown leaves out the node and not what it holds. */
const UNPAINTED = 'unpainted';
const LAYERS = [{ id: 'drawn' }, { id: UNPAINTED, visible: false }];

type DraftView = Scene<unknown, string, unknown> & { shapes: NodeShapes; derivedPathOf(id: NodeId): Path | null | undefined };

/** A node of the view, as the bounds readers and a path effect's derivation read one. */
interface ViewNode {
  readonly id: NodeId;
  readonly kind: 'mark' | 'group';
  readonly parent: NodeId | null;
  readonly data: unknown;
  readonly clip?: unknown;
  readonly hidden?: true;
  readonly consumesChildren?: true;
  readonly dependsOn?: readonly NodeId[];
  readonly derivePath?: PathEffectDerivations['derivePath'];
  pose: unknown;
  layer: string;
}

/** `data` less a stroke or border that does not show, whose width would count as ink beside a fill that does. */
function withShownStrokes(data: unknown): unknown {
  const { stroke, border } = (data ?? {}) as SvgKitLeafData;
  const hides = (s: typeof stroke): boolean => s != null && s !== INHERIT && !strokeShows(s);
  if (!hides(stroke) && !hides(border)) return data;
  return { ...data as object, ...(hides(stroke) ? { stroke: null } : {}), ...(hides(border) ? { border: null } : {}) };
}

function viewNodeOf(d: SvgSceneDraft<unknown>, live: boolean, pathEffects: PathEffectDerivations | null): ViewNode {
  const at = { id: d.id as NodeId, parent: d.parentId as NodeId | null, pose: d.pose, layer: LAYERS[0]!.id, ...(d.hidden ? { hidden: true as const } : {}) };
  if (live && pathEffects && d.kind === 'group' && d.effect?.sources) {
    const { kind, data, dependsOn, derivePath } = pathEffectNode(d.effect.effect, d.effect.sources as NodeId[], at.layer, pathEffects);
    return { ...at, kind, data, dependsOn, derivePath };
  }
  return {
    ...at, kind: d.kind, data: withShownStrokes(d.data),
    ...(d.clip ? { clip: d.clip } : {}), ...(d.kind === 'mark' && d.boolean ? { consumesChildren: true as const } : {}),
  };
}

/** The settled drafts as the scene core's bounds readers take, each pose in world and each live effect over the path it
 *  derives. `scene` is the one they are for. */
function draftScene({ drafts, live }: SettledDrafts<unknown>, scene: object, pathEffects: PathEffectDerivations | null): DraftView {
  const children = new Map<string | null, string[]>();
  const nodes = new Map<string, ViewNode>();
  for (const d of drafts) {
    const siblings = children.get(d.parentId);
    if (siblings) siblings.push(d.id);
    else children.set(d.parentId, [d.id]);
    nodes.set(d.id, viewNodeOf(d, live.has(d.id), pathEffects));
  }
  const none: readonly string[] = [];
  const paths = new Map<string, Path | null>();
  const view = {
    nodes, layers: LAYERS, shapes: nodeShapesOf(scene), composition: IDENTITY_POSE_COMPOSITION, overrides: { read: () => undefined, ids: () => none, getGeneration: () => 0 }, roots: children.get(null) ?? none,
    get: (id: string) => nodes.get(id), childrenOf: (id: string) => children.get(id) ?? none, derivedPathOf: (id: string) => paths.get(id),
  } as unknown as DraftView;
  // In draft order, a live effect's sources that are effects themselves are ahead of it.
  for (const n of nodes.values()) {
    if (!n.derivePath) continue;
    const path = n.derivePath(n, n.dependsOn!.map((id) => sourceIn(view, scene, id)));
    paths.set(n.id, path);
    if (path) n.pose = boundsOfPath(path);
  }
  for (const n of nodes.values()) if (!drawsInk(n as SceneNode<unknown, string, unknown>, view)) n.layer = UNPAINTED;
  return view;
}

/** `id` as a path effect reads it: drawn by `scene`'s painters, which the view is no part of, over a path already derived. */
function sourceIn(view: DraftView, scene: object, id: NodeId): DerivedDep<unknown> | undefined {
  const dep = derivedDepOf(view, id);
  const path = view.derivedPathOf(id);
  return dep && Object.create(dep, { scene: { value: scene }, ...(path ? { path: { value: path } } : {}) }) as DerivedDep<unknown>;
}

/** What a file's drafts cover, in the file's own units. */
export interface DraftBounds {
  /** The union of the roots' own poses, as any container's pose is of its children's. */
  readonly poses: RectPose;
  /** The box of what they draw in a view at `scale` pixels to the unit, which a `{ px }` length is resolved at: strokes
   *  counted, and what is hidden, transparent, or cut away by a clip not. {@link poses} where nothing is drawn. */
  drawnAt(scale: number | Scale2): RectPose;
}

/** Measures `settled`, one draft or more, whose live effects derive through `pathEffects`, as `scene`'s painters draw them. */
export function draftBounds(settled: SettledDrafts<unknown>, scene: object, pathEffects: PathEffectDerivations | null): DraftBounds {
  const view = draftScene(settled, scene, pathEffects);
  const poses = unionAabb(view.roots.map((id) => view.get(id)!.pose as RectPose))!;
  return {
    poses,
    drawnAt(scale) {
      const { boxOf, ownBoxOf, childrenBoxOf } = contentBoxes(view, (id) => view.get(id)?.pose, { scale });
      return sceneContentBounds(view, boxOf, undefined, { ownBoxOf, childrenBoxOf, scale }) ?? poses;
    },
  };
}
