import type { Rect } from '@weasel-js/geom';
import type { CSSProperties } from 'react';
import type { LensHitBox } from './lensHitBoxes';

/** A box's rect, and its place in the layer's stacking order, as the custom properties the lens stylesheet places it by. */
export function boxStyle(rect: Rect, z: number): CSSProperties {
  // A measured rect has nowhere to live but the element's own style; set as
  // custom properties, which the stylesheet reads.
  return {
    ['--lk-lens-x' as string]: `${rect.x}px`,
    ['--lk-lens-y' as string]: `${rect.y}px`,
    ['--lk-lens-w' as string]: `${rect.width}px`,
    ['--lk-lens-h' as string]: `${rect.height}px`,
    ['--lk-lens-z' as string]: z,
  } as CSSProperties;
}

/** A hit box's rect, and the ellipse it is clipped to, from its own top left. */
export function hitBoxStyle(box: LensHitBox, z: number): CSSProperties {
  const { rect, clip } = box;
  if (!clip) return boxStyle(rect, z);
  return {
    ...boxStyle(rect, z),
    ['--lk-lens-clip-rx' as string]: `${clip.width / 2}px`,
    ['--lk-lens-clip-ry' as string]: `${clip.height / 2}px`,
    ['--lk-lens-clip-cx' as string]: `${clip.x + clip.width / 2 - rect.x}px`,
    ['--lk-lens-clip-cy' as string]: `${clip.y + clip.height / 2 - rect.y}px`,
  } as CSSProperties;
}
