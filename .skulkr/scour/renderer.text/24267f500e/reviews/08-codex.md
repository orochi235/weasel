## Full-canvas passes can be one pixel wider than their drawing buffer
- where: packages/renderer/src/targetRect.ts:43 (sizeCanvas)
- scenario: Create a renderer for a CSS width of 81.25 at DPR 2.8. The product is 227.49999999999997. The drawing buffer gets 227 columns, while deviceRectFor snaps the product to the half-pixel tie and the renderer uses a 228-column viewport. Frame dimensions and actual buffer dimensions should agree so the edge is drawn at the expected scale and position.
- evidence: read
- severity: low
- fix:
- size: line
- cause: different rounding for the buffer and its viewport
- confidence: sure

## Outline swashes can disappear at a viewport or tile edge
- where: packages/renderer/src/textBounds.ts:37 (textBox)
- scenario: Register an outline-only script face whose capital has a swash extending 0.8 em left of its pen. At 40 px the swash reaches 32 px left, while the estimated left edge is 20 px left. With the pen 28 px beyond the right viewport edge, culling drops the text even though the swash reaches 4 px into view. A retained tile can likewise omit the protruding ink.
- evidence: read
- severity: low
- fix: packages/text/src/layout/paintRuns.ts
- size: design
- cause: fixed margins used in place of outline extents
- confidence: sure

## Text bounds can exclude the underline that the face specifies
- where: packages/renderer/src/textBounds.ts:50 (textBox)
- scenario: Use a custom outline face with an underline offset of 0.95 em and thickness of 0.2 em on a 40 px run. The renderer draws the rule down to 46 px below the baseline, while textBox only covers 40 px below it. If the baseline lies 45 px above the viewport, culling drops the visible bottom of the rule. Face rule metrics should contribute to the bound.
- evidence: read
- severity: low
- fix: packages/text/src/layout/decorationMetrics.ts
- size: function
- cause: decoration extents estimated independently of painting
- confidence: sure

## Bounds paints use the final pen position even when tracking doubles back
- where: packages/renderer/src/textPaints.ts:31 (textPaintBox)
- scenario: Make an intrinsically sized text command with the Inter fixture at 32 px, a bounds gradient, and two runs containing A and B. Give only B a letter spacing of -35. B starts about 22 px from the origin but its negative step brings the last pen position back to about 9 px. The gradient stops at the final pen, before B even starts. The paint box should span the laid-out cells even when the pen retreats.
- evidence: read
- severity: low
- fix:
- size: function
- cause: line endpoint treated as maximum horizontal extent
- confidence: sure

## Resolved stroke commands retain the input type for fields the resolver rewrites
- where: packages/renderer/src/strokeLengths.ts:38 (resolveStrokeLengths)
- scenario: Call with a path command whose inferred stroke width is { px: 2 }, the screen-width form used by the renderer. The returned cmd still has a stroke.width typed as { px: number }. A caller can read width.px without a type error, but the width has become a number and the property is undefined. An inferred marker with a pixel size has the same problem.
- evidence: read
- severity: low
- fix:
- size: design
- cause: generic result preserves unresolved field types
- confidence: sure

## Files read

packages/renderer/src/retain/tileCull.ts
packages/renderer/src/spriteSheet.ts
packages/renderer/src/state/GroupState.ts
packages/renderer/src/state/colorMatrix.ts
packages/renderer/src/strokeLengths.ts
packages/renderer/src/targetRect.ts
packages/renderer/src/test-seams.ts
packages/renderer/src/textBounds.ts
packages/renderer/src/textCommand.ts
packages/renderer/src/textLayout.ts
packages/renderer/src/textPaints.ts
packages/renderer/src/textures/registerTexture.ts
packages/renderer/src/warmPrograms.ts
packages/renderer/src/warnOnce.ts

<!-- done: 5 findings, files read: 14 -->
