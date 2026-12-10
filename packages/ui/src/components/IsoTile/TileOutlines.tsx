import type { ReactElement } from 'react';
import { outlineOf } from './isoGeometry';
import s from './IsoTile.module.css';

/** The traced tiles' outlines. A chart draws them after every tile, so no neighbor's faces cover an edge of one. */
export function TileOutlines({ at, width, height, depth }: {
  at: readonly { x: number; y: number }[];
  width: number;
  height: number;
  depth: number;
}): ReactElement {
  return (
    <>
      {at.map(({ x, y }) => (
        <polygon key={`${x},${y}`} className={s.outline} points={outlineOf({ x, y, width, height, depth })} />
      ))}
    </>
  );
}
