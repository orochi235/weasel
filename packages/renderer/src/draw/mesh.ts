import type { GlMat3, Path } from '@weasel-js/geom';
import type { GLMeshHandle } from '../cache/GLMeshCache';
import { getMesh } from '../cache/cache';
import type { Mesh } from '@weasel-js/geom/tessellate';
import type { DrawContext } from './drawContext';
import { worldFlattenTolerance } from './flattenTolerance';

/** The curve-flattening tolerance for a path drawn under `transform`, now's by default, in its own units. */
export function flattenToleranceOf(ctx: DrawContext, transform: GlMat3 = ctx.state.transform): number {
  return worldFlattenTolerance(ctx.flattenTolerance, transform);
}

/** The fill mesh for `path` at the tolerance it draws under `transform`, now's by default. */
export function fillMesh(ctx: DrawContext, path: Path, transform?: GlMat3): Mesh {
  return getMesh(path, flattenToleranceOf(ctx, transform));
}

/** The persistent upload of a cached mesh. */
export function meshHandle(ctx: DrawContext, mesh: Mesh): GLMeshHandle {
  return ctx.meshCache.handleFor(mesh);
}

export function fillMeshHandle(ctx: DrawContext, path: Path, transform?: GlMat3): GLMeshHandle {
  return meshHandle(ctx, fillMesh(ctx, path, transform));
}
