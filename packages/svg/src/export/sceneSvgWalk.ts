/**
 * The walk every scene export makes: a scene's document as `SvgNode`s, each node written the way the
 * canvas paints it. A region export and a document export differ only in where the walk starts, what it
 * leaves out, and how it marks what it writes.
 */
import {
  annotationLayerIds,
  boundsOfPath,
  composeWorldPose,
  composesFrames,
  definesFrame,
  derivedDepOf,
  derivedPartsOf,
  documentOf,
  drawnParts,
  DRAWS_CHILDREN,
  DRAWS_SELF,
  effectivePose,
  findNodeShape,
  hiddenLayerIds,
  INHERIT,
  nodeShapesOf,
  pathInPoseBox,
  resolvePartPaint,
  scenePoseAdapter,
  type InheritedPaint,
  type NodeShapeEntry,
  type NodeShapes,
  type Path,
  type RectPose,
} from '@weasel-js/core';
import type { ExportScene } from '@weasel-js/export';
import { multiply, poseFrameInverseOf, poseFrameOf, transformPath, type Affine } from '@weasel-js/geom';
import {
  svgLeafFromKit,
  svgNodesFromKit,
  type SvgKitInherited,
  type SvgKitLeafData,
  type SvgKitPose,
  type SvgKitTree,
  type SvgKitTreeNode,
  type SvgNodesFromKitOptions,
} from './fromKit';
import { withGivenPainters } from './givenPainters';
import { sayVertexColors, svgFromPainter, warnOncePerCall } from './painterLeaf';
import type { SvgGroupNode, SvgNode } from '../types';

/** A node of an export's document. */
export type SceneNode = NonNullable<ReturnType<ExportScene['get']>>;

/** What {@link SceneSvgWalk.include} reads a scene with. */
export interface SceneSvgReads {
  /** Any node's world pose. */
  worldPoseOf(node: SceneNode): RectPose;
  /** The painters the walk draws with, `painters` first. */
  shapes: NodeShapes;
  /** Whether what is on a layer is exported: one shown, and not for annotations. */
  layerDraws(layer: string): boolean;
}

/** How one export walks a scene. */
export interface SceneSvgWalk {
  /** Painters asked before the registered ones (`registerNodeShape`), the first that claims a node drawing it. */
  painters?: readonly NodeShapeEntry<unknown, RectPose>[];
  /** Hears what a painter drew that SVG cannot hold, once per kind. */
  onWarn?: (message: string) => void;
  /** The ids the walk starts from, in paint order. */
  roots: readonly string[];
  /** Whether a node on an exported layer is written, with what is under it. Of a node on any other layer, only what is
   *  under it is, each node there asked in its turn. */
  include?(node: SceneNode, reads: SceneSvgReads): boolean;
  /** Mark what the walk writes: see `SvgNodesFromKitOptions`. A derived node's parts reach `stamp` as one
   *  group, `effect` telling it which node's they are. */
  marks?: Pick<SvgNodesFromKitOptions, 'mark' | 'stamp'> & {
    /** Decorate the `<g>` written for a group; `worldPoseOf` gives any node's world pose. */
    group?(id: string, group: SvgGroupNode, worldPoseOf: SceneSvgReads['worldPoseOf']): SvgGroupNode;
    /** Decorate the group a path effect's parts are written in. */
    effect?(node: SceneNode, group: SvgGroupNode): SvgGroupNode;
  };
}

const poseOf = (pose: RectPose): SvgKitPose => ({
  x: pose.x, y: pose.y, width: pose.width, height: pose.height,
  ...(pose.rotation ? { rotation: pose.rotation } : {}),
  ...(pose.transform ? { transform: pose.transform } : {}),
});

/** The painter of the app's own that draws `node`. The kit's (`kit:*`) are left to `svgLeafFromKit`, which
 *  writes their text, images, and markers as SVG. */
function painterOf(node: SceneNode, shapes: NodeShapes): NodeShapeEntry | undefined {
  const painter = findNodeShape(node, shapes);
  return painter && !painter.id.startsWith('kit:') ? painter as NodeShapeEntry : undefined;
}

