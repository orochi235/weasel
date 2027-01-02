import { meanScale, poseFrameOf, type Scale2 } from '@weasel-js/geom';
import type { Node } from 'core/scene/types';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import { inheritedPaintIn } from '../shapeTrait/inheritedPaints';
import type { NodeInkCtx } from '../shapeTrait/NodeShape';
import type { DrawnBoundsScene } from './drawnBounds';

/** Measures screen-pixel widths in the same frame as the paint. */
export function inkCtx(scale: number | Scale2 | undefined, own: Bounds): NodeInkCtx | undefined {
  const frame = poseFrameOf(own);
  const zoom = scale ?? 1;
  if (frame === null && typeof zoom === 'number') return scale === undefined ? undefined : { scale: zoom };
  const sx = typeof zoom === 'number' ? zoom : zoom.x;
  const sy = typeof zoom === 'number' ? zoom : zoom.y;
  const mean = typeof zoom === 'number' ? zoom : meanScale(zoom);
  if (frame === null) return { scale: mean, screen: [sx, 0, 0, sy] };
  const [a, b, c, d] = frame;
  return { scale: mean, screen: [sx * a, sy * b, sx * c, sy * d] };
}

export function withInherited(
  scene: DrawnBoundsScene,
  node: Node<unknown, string, unknown>,
  ctx: NodeInkCtx | undefined,
): NodeInkCtx | undefined {
  const inherited = inheritedPaintIn(scene, node);
  const shapes = scene.shapes;
  if (inherited === undefined && shapes === undefined) return ctx;
  return { ...ctx, ...(inherited === undefined ? {} : { inherited }), ...(shapes === undefined ? {} : { shapes }) };
}
