/** The path a scene draws for an edge spec, read from the specs themselves. */
import type { Path } from '@weasel-js/core';
import type { Rect } from '@weasel-js/geom';
import { EDGE_DERIVE_PATH } from '../edge';
import type { DiagramSpec } from '../dataTypes';

/** The path edge spec `edge` draws: its own `derivePath` (`EDGE_DERIVE_PATH`
 *  when it names none) over the two specs it depends on, each at `poseOf` its
 *  id, which answers where the scene draws it. The same derivation the scene
 *  runs, so a reader of this path measures the route that is drawn. `null`
 *  when an end is missing or the edge draws nothing. */
export function specPath(
  specs: ReadonlyMap<string, DiagramSpec>, edge: DiagramSpec, poseOf: (id: string) => Rect | undefined,
): Path | null {
  const [from, to] = (edge.dependsOn ?? []) as readonly string[];
  const dep = (id: string | undefined) => {
    const n = id === undefined ? undefined : specs.get(id);
    const pose = id === undefined ? undefined : poseOf(id);
    return n === undefined || pose === undefined ? undefined : { node: { id: id!, kind: n.kind ?? 'mark', data: n.data }, pose };
  };
  const a = dep(from);
  const b = dep(to);
  if (a === undefined || b === undefined) return null;
  const derive = (edge.derivePath as typeof EDGE_DERIVE_PATH | undefined) ?? EDGE_DERIVE_PATH;
  return derive(edge as never, [a, b] as never);
}
