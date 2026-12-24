import { polygonFromPoints, type PolygonPath } from '@weasel-js/geom';

/** The outline itself exceeds the even-odd resolve budget, so its stroke follows only that outline. */
export function stencilledOutline(x: number, y: number, radius: number): PolygonPath {
  return polygonFromPoints(Array.from({ length: 200 }, (_, k) => {
    const angle = k * 99 * Math.PI / 100;
    return { x: x + radius * Math.cos(angle), y: y + radius * Math.sin(angle) };
  }), { fillRule: 'evenodd' });
}
