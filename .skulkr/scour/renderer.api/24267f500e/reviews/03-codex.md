## A path accepts fill vertex colors with no fill to display them
- where: packages/renderer/src/DrawCommand.ts:43 (PathDrawCommand)
- scenario: A stroked polygon command can carry a complete per-anchor RGBA array in the top-level vertexColors field while omitting fill. It typechecks and draws only its ordinary stroke because drawPath never enters the fill path. The documented fill dependency should be enforced by the command type.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/cornersResolved.ts
- size: design
- cause: independent optional fields encode dependent inputs
- confidence: sure

## ID frames mark offscreen-only images as visible on the canvas
- where: packages/renderer/src/WeaselRenderer.ts:293 (idFrame)
- scenario: Draw image A in a normal frame, then run an ID pass over different commands containing image B. Both images now count as drawn in the latest color frame because the ID pass shares its image cache and writes to the same draw markers. The decoded image cache exempts B from budget eviction even though it appeared only in an offscreen ID buffer. Tile bakes through the constructor callback share this problem.
- evidence: read
- severity: medium
- fix: packages/renderer/src/cache/GLImageCache.ts
- size: design
- cause: offscreen draws share color-frame image bookkeeping
- confidence: sure

## ID frames inherit the previous render's remaining glyph bake budget
- where: packages/renderer/src/WeaselRenderer.ts:280 (idFrame)
- scenario: Render a document using enough new dynamic-font characters to use up the default synchronous bake budget. Before deferred baking runs, pick another text group containing a fresh character with renderIds. The ID pass inherits the exhausted budget and omits the new glyph even though a fresh color render of that group would refill its budget and draw it. With bakeBudget set to Infinity, calling renderIds before render also fails to apply the configured budget.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: glyph bake budget is reset only on the color entry point
- confidence: sure

## Picking a shared-canvas tile changes the coordinates seen by raw fragment shaders
- where: packages/renderer/src/WeaselRenderer.ts:293 (idFrame)
- scenario: Place a renderer tile at x=101 and draw a pickable custom shader that writes opaque pixels at even integer gl_FragCoord.x and transparent pixels at odd ones. Color draws on the shared canvas and ID draws in a tile-local framebuffer, so the ID pattern is one pixel out of phase. The raw-coordinate program is allowed to draw straight through, and the pick pass should reproduce the same covered pixels.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/idRender.ts
- size: design
- cause: ID target drops the shared framebuffer coordinate offset
- confidence: sure

## The render documentation omits world-unit patterns from viewMatrix consumers
- where: packages/renderer/src/WeaselRenderer.ts:196 (render)
- scenario: Implement a panning renderer client with world-unit pattern fills and follow the method's guidance that only gradients consult viewMatrix. Without the view matrix, the pattern resolves against screen space and stays fixed under the panning shape. Both patternBatch and paintBind use the view through gradientSpaceInverse.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: outdated viewMatrix contract
- confidence: sure

## Files read

packages/renderer/src/DrawCommand.ts
packages/renderer/src/WeaselRenderer.ts
packages/renderer/src/batchBuffers.ts

<!-- done: 5 findings, files read: 3 -->
