# p-touch single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked tape geometry, print raster and cut handling, and LBX object mapping and raster fallback.

## Findings

- **LBX export loses blends against editable objects** (medium). `packages/p-touch/src/lbx/writeLbx.ts:145` sends a group with a non-default composite mode to the raster fallback. The flush at `packages/p-touch/src/lbx/writeLbx.ts:221` renders only consecutive fallback commands onto a clear raster. Earlier editable objects are emitted separately, so they are absent from the backdrop when the renderer computes the blend. Overlapping artwork can therefore look different in the exported label than in the scene.
