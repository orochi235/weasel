import type { Path } from '@weasel-js/core/math';
import { transformPath, type Affine } from '@weasel-js/geom';
import type { Bounds, OutlineContext, OutlineDef } from './types';

const DIAGONAL: Affine = [0, 1, 1, 0, 0, 0];

const box = ({ x, y, width, height }: Bounds): Bounds => ({ x: y, y: x, width: height, height: width });
const size = ({ width, height }: Pick<Bounds, 'width' | 'height'>) => ({ width: height, height: width });
const turn = (draw: (bounds: Bounds, ctx?: OutlineContext) => Path) => (bounds: Bounds, ctx?: OutlineContext): Path =>
  transformPath(draw(box(bounds), ctx), DIAGONAL);

/** `def` mirrored across its diagonal: what it draws in a box `w × h` drawn in the `h × w` one and
 *  flipped, so its paths, its content box, and its sizing for content all turn together. */
export function transposeOutline(def: OutlineDef): OutlineDef {
  const { detail, solid, content, boxForContent } = def;
  return {
    path: turn((b, ctx) => def.path(b, ctx)),
    ...(detail !== undefined ? { detail: turn((b, ctx) => detail.call(def, b, ctx)) } : {}),
    ...(solid !== undefined ? { solid: turn((b, ctx) => solid.call(def, b, ctx)) } : {}),
    ...(content !== undefined ? { content: (b: Bounds, ctx?: OutlineContext) => box(content.call(def, box(b), ctx)) } : {}),
    ...(boxForContent !== undefined
      ? { boxForContent: (c: Pick<Bounds, 'width' | 'height'>, ctx?: OutlineContext) => size(boxForContent.call(def, size(c), ctx)) }
      : {}),
  };
}
