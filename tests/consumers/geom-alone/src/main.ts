/** A consumer of the geometry package alone: what it draws on without either of the package's optional peers. */
import { asPolygonPath, boundsOfPath, rectPath } from '@weasel-js/geom';
import { bilinearQuad, boxWarpMap, planeOver, warpPath } from '@weasel-js/geom/warp';

const isAbsent = (spec: string) => import(spec).then(() => false, (err: { code?: string }) => err.code === 'ERR_MODULE_NOT_FOUND');

const checks: [string, () => boolean | Promise<boolean>][] = [
  ['has no earcut or polygon-clipping to load', async () => (await isAbsent('earcut')) && isAbsent('polygon-clipping')],
  ['maps the unit square onto a quad', () => {
    const at = bilinearQuad([{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 2 }, { x: 0, y: 2 }])(0.5, 0.5);
    return at.x === 2 && at.y === 1;
  }],
  ['carries a path through a plane warp', () => {
    const source = asPolygonPath(rectPath(0, 0, 10, 10));
    const plane = planeOver({ x: 0, y: 0, width: 10, height: 10 });
    const [a, , c, d] = plane.corners;
    const box = boundsOfPath(warpPath(source, boxWarpMap({ ...plane, corners: [a, { x: 30, y: 0 }, c, d] }, source)));
    return Math.abs(box.width - 30) < 1e-6 && Math.abs(box.height - 10) < 1e-6;
  }],
];

for (const [i, [name, holds]] of checks.entries()) {
  if (!(await holds())) throw new Error(`geom consumer: ${name} did not hold`);
  console.log(`[geom] ok ${i + 1}/${checks.length} ${name}`);
}
console.log('[geom] passed');
