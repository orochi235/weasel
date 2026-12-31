/** Where the canvas cuts an edited node's glyphs, for the overlay standing in for them to be cut there too. */
import {
  boundsOfPath, meanScale, pathToD, rectBetween, transformPath, type Affine, type Path, type Rect, type View,
} from '@weasel-js/geom';
import { pathIntersect } from '@weasel-js/geom/booleans';
import {
  deriveParallaxView, nodeShapesOf, ownClipOf, sceneDerivedPathOf, scenePaintedPoseOf, shownLookup, type RectPose,
  type Scene, type SceneNode,
} from '@weasel-js/core';
import type { TextEditClipRect } from '@weasel-js/text-dom';

/** `view` as `layer` is drawn through it: its own on a parallax layer. */
export function layerView(scene: Pick<Scene<unknown, string, unknown>, 'layers'>, layer: string, view: View | undefined): View | undefined {
  const parallax = scene.layers.find((l) => l.id === layer)?.parallax;
  return view && parallax ? deriveParallaxView(view, parallax) : view;
}

/**
 * The region, in container pixels, that the canvas's box and the clips of
 * `node`'s containers leave of its glyphs, or null for no cut. Each clip is
 * where its container is painted, through the view of the container's own
 * layer. A hidden node has no cut from its containers: it is edited for a
 * path effect that shows it somewhere else.
 */
export function overlayClipOf<TData, TPose extends RectPose>(
  scene: Scene<TData, string, TPose>, node: SceneNode<TData, string, TPose>, view: View | undefined, canvas: Rect | undefined,
): TextEditClipRect | null {
  const clips = scene.isHidden(node.id) ? [] : containerClips(scene, node, view, canvas);
  let box: Rect | null = canvas ?? null;
  const shapes: Path[] = [];
  for (const clip of clips) {
    if (clip.kind !== 'rect') shapes.push(clip);
    box = meet(box, boundsOfPath(clip));
  }
  if (box === null || shapes.length === 0) return box;
  const shape = shapes.length === 1 ? shapes[0]! : pathIntersect(...shapes);
  const { x, y, width, height } = meet(box, boundsOfPath(shape));
  const rule = shape.kind === 'polygon' && shape.fillRule === 'evenodd' ? 'evenodd, ' : '';
  return { x, y, width, height, ...(width > 0 && height > 0 ? { clipPath: `path(${rule}"${pathToD(transformPath(shape, [1, 0, 0, 1, -x, -y]))}")` } : {}) };
}

/** The clip of each container of `node` that has one, in container pixels, `origin` being the canvas's corner there. */
function containerClips<TData, TPose extends RectPose>(
  scene: Scene<TData, string, TPose>, node: SceneNode<TData, string, TPose>, view: View | undefined, origin: Rect | undefined,
): Path[] {
  const out: Path[] = [];
  const shown = shownLookup(scene);
  const poseOf = scenePaintedPoseOf(scene);
  const pathOf = sceneDerivedPathOf(scene);
  for (let at = node.parent === null ? undefined : shown.get(node.parent); at; at = at.parent === null ? undefined : shown.get(at.parent)) {
    const container = at;
    const through = layerView(scene, container.layer, view);
    const clip = ownClipOf(container, poseOf(container), () => pathOf(container), nodeShapesOf(scene), through ? meanScale(through.scale) : undefined);
    if (clip !== null) out.push(transformPath(clip, screenOf(through, origin)));
  }
  return out;
}

/** The map from `view`'s world into container pixels. */
function screenOf(view: View | undefined, origin: Rect | undefined): Affine {
  const { x: sx, y: sy } = view?.scale ?? { x: 1, y: 1 };
  return [sx, 0, 0, sy, (origin?.x ?? 0) - (view?.x ?? 0) * sx, (origin?.y ?? 0) - (view?.y ?? 0) * sy];
}

/** What `a` and `b` share, empty where they do not meet. */
function meet(a: Rect | null, b: Rect): Rect {
  if (a === null) return rectBetween(b.x, b.y, b.x + b.width, b.y + b.height);
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  return { x, y, width: Math.max(0, Math.min(a.x + a.width, b.x + b.width) - x), height: Math.max(0, Math.min(a.y + a.height, b.y + b.height) - y) };
}
