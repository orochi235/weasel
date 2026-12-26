/** Painters handed to one export, asked ahead of every painter a scene draws with for as long as it runs. */
import { createNodeShapes, type NodeShapeEntry, type NodeShapes, type RectPose } from '@weasel-js/core';

/**
 * `run` handed `shapes` with `painters` asked first, in the order given, the first that claims a node drawing it, and
 * after them what `shapes` resolves. Given none, `shapes` itself. A registry holds one painter per id, so a painter
 * whose id an earlier one already took goes in a registry of its own behind that one's: high painters resolve
 * nearest registry first. The painters are released when `run` returns or throws.
 */
export function withGivenPainters<T>(
  shapes: NodeShapes, painters: readonly NodeShapeEntry<unknown, RectPose>[], run: (shapes: NodeShapes) => T,
): T {
  if (painters.length === 0) return run(shapes);
  // Runs of the painters in which no id repeats, each a registry nearer than the next.
  const runs: NodeShapeEntry<unknown, RectPose>[][] = [[]];
  for (const p of painters) {
    if (runs.at(-1)!.some((q) => q.id === p.id)) runs.push([]);
    runs.at(-1)!.push(p);
  }
  const releases: (() => void)[] = [];
  try {
    let given = shapes;
    for (const each of [...runs].reverse()) {
      given = createNodeShapes({ parent: given });
      for (const p of each) releases.push(given.register(p, { priority: 'high' }));
    }
    return run(given);
  } finally {
    for (const release of releases) release();
  }
}
