## Uniform type lookup reports nonexistent elements as declared
- where: packages/renderer/src/gpu/webgl/GlProgram.ts:293 (declaration)
- scenario: Query uniformType('u_weights[8]') on a shader with active float u_weights[2], or uniformType('u_opacity[0]') on a shader with scalar float u_opacity. Both return float because the suffix is stripped. The API promises undefined for undeclared names.
- evidence: read
- severity: low
- fix:
- size: function
- cause: array suffix stripped without checking declaration shape or bounds
- confidence: sure

## A whole scratch resolve can bypass the Metal tile isolation
- where: packages/renderer/src/gpu/webgl/glTargets.ts:165 (resolve)
- scenario: The lower-left tile of a retained surface is the full size of the multisampled scratch and lands at (0, 0) in a larger destination. RetainedSurfaces' resolve callback can pass exactly those values. The condition bypasses the intermediate framebuffer even though the destination extends past the copied tile. On the ANGLE Metal path described in docs/traps/rendering.md, this permits writes past the tile into the adjacent surface region. The direct path needs destination bounds that contain the overreach.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fast path checks source extent and offset but ignores destination extent
- confidence: likely

## A direct multisampled resolve into an opaque target uses incompatible formats
- where: packages/renderer/src/gpu/webgl/glTargets.ts:174 (resolve)
- scenario: Create a four-sample RGBA8 scratch and a same-sized single-sample opaque RGB8 target, then resolve the full scratch at (0, 0). GL requires matching color formats for a multisample resolve and rejects the direct blit. The code still invalidates the scratch. The same copy at an offset can succeed because it resolves to an intermediate RGBA8 buffer first.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: direct multisample path ignores attachment formats
- confidence: sure

## A whole-image write strips an opaque render target's alpha guarantee
- where: packages/renderer/src/gpu/webgl/glResources.ts:239 (writeTexture)
- scenario: Create a single-sample opaque target and upload same-sized RGBA pixels with alpha 0 to its color texture. This meets the attachment write check. The whole-image upload redefines the RGB8 level as RGBA, so subsequent sampling and destination-alpha blending see 0 instead of the target's promised 1. The initial RGB8 allocation in emptyTexture only applies at creation.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/glTargets.ts
- size: design
- cause: opaque storage format is not retained by the texture wrapper
- confidence: sure

## Framebuffer allocation failure can redirect offscreen rendering to the canvas
- where: packages/renderer/src/gpu/webgl/glTargets.ts:107 (createTarget)
- scenario: Creating a target under GPU resource pressure returns null from createFramebuffer while the default framebuffer is still available. The non-null assertion has no runtime effect, so attachment calls target the default framebuffer and fail. Its completeness check can still pass, returning a target whose later clears and draws bind the canvas. Allocation failure should discard the new attachments and fail creation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unchecked framebuffer allocation lets the default framebuffer pass validation
- confidence: likely

## A failed resolve framebuffer allocation is cached and can blit into the canvas
- where: packages/renderer/src/gpu/webgl/glTargets.ts:147 (ensureResolved)
- scenario: A retained tile first needs an intermediate resolve framebuffer while GPU resource allocation fails. A null handle binds the canvas for the first blit, then binds it as the source for the second one. The failed intermediate remains cached on the scratch, so later resolves reuse it even if allocation could succeed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unchecked intermediate allocation published before completeness is known
- confidence: likely

## Files read

packages/renderer/src/gpu/webgl/GlProgram.ts
packages/renderer/src/gpu/webgl/WebGLDevice.ts
packages/renderer/src/gpu/webgl/bitmapCanvas.ts
packages/renderer/src/gpu/webgl/contextAttributes.ts
packages/renderer/src/gpu/webgl/glCache.ts
packages/renderer/src/gpu/webgl/glResources.ts
packages/renderer/src/gpu/webgl/glTargets.ts
packages/renderer/src/gpu/webgl/glUniformTypes.ts
packages/renderer/src/gpu/webgl/openWebGL.ts
packages/renderer/src/gpu/webgl/uniformUpload.ts

<!-- done: 6 findings, files read: 10 -->
