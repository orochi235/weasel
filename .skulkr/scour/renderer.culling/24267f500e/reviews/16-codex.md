## Three nested effects can make the culling oracle require an invisible subtree
- where: packages/renderer/src/cullTree.fixture.ts:178 (paintsInside)
- scenario: With identity transforms, nest an outer zero-reach effect, a plain group with an offscreen rectangular clip, two more zero-reach effects, and a filled rectangle in view. The middle effect moves the offscreen clip into outer. The innermost effect replaces outer with the empty clips array. The oracle now requires the outer group to stay even though commandBox correctly intersects the middle group's output with the offscreen clip and drops the outer group. The overwrite removes an output constraint and expands the oracle's claimed region, so the ruled under-claim rationale does not apply.
- evidence: read
- severity: low
- size: function
- cause: inner effect discards a previously accumulated output clip
- confidence: sure

## Failed context restoration holds allocations from the failed rebuild
- where: packages/renderer/src/contextResources.ts:165 (ContextResources.restore)
- scenario: WebGL restores a canvas, recreates the batch program and shared quad, then fails to allocate the white texture. The catch abandons only the image cache. The newly allocated program and buffers stay live on a restored context while isLost prevents further rendering. They remain until the caller disposes the renderer or the context is lost again. A failed rebuild should release the resources allocated by that attempt, as the constructor does.
- evidence: read
- severity: low
- size: design
- cause: partial restore has no resource rollback
- confidence: sure

## Blur can resurrect an outer shadow whose negative spread collapsed its source
- where: packages/renderer/src/dropShadow.ts:65 (dropShadowLayers)
- scenario: Give a 20 by 20 HUD box an outer shadow with spread -12px and blur 12px. The spread collapses the casting shape. The outer layer still computes an 8 by 8 rectangle because the blur expansion is added before the size check, so the renderer draws a shadow from the collapsed shape. Spread should determine whether the casting shape has area before building the blur layers.
- evidence: read
- severity: low
- size: line
- cause: spread and blur combined before collapse check
- confidence: likely

## Files read

packages/renderer/src/contextResources.ts
packages/renderer/src/cullDrawCommands.ts
packages/renderer/src/cullTree.fixture.ts
packages/renderer/src/deviceScale.ts
packages/renderer/src/draw.ts
packages/renderer/src/drawBatch.ts
packages/renderer/src/drawStream.ts
packages/renderer/src/dropShadow.ts

<!-- done: 3 findings, files read: 8 -->
