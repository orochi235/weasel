/** Painters handed to one export, asked ahead of every painter a scene draws with for as long as it runs. */
import { createNodeShapes, type NodeShapeEntry, type NodeShapes, type RectPose } from '@weasel-js/core';

/**
 * `run` handed `shapes` with `painters` asked first, the first that claims a node drawing it, and
 * after them what `shapes` resolves. Given none, `shapes` itself. The painters are released when
 * `run` returns or throws.
 */
export function withGivenPainters<T>(
  shapes: NodeShapes, painters: readonly NodeShapeEntry<unknown, RectPose>[], run: (shapes: NodeShapes) => T,
): T {
  if (painters.length === 0) return run(shapes);
  const given = createNodeShapes({ parent: shapes });
  const ids = new Set<string>();
  const releases: (() => void)[] = [];
  try {
    for (const p of painters) {
      // A second painter under one id is never reached, since the first claims ahead of it.
      if (ids.has(p.id)) continue;
      ids.add(p.id);
      releases.push(given.register(p, { priority: 'high' }));
    }
    return run(given);
  } finally {
    for (const release of releases) release();
  }
}
