## Culling drops paths moved into view by a registered paint vertex shader

- where: packages/renderer/src/cullDrawCommands.ts:85 (cullOne)
- scenario: Register a path fill paint with a GLSL vertex stage via `registerPaintDrawKind`. Have that stage translate the incoming vertices 100 CSS pixels right and draw a tagged rectangle whose unmodified geometry is just left of the canvas. A full ID render draws the translated rectangle. A rectangular ID read over it drops the path on its original geometry bound and returns the background ID.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintedBounds.ts
- size: design
- cause: path bounds assume that paint shaders preserve vertex positions
- confidence: sure

## A lost renderer keeps registered texture sources alive indefinitely

- where: packages/renderer/src/contextResources.ts:216 (contextLost)
- scenario: Draw a registered bitmap through a texture paint on WebGPU, lose the device, then unregister the bitmap and drop the application reference. Keep the renderer reachable as its owner would while handling the loss. Rendering stops and WebGPU never restores this renderer, so the texture cache is never swept or replaced. Its strong source map retains the bitmap despite the GPU texture being gone.
- evidence: read
- severity: medium
- fix: packages/renderer/src/cache/GLTextureCache.ts
- size: function
- cause: context loss abandons uploaded images but leaves the registered texture cache intact
- confidence: sure

## Failed context restoration deletes handles from the dead context

- where: packages/renderer/src/contextResources.ts:176 (restore)
- scenario: Restore a WebGL renderer that had already flushed a batch. If building the batch program fails after restoration, cleanup uses the previous generation's batch program and buffer ring. If uploading the quad fails after building the new program, cleanup still uses the previous generation's buffer ring. The cleanup attempts to delete old-generation handles on the restored context and can leave a GL error for a caller sharing that context.
- evidence: read
- severity: low
- fix:
- size: function
- cause: previous batch resources remain installed until replacement succeeds
- confidence: likely

## The cull oracle requires paint to survive outside a rotated clip

- where: packages/renderer/src/cullTree.fixture.ts:165 (spreadTo)
- scenario: Place a group clip whose transformed corners form a diamond at (50,10), (90,50), (50,90), (10,50) inside the view. Put a child effects group with reach 2 at DPR 1 under it, with its only paint a 1×1 quad at (12,12). That paint is farther than two pixels from the diamond even along both axes. The oracle replaces the diamond with its expanded bounding rectangle and returns true, so it rejects a cull that correctly drops the group. The inner effect group has no clip, and the failure comes from expanding the outer clip's bounding rectangle.
- evidence: read
- severity: low
- fix:
- size: function
- cause: expanding an AABB instead of the clipped polygon introduces false must-stay regions
- confidence: sure

## Blurring a translucent shadow changes how the parent color matrix maps its interior

- where: packages/renderer/src/dropShadow.ts:96 (dropShadowCommand)
- scenario: Draw a black shadow with color alpha 0.4 inside a group whose color matrix doubles alpha. With blur zero, the shadow interior has alpha 0.8. Add blur to the same large box and the fully covered interior has alpha 0.4. The isolated pass maps an opaque texel, clamps its doubled alpha to 1, then multiplies by 0.4. The color matrix should receive the shadow's authored alpha in both interiors.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/groupEffects.ts, packages/renderer/src/effects/effectPrelude.ts, packages/renderer/src/gpu/webgpu/wgsl/composite.ts
- size: design
- cause: the shadow's authored color alpha becomes post-matrix group opacity
- confidence: sure

## Files read

packages/renderer/src/contextResources.ts
packages/renderer/src/cullDrawCommands.ts
packages/renderer/src/cullTree.fixture.ts
packages/renderer/src/deviceScale.ts
packages/renderer/src/draw.ts
packages/renderer/src/drawBatch.ts
packages/renderer/src/drawStream.ts
packages/renderer/src/dropShadow.ts

<!-- done: 5 findings, files read: 8 -->
