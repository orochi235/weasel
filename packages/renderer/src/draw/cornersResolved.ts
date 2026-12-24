import { remapPerAnchor, resolveCornersWithSources } from '@weasel-js/geom';
import type { PathDrawCommand } from '../DrawCommand';
import { createPart } from '@weasel-js/registry';

/** The ribbon cache compares `vertexWidths` by reference, so a remapped copy
 *  has to be the same array on every frame its source array and the corner
 *  expansion (cached per path) are. */
const remappedBySources = createPart<readonly unknown[], WeakMap<Uint32Array, unknown[]>>(() => new WeakMap());

function remapped<T>(values: readonly T[], sources: Uint32Array, stride: number): T[] {
  const bySources = remappedBySources(values);
  let out = bySources.get(sources) as T[] | undefined;
  if (out === undefined) {
    out = remapPerAnchor(values, sources, stride);
    bySources.set(sources, out);
  }
  return out;
}

/** Every reader of a per-anchor array takes an empty one as absent, so it is left as it is. */
const given = <T>(values: readonly T[] | undefined): values is readonly T[] => values !== undefined && values.length > 0;

/** `cmd` with its path's corner shapes expanded, and its per-anchor colors
 *  and widths carried onto the anchors the expansion leaves. */
export function withCornersResolved(cmd: PathDrawCommand): PathDrawCommand {
  if (cmd.path.kind !== 'polygon') return cmd;
  const { path, anchorSources: src } = resolveCornersWithSources(cmd.path);
  if (path === cmd.path) return cmd;
  const out: PathDrawCommand = src && cmd.vertexColors && given(cmd.vertexColors)
    ? { ...cmd, path, vertexColors: remapped(cmd.vertexColors, src, 4) }
    : { ...cmd, path };
  if (src && cmd.stroke && (given(cmd.stroke.vertexColors) || given(cmd.stroke.vertexWidths))) {
    const { vertexColors, vertexWidths } = cmd.stroke;
    out.stroke = {
      ...cmd.stroke,
      ...(given(vertexColors) ? { vertexColors: remapped(vertexColors, src, 4) } : {}),
      ...(given(vertexWidths) ? { vertexWidths: remapped(vertexWidths, src, 1) } : {}),
    };
  }
  return out;
}
