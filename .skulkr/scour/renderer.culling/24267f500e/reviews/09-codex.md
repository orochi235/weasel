## Rectangular ID reads can drop effects that reach the rectangle vertically
- where: packages/renderer/src/cullDrawCommands.ts:67 (cullOne)
- scenario: Render a finite-reach effect on a canvas whose fractional CSS dimensions round to different horizontal and vertical device scales. In a rectangular ID read, when the horizontal scale is larger, a group just beyond the vertical edge can have its output reach the read window under the renderer's vertical scale. The cull uses the horizontal scale for both axes, so it can drop the group when the reach difference exceeds the one-pixel slack.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idRender.ts
- size: function
- cause: one scalar for independently rounded axes
- confidence: sure

## A failed GPU rebuild can leave a restored renderer using dead handles
- where: packages/renderer/src/contextResources.ts:162 (restore)
- scenario: After context loss, the restored device fails to allocate the quad index buffer. The restore listener has already cleared the lost flag, and the rebuild keeps the previous generation's quad and batch because their replacements were never assigned. A subsequent render proceeds against the mixed generation and can use invalid objects.
- evidence: read
- severity: medium
- fix: packages/renderer/src/WeaselRenderer.ts, packages/renderer/src/contextLoss.ts
- size: design
- cause: restore publishes availability before GPU rebuild succeeds
- confidence: sure

## The must-stay oracle treats rotated clip boxes as painted area
- where: packages/renderer/src/cullTree.fixture.ts:158 (paintsInside)
- scenario: The generator can rotate a rectangular clip into a diamond and place a child image and the view in a corner of the diamond's axis-aligned bounding box, wholly outside the diamond itself. The oracle declares the group must stay even though its clip prevents every image pixel from reaching the view. A cull that proves that exclusion would fail the oracle.
- evidence: read
- severity: low
- fix:
- size: function
- cause: clip hull replaced by its enclosing rectangle
- confidence: sure

## Group culling bypasses the safeguard for fonts that are still loading
- where: packages/renderer/src/cullDrawCommands.ts:67 (cullOne)
- scenario: A caller culls a retained heading while its webfont is still loading and keeps the resulting command list for rendering as the face arrives. Its fallback ink misses the view, but the loaded face's wider ink overlaps it. A standalone heading is kept by settledTextBox while its face is pending. Wrapping the same heading in a retain group makes the cull take commandBox's ordinary fallback text bounds and discard the heading before the face settles.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintedBounds.ts, packages/renderer/src/textBounds.ts
- size: function
- cause: whole-group query bypasses pending-face checks
- confidence: sure

## Degenerate image triangles can be declared visible by the test oracle
- where: packages/renderer/src/cullTree.fixture.ts:124 (triangleMeetsBox)
- scenario: The image generator can make a zero-width quad with positive height inside the view. Its two triangles collapse to line segments, which produce no filled fragments, but the separating-axis test returns true for an interior segment. The oracle would reject a cull that drops this empty image.
- evidence: read
- severity: low
- fix:
- size: line
- cause: triangle test accepts zero-area geometry
- confidence: sure

## Empty paint bounds are treated as indeterminate
- where: packages/renderer/src/cullDrawCommands.ts:122 (boxMisses)
- scenario: A sprite stream with zero sprites gives paintedBox the empty sentinel, with positive infinite minima and negative infinite maxima. Summing its edges produces NaN, so the cull keeps the empty command and any plain branch containing it, although neither can paint the view. The same happens to an effects group with a known reach whose output bounds and clip are disjoint.
- evidence: read
- severity: low
- fix:
- size: line
- cause: NaN detection folds opposite infinity sentinels together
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
<!-- done: 6 findings, files read: 8 -->
