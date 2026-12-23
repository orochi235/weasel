## A failed context rebuild keeps newly allocated GPU resources in a disabled renderer
- where: packages/renderer/src/contextResources.ts:164 (restore)
- scenario: A WebGL restoration successfully allocates the batch program and quad buffers, then createTexture returns null while creating the white texture. The catch abandons only the image cache. The renderer stays marked lost and keeps the new allocations until disposal or another context loss, even though it cannot render with them.
- evidence: read
- severity: medium
- size: design
- cause: resource rebuild publishes partial generations
- confidence: sure

## The culling oracle can discard an enclosing output clip and overclaim visibility
- where: packages/renderer/src/cullTree.fixture.ts:178 (paintsInside)
- scenario: An effects group with reach zero has a rectangular output clip wholly outside the view. It contains another reach-zero effects group with no clip and a rectangle inside the view. The outer recursion carries its offscreen clip in outer, but the inner group replaces it with an empty within list. The oracle then claims the rectangle must stay although the outer output clip makes culling the whole subtree correct. The ruled underclaim rationale does not apply because the replacement removes a restriction in this sequence. The current generator omits clips on effects groups, so it does not sample this case.
- evidence: read
- severity: low
- size: design
- cause: nested effect overwrites the enclosing output restriction
- confidence: sure

## Blur can recreate a shadow whose negative spread erased its source
- where: packages/renderer/src/dropShadow.ts:66 (dropShadowLayers)
- scenario: Give a 20-by-20 rounded box a spread of -12 and a blur of 12, as supported by the HUD box-shadow helper. Spread collapses the source on both axes, and the hard-edged path correctly returns no shape. With blur, the outer layers add up to 6 back to the spread before checking for collapse, creating a visible shadow with a peak at the full requested opacity. A blur should have no source to spread once the shadow box has collapsed.
- evidence: read
- severity: low
- size: line
- cause: collapse checked after adding blur extent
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
