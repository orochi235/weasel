## A throwing paint release skips renderer teardown
- where: packages/renderer/src/contextResources.ts:146 (ContextResources.dispose)
- scenario: A registered paint binds a texture and its onRelease callback throws during renderer disposal. The callback error escapes before programs, texture caches, shared geometry, batch buffers and white texture are freed. WeaselRenderer has already marked itself disposed, so a second dispose cannot free the remaining resources.
- evidence: read
- severity: medium
- fix: packages/renderer/src/WeaselRenderer.ts
- size: function
- cause: fallible extension cleanup precedes remaining cleanup
- confidence: sure

## A throwing paint release prevents context recovery
- where: packages/renderer/src/contextResources.ts:111 (ContextResources.restore)
- scenario: A WebGL context is restored after a custom paint registered a release callback that throws. Restore exits before replacing the old batch program, caches and buffers. Subsequent frames can use handles from the lost context instead of the resources for the restored one.
- evidence: read
- severity: medium
- fix: packages/renderer/src/WeaselRenderer.ts
- size: function
- cause: fallible extension cleanup precedes resource rebuild
- confidence: sure

## Changing minification while WebGL is lost re-registers the lost renderer's image cache
- where: packages/renderer/src/contextResources.ts:136 (ContextResources.setImageMinification)
- scenario: A renderer with a smaller maximum texture size loses its context, then its host changes image minification while waiting for recovery. Context loss removes its image cache from the global live set, but the setter creates and registers a replacement immediately. The lost renderer again limits maxImageTextureSide and can report stale latest-frame image usage until recovery or disposal.
- evidence: read
- severity: low
- fix: packages/renderer/src/WeaselRenderer.ts
- size: function
- cause: cache replacement ignores context loss
- confidence: sure

## Point id reads can cull geometry that covers the sampled device pixel
- where: packages/renderer/src/cullDrawCommands.ts:40 (cullDrawCommands)
- scenario: At dpr 0.25 a point read at CSS x=3.9 samples the device pixel spanning x=0 through x=4. A picked rect spanning x=1 through x=2.5 covers that pixel's center at x=2, but the cull starts at x=2.9 and removes it. The point read returns no id where reading the same pixel in a full id frame returns the rect's id.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idRender.ts
- size: function
- cause: culling uses the unrounded request with fixed CSS slack
- confidence: sure

## Culling an isolated group's offscreen children can erase on-screen color
- where: packages/renderer/src/cullDrawCommands.ts:68 (cullOne)
- scenario: An isolated group contains a rect just left of a cull rect and has a color matrix with positive alpha bias and a constant color. Drawing the group normally allocates a surface rounded up to 64 device pixels, and the composite shader applies the bias even to transparent texels in that padding. A view intersecting the padding but missing the child by more than the cull slack loses the entire group and the pixels its composite would paint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: recursive culling ignores isolated composite coverage
- confidence: sure

## The culling oracle misses visible geometry whose vertices all lie outside the view
- where: packages/renderer/src/cullTree.fixture.ts:131 (paintsInside)
- scenario: A generated image quad covers a small view entirely, with all four corners outside it. The oracle returns false, so checkCull accepts dropping the image even though the entire view is painted. The same gap applies to filled and stroked triangles that cross the view without an interior vertex.
- evidence: read
- severity: low
- fix:
- size: function
- cause: vertex inclusion stands in for geometry intersection
- confidence: sure

## The culling oracle accepts dropping empty groups that clear the backdrop
- where: packages/renderer/src/cullTree.fixture.ts:122 (paintsInside)
- scenario: Place an empty destination-in group after a visible image. Its transparent surface clears the image under the active clip, but the oracle returns false from the empty children list, so checkCull accepts a cull that removes this group.
- evidence: read
- severity: low
- fix:
- size: function
- cause: oracle models child geometry but omits backdrop compositing
- confidence: sure

## A blurred translucent shadow is darker inside than its hard-edged counterpart
- where: packages/renderer/src/dropShadow.ts:84 (dropShadowCommand)
- scenario: Draw a large box shadow in rgba(0,0,0,0.5) with blur 8. Each of the seven overlapping layers applies the color's 0.5 alpha before source-over compositing, so the interior exceeds 0.5 alpha. With blur 0 the interior is exactly 0.5. Text shadows use the same per-layer alpha product, and the package changelog promises both blurred interiors match their hard-edged color.
- evidence: read
- severity: medium
- fix: packages/text-tools/src/node/textFrame.ts, packages/svg/src/fromKit.ts
- size: design
- cause: color opacity is multiplied into each layer before overlap
- confidence: sure

## A failed clipped group leaves stale stencil bits in an incremental tile bake
- where: packages/renderer/src/draw.ts:74 (drawGroup)
- scenario: During TileBake.draw, a nonconvex clip sets a stencil bit and then a child's paint binder throws. The caller catches the error and submits another draw to the same open bake. That draw preserves the scratch stencil, and the first group's bit was never cleared. A new clip reusing that depth also passes pixels inside the old clip but outside the new one.
- evidence: read
- severity: medium
- fix: packages/renderer/src/retain/bakeTile.ts
- size: function
- cause: clip and group exit are skipped on child failure
- confidence: sure

## The culling oracle loses outer effect reach across an intermediate clip
- where: packages/renderer/src/cullTree.fixture.ts:120 (paintsInside)
- scenario: An outer spreading effect contains a clipped ordinary group, which contains another effect and a visible child inside that clip. The clip can lie wholly left of the view while the outer effect spreads its output into the view. The inner effect overwrites outer with the intermediate clip, so the oracle intersects the final view with that clip and returns false, accepting removal of the outer effect.
- evidence: read
- severity: low
- fix:
- size: design
- cause: nested effects share a single output clip constraint
- confidence: sure

## Culling can drop a command even when one axis of its bounds is unknown
- where: packages/renderer/src/cullDrawCommands.ts:112 (boxMisses)
- scenario: A renderer caller supplies a transform whose x scale is temporarily NaN while the y scale and offscreen y translation are finite. The x bounds become NaN and the y bounds still reject the command. The documented NaN-keeps contract says any NaN bound should keep it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: separating-axis comparisons lack a NaN guard
- confidence: sure

## A stale profiling span aborts drawing a shorter frame
- where: packages/renderer/src/drawStream.ts:21 (drawStream)
- scenario: Reuse an ordered, nonoverlapping profiling span from a two-command frame after filtering that layer down to one command. The span still ends at 2; drawStream dispatches undefined at index 1 and throws before the closing flush, so an otherwise valid frame can be blank. Span bounds should be validated before drawing or clamped to account for the commands still present.
- evidence: read
- severity: low
- fix:
- size: function
- cause: profiling ranges are used as unchecked dispatch bounds
- confidence: sure

## Files read

packages/renderer/src/contextResources.ts
packages/renderer/src/cullDrawCommands.ts
packages/renderer/src/cullTree.fixture.ts
packages/renderer/src/draw.ts
packages/renderer/src/drawBatch.ts
packages/renderer/src/drawStream.ts
packages/renderer/src/dropShadow.ts

<!-- done: 12 findings, files read: 7 -->
