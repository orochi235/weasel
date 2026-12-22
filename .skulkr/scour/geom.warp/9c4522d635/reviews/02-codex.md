# geom.warp — Codex single pass

Reviewed Weasel main at 41b79be53fe0747c2bb511a86edd4a503f632ad3. Static review covered plane and cloth mapping, pin mesh generation and lookup, ARAP and injectivity, interpolation, triangulation refinement, and path refitting.

## Pin warp builds its mesh against the outline before corner shaping

Medium severity. Confirmed by source inspection in `packages/geom/src/warp/pinWarpMesh.ts` at `ringsOf` and in `packages/geom/src/tessellate/tessellate.ts` at `tessellate` and `flattenPolygon`. The renderer expands corner specs before flattening. Pin meshing calls the shared flattener with the original path, and the flattener only reads its stored commands and coordinates. The mesh can therefore cover space outside a visibly rounded corner, and a pin in that space can be treated as an interior pin instead of snapping to the visible outline. Pin meshing should use the same corner-expanded fill geometry as rendering.
