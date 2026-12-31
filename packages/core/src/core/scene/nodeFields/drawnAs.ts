/** How a view draws one node, asked by what offers it to a pointer: a snap source, an affordance. */
import type { AnyScene } from '../anyScene';
import type { NodeId } from '@weasel-js/routing';
import type { DrawnRungs, RungId } from '../nodeState/nodeLod';

/** `(id) => the rung` a view that drew `drawn` of `scene` shows it at: `'full'` for a node with one rung, or `null` for
 *  one it does not draw, at `'none'` or inside a container drawn as one item. Everything is in full with no record. */
export function drawnAsIn(scene: AnyScene, drawn: DrawnRungs | undefined): (id: string) => RungId | null {
  if (!drawn) return () => 'full';
  return (id) => {
    const rung = drawn.rungOf(id) ?? 'full';
    if (rung === 'none') return null;
    let parent = scene.get(id as NodeId)?.parent ?? null;
    while (parent !== null) {
      if (drawn.skips(parent)) return null;
      parent = scene.get(parent)?.parent ?? null;
    }
    return rung;
  };
}