const one = (nodes: SvgNode[]): SvgNode | null =>
  nodes.length === 0 ? null : nodes.length === 1 ? nodes[0]! : { kind: 'group', children: nodes };

const derives = (node: SceneNode): boolean =>
  node.kind !== 'group' && (node.dependsOn?.length ?? 0) > 0 && node.derivePath !== undefined;

const isPathEffect = (node: SceneNode): boolean =>
  (node.data as { pathEffect?: unknown } | undefined)?.pathEffect !== undefined;

/** Whether a layer of `scene` is exported: see {@link SceneSvgReads.layerDraws}. */
function exportedLayers(scene: ExportScene): (layer: string) => boolean {
  const hidden = hiddenLayerIds(scene);
  const annotations = annotationLayerIds(scene.layers);
  return (layer) => hidden?.has(layer) !== true && !annotations.has(layer);
}

/** `scene`'s document walked as `walk` says. */
export function sceneSvgNodes(live: ExportScene, walk: SceneSvgWalk): SvgNode[] {
  // An export writes the document, not what an open gesture or edit is showing.
  const scene = documentOf(live);
  return withGivenPainters(nodeShapesOf(scene), walk.painters ?? [], (shapes) => walkWith(scene, walk, shapes));
}

function walkWith(scene: ReturnType<typeof documentOf<ExportScene>>, walk: SceneSvgWalk, shapes: NodeShapes): SvgNode[] {
  const warn = warnOncePerCall(walk.onWarn);
  const layerDraws = exportedLayers(scene);
  const poseCache = new Map<string, RectPose>();
  // A child stores its pose in its parent's frame; the walk below is handed every pose in the world.
  const poses = { ...scenePoseAdapter(scene as never), getPose: (id: string) => effectivePose(scene, scene.get(id as never)!) };
  const pose = (node: SceneNode): RectPose => {
    let p = poseCache.get(node.id);
    if (p === undefined) {
      p = composeWorldPose(poses as never, node.id, scene.composition.compose as never) as RectPose;
      poseCache.set(node.id, p);
    }
    return p;
  };

  /** A path derived in `node`'s own frame, placed where the canvas draws it: through the nearest frame above. */
  const placed = (node: SceneNode, path: Path): { path: Path; pose: RectPose } => {
    const box = boundsOfPath(path);
    let frame = node.parent ?? null;
    while (frame !== null && !definesFrame(scene.get(frame)!)) frame = scene.get(frame)!.parent ?? null;
    const above = frame !== null && composesFrames(scene.composition) ? pose(scene.get(frame)!) : undefined;
    const at = above ? scene.composition.compose(above as never, box as never) as RectPose : box;
    return { path: pathInPoseBox(path, at), pose: at };
  };

  /** The frame the canvas draws `node`'s derived path through: its painted box turned by its own frame alone,
   *  where the painted pose carries its containers' turns as well. */
  const derivedFrameOf = (node: SceneNode): Affine | null => {
    const world = pose(node);
    if (poseFrameOf(world) === null) return null;
    const own = effectivePose(scene, node) as RectPose;
    return poseFrameOf({ ...world, rotation: own.rotation, transform: own.transform });
  };

  /** `path` as a painter is handed it: in its painted pose's frame, which its commands are drawn through. */
  const painterPath = (node: SceneNode, path: Path): Path => {
    const undo = poseFrameInverseOf(pose(node));
    if (undo === null) return path;
    const redo = derivedFrameOf(node);
    return transformPath(path, redo === null ? undo : multiply(undo, redo));
  };

  /** A derived path's parts, each painted as the derived-node painter paints it. */
  const derivedNodes = (node: SceneNode, path: Path, inherited: SvgKitInherited): SvgNode[] => {
    const split = derivedPartsOf(path);
    // The canvas colors a whole derived path's anchors by the node's vertex colors, which SVG cannot.
    if (!split) sayVertexColors(warn, node.data as SvgKitLeafData | undefined);
    const parts = split ?? [{ path, fill: INHERIT, stroke: INHERIT }];
    const effect = isPathEffect(node);
    const drawn = parts.flatMap((part) => {
      const at = effect ? placed(node, part.path) : { path: part.path, pose: boundsOfPath(part.path) };
      const paint = resolvePartPaint(part, node.data as SvgKitLeafData, inherited as InheritedPaint);
      sayVertexColors(warn, { stroke: paint.stroke });
      return svgLeafFromKit({ path: at.path, ...paint }, at.pose) ?? [];
    });
    const frame = derivedFrameOf(node);
    return frame && drawn.length > 0 ? [{ kind: 'group', transform: frame, children: drawn }] : drawn;
  };

  const tree: SvgKitTree = {
    roots: walk.roots,
    childrenOf: (id) => scene.childrenOf(id as never),
    // This tree's poses are world, so a boolean group's result is handed over placed in it too.
    derivedPathOf: (id) => {
      const path = derivedDepOf(scene, id as never)?.path ?? null;
      return path && placed(scene.get(id as never)!, path).path;
    },
    get(id) {
      const node = scene.get(id as never);
      if (!node) return undefined;
      return {
        kind: node.kind, data: node.data, pose: poseOf(pose(node)), parent: node.parent ?? null,
        ...(node.hidden ? { hidden: true } : {}),
        ...(node.consumesChildren ? { consumesChildren: true } : {}),
        ...(node.clip ? { clip: node.clip } : {}),
        ...(node.clipFromPose ? { clipFromPose: node.clipFromPose as SvgKitTreeNode['clipFromPose'] } : {}),
        // The canvas hands the callback the scene node, which a consumer's callback can read the id or layer of.
        ...(node.copiesFromPose ? { copiesFromPose: (at: SvgKitPose) => node.copiesFromPose!(at as never, node as never) } : {}),
      };
    },
  };

  const marks = walk.marks ?? {};
  const reads: SceneSvgReads = { worldPoseOf: pose, shapes, layerDraws };
  return svgNodesFromKit(tree, {
    shapes,
    ...(walk.onWarn ? { onWarn: walk.onWarn } : {}),
    ...(marks.group ? { group: (id, g) => marks.group!(id, g, pose) } : {}),
    ...(marks.mark ? { mark: marks.mark } : {}),
    ...(marks.stamp ? { stamp: marks.stamp } : {}),
    include(id) {
      const node = scene.get(id as never);
      if (!node) return false;
      // A hidden node is written, marked hidden, so its flag is left out of the question.
      const parts = drawnParts({ consumesChildren: node.consumesChildren === true }, layerDraws(node.layer));
      if ((parts & DRAWS_SELF) === 0) return (parts & DRAWS_CHILDREN) !== 0 ? 'children' : false;
      return walk.include ? walk.include(node, reads) : true;
    },
    leaf(id, kit, inherited) {
      const node = scene.get(id as never)!;
      // A boolean group's result is written by `svgNodesFromKit`, its operands hidden under it.
      if (node.consumesChildren) return undefined;
      const path = derives(node) ? derivedDepOf(scene, node.id)?.path ?? null : null;
      // A marked effect is written though it shows nothing, so it reopens live.
      if (marks.effect && isPathEffect(node) && derives(node)) {
        return marks.effect(node, { kind: 'group', children: path ? derivedNodes(node, path, inherited) : [] });
      }
      // A painter of the app's own claims a node ahead of the kit's derived painter, as on the canvas.
      const painter = painterOf(node, shapes);
      if (painter) {
        const derived = derives(node) ? { derivedPath: path && painterPath(node, path) } : undefined;
        return svgFromPainter(painter, node, kit.pose, inherited, warn, derived);
      }
      if (path) return one(derivedNodes(node, path, inherited));
      // Deriving nothing, the canvas paints nothing; an export that marks keeps the node so it reopens.
      return derives(node) && !walk.marks ? null : undefined;
    },
  });
}
