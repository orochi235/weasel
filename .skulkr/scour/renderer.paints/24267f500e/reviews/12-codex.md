## Translucent mesh patches lose the color on the other side of a shared edge
- where: packages/renderer/src/meshPaint/patchRaster.ts:51 (SplitTexels.paint)
- scenario: Bake two adjacent rectangular patches with distinct half-transparent colors and a shared edge through a texel center. Each patch paints opposite sides, but the bake emits only the side covered by the last patch. Reversing the patch order changes that seam texel even though the patch interiors do not overlap. The texel should resolve the contributions from both sides of the edge.
- evidence: read
- severity: medium
- fix: packages/renderer/src/meshPaint/bake.ts
- size: design
- cause: single-side resolve of split texels
- confidence: sure

## Removing a paint-kind override can expose a kind with the wrong shader and throw
- where: packages/renderer/src/paintKinds.ts:102 (registerPaintDrawKind)
- scenario: Register a paint kind with program P using source A, override the kind with P using source B, then independently register P with source B while it matches the live shader. Dispose the kind override. The old kind becomes live, but its shader restoration conflicts with the independent B holder and throws after the kind has already been uncovered. The registry should preserve a consistent kind and shader pairing across disposal.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: shader restoration validates after removing the override
- confidence: likely

## Warmup can stay pending after the requested paint kind is registered
- where: packages/renderer/src/paintKinds.ts:271 (waitForKind)
- scenario: Start warmPaintKinds for a kind with a deferred loader, then directly register its draw half while the deferred load remains pending. Lookups can draw the kind immediately, but warmup stays pending until the loader settles or its registration changes. The documented readiness condition is already satisfied once the draw half is registered.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: warmup observes loader changes without observing draw-kind registrations
- confidence: sure

## Paints using separately registered programs bypass fragment-position checks
- where: packages/renderer/src/paintedBounds.ts:159 (paintReadsRawPosition)
- scenario: Register a GLSL program reading gl_FragCoord.x with registerProgram, then return its id from a paint kind's bind without declaring it in the optional programs field. PaintBinding explicitly allows this. Atlas text using the kind at a nonzero x samples a scratch viewport placed at x=0, so the pattern shifts relative to a path with the same paint. Retained groups can also accept the paint despite its dependence on framebuffer position.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintKindTypes.ts, packages/renderer/src/draw/scratchPass.ts
- size: design
- cause: position detection sees only sources declared inline by the kind
- confidence: sure

## The public mesh patch type accepts control nets its geometry evaluators cannot read
- where: packages/renderer/src/meshPaint/surface.ts:30 (MeshPatch)
- scenario: A caller supplies eleven boundary points after omitting the final control while authoring a patch, with the expected four colors. The assignment typechecks, then evalPatch dereferences the missing point. A thirteen-point net also typechecks and evalPatch silently discards its extra control even though the bake rejects the patch. The public type should require the documented twelve or sixteen controls.
- evidence: read
- severity: low
- fix:
- size: design
- cause: unrestricted array type for fixed-size control nets
- confidence: sure

## Tile pattern handles give callers no way to release the generated bitmap
- where: packages/renderer/src/patterns/index.ts:30 (createTilePattern)
- scenario: Rebuild a custom tile while editing its color and unregister the old handle after each edit. Unregistering drops the registry reference and schedules the renderer's GPU copy for release, but its contract leaves closing the ImageBitmap to the caller. The tile API returns only the handle and never gives the caller ownership of the internally allocated bitmap, leaving native bitmap resources to garbage collection.
- evidence: read
- severity: low
- fix: packages/renderer/src/textures/registerTexture.ts
- size: design
- cause: generated bitmap has no explicit teardown owner
- confidence: sure

## Files read

packages/renderer/src/meshPaint/meshShader.ts
packages/renderer/src/meshPaint/patchRaster.ts
packages/renderer/src/meshPaint/surface.ts
packages/renderer/src/paintKindTypes.ts
packages/renderer/src/paintKinds.ts
packages/renderer/src/paintResources.ts
packages/renderer/src/paintScratch.ts
packages/renderer/src/paintToLocalUnits.ts
packages/renderer/src/paintedBounds.ts
packages/renderer/src/patterns-builtin.ts
packages/renderer/src/patterns/commandPaint.ts
packages/renderer/src/patterns/imagePatternId.ts
packages/renderer/src/patterns/index.ts
packages/renderer/src/patterns/patterns-builtin.ts
<!-- done: 6 findings, files read: 14 -->
