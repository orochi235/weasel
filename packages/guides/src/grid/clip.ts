import type { DrawCommand } from '@weasel-js/renderer';
import { transformPoint, PATH_L, PATH_M, PATH_Z, type Affine, type Point, type PolygonPath, type Rect } from '@weasel-js/geom';

/** `r`'s corners in order, carried through `frame` where there is one. */
export function rectOutline(r: Rect, frame?: Affine): Point[] {
  const corners = [
    { x: r.x, y: r.y },
    { x: r.x + r.width, y: r.y },
    { x: r.x + r.width, y: r.y + r.height },
    { x: r.x, y: r.y + r.height },
  ];
  if (!frame) return corners;
  return corners.map((p) => {
    const [x, y] = transformPoint(frame, p.x, p.y);
    return { x, y };
  });
}

/** `children` drawn inside `outline` with each of `holes` cut out of it. The renderer clips by parity, so two holes
 *  in one clip would put back where they overlap, and a hole past the outline would add its overhang: each hole
 *  gets its own clip, the outline XOR that hole, and nested clips intersect; one more on the outline alone cuts what
 *  the holes add past it. */
export function withHoles(
  outline: readonly Point[], holes: readonly (readonly Point[])[], children: DrawCommand[],
): DrawCommand {
  const [first, ...rest] = holes;
  if (!first) return { kind: 'group', clip: clipOf([outline]), children };
  let inner: DrawCommand[] = [{ kind: 'group', clip: clipOf([outline]), children }];
  for (const h of rest) inner = [{ kind: 'group', clip: clipOf([outline, h]), children: inner }];
  return { kind: 'group', clip: clipOf([outline, first]), children: inner };
}

/** `contours` as one even-odd clip. */
export function clipOf(contours: readonly (readonly Point[])[]): PolygonPath {
  const commands: number[] = [];
  const coords: number[] = [];
  // Measured from the outline's first corner, so a clip far from world zero keeps its fraction in float32.
  const origin = contours[0]?.[0] ?? { x: 0, y: 0 };
  for (const contour of contours) {
    contour.forEach((p, i) => {
      commands.push(i === 0 ? PATH_M : PATH_L);
      coords.push(p.x - origin.x, p.y - origin.y);
    });
    commands.push(PATH_Z);
  }
  return {
    kind: 'polygon', commands: new Uint8Array(commands), coords: new Float32Array(coords), fillRule: 'evenodd',
    origin: { x: origin.x, y: origin.y },
  };
}
