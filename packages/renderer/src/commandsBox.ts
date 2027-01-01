import { mat3, type Rect } from '@weasel-js/geom';
import type { DrawCommand } from './DrawCommand';
import { listBox } from './paintedBounds';

/**
 * The box everything `cmds` can paint fits in, in the space they are drawn in, or null where they paint
 * nothing or nothing bounds them, as under a custom vertex shader. A `{ px }` length is read at scale 1. No renderer is
 * asked, so a custom shader is bounded by its registered source, even where one still draws the source before it.
 */
export function commandsBox(cmds: readonly DrawCommand[]): Rect | null {
  const b = listBox(cmds, mat3.identity(), 1);
  const box = { x: b.minX, y: b.minY, width: b.maxX - b.minX, height: b.maxY - b.minY };
  return Object.values(box).every(Number.isFinite) ? box : null;
}
