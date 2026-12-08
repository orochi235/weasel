# renderer.cache single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked mesh and image cache ownership, texture and ramp allocation, cleanup and retries, and derived mesh and marker cache helpers.

## Findings

- **A failed mesh upload can leave a stale handle in the cache** (medium, existing ledger finding, still present). `packages/renderer/src/cache/GLMeshCache.ts:77` queues the old mesh resources for cleanup before attempting the replacement upload. If upload fails, the lookup still returns the old entry on a later request for its attribute, even after cleanup has freed the resources. Later frames can therefore fail to draw that mesh.

No new distinct finding confirmed in this pass.
