## Shader fallback crops drawing from custom vertex shaders to the nominal quad
- where: packages/pdf/src/groupOps.ts:75 (writeShader)
- scenario: Register a program whose custom vertex shader expands the quad beyond its bounds and export that command with the documented raster hook. The hook receives only the nominal quad's rectangle, so expanded geometry is cut off. The renderer's commandsBounds already treats custom vertex shaders as potentially covering the entire page.
- evidence: read
- severity: medium
- fix: packages/pdf/src/groupOps.ts
- size: function
- cause: unconditional nominal shader bounds
- confidence: sure

## An isolated group's color matrix is applied separately to overlapping children
- where: packages/pdf/src/groupOps.ts:149 (isolatedGroup)
- scenario: Put two overlapping opaque black rectangles in an isolated group with a color matrix that halves alpha and leaves RGB unchanged. The renderer composites the opaque shapes, then halves the finished alpha. PDF halves each child's alpha inside the form, so the overlap reaches 75% opacity and shows visibly darker than the rest of the group.
- evidence: read
- severity: medium
- fix: packages/pdf/src/groupOps.ts, packages/pdf/README.md
- size: design
- cause: post-composite color matrix pushed into child draw state
- confidence: sure

## Wild paint coordinates are converted to null before the property reaches the writer
- where: packages/pdf/src/pbt.fixture.ts:112 (paint)
- scenario: The non-finite export property calls commands with wildCoord. A generated linear gradient endpoint of Infinity or radial radius of NaN survives the arbitrary's construction, then the JSON round trip converts it to null. The writer sees a different value and that sample cannot test the advertised non-finite number handling for the gradient field.
- evidence: read
- severity: low
- fix: packages/pdf/src/pbt.fixture.ts
- size: line
- cause: JSON round trip coerces non-finite numbers
- confidence: sure

## Rolling back a command can throw after a large sequence of valid streams
- where: packages/pdf/src/objects.ts:130 (rollback)
- scenario: Export a large visualization with enough individually placed texture patterns to exceed the engine's argument limit, followed by a command that writes a non-finite coordinate. The previous patterns are still pending because settle runs after all pages. Rollback spreads every retained stream into splice as a separate argument, so the command recovery can throw and reject the entire export.
- evidence: read
- severity: low
- fix: packages/pdf/src/objects.ts
- size: function
- cause: spreading an unbounded pending queue into splice
- confidence: sure

## Raster effects can paint outside the group's own clip
- where: packages/pdf/src/groupOps.ts:70 (drawRaster)
- scenario: Export a blurred group with a circular clip and a color matrix that adds .25 to alpha. The hook produces transparent pixels in the corners outside the circular clip. The writer adds alpha back to those pixels, then draws the entire rectangular bitmap with no PDF clip for this group. The renderer applies the clip after the matrix, leaving those corners clear.
- evidence: read
- severity: medium
- fix: packages/pdf/src/groupOps.ts
- size: function
- cause: post-raster alpha bias bypasses the group clip
- confidence: sure

## Raster fallback loses the clip-depth reset of an isolated group
- where: packages/pdf/src/groupOps.ts:106 (inPageFrame)
- scenario: Export a clipped isolated group containing seven nested ordinary clipped groups with a destination-out descendant. The renderer puts the isolated group's clip on the parent and restarts clip depth for its children, so the scene renders. PDF chooses the raster hook because of the descendant composite, but omits isolate from the replay command. The renderer then sees eight clips on one target and the hook throws, leaving out the group.
- evidence: read
- severity: low
- fix: packages/pdf/src/groupOps.ts
- size: line
- cause: the page-frame wrapper omits isolate
- confidence: sure

## Filtering an image with a color matrix changes antialiased edges
- where: packages/pdf/src/images.ts:92 (imageXObject)
- scenario: Enlarge a translucent image with linear sampling under a matrix that doubles alpha. Where an opaque texel borders a clear texel, the renderer interpolates alpha to .5 halfway between them and then doubles it to 1. The PDF doubles and clamps the individual texels first, so even a PDF reader honoring interpolation gets .5 at the same point. This also affects texture patterns using that image pipeline.
- evidence: read
- severity: medium
- fix: packages/pdf/src/images.ts
- size: design
- cause: per-texel clamping before image filtering
- confidence: sure

## A composite can visually erase text that remains searchable in the exported PDF
- where: packages/pdf/src/groupOps.ts:133 (compositeGroup)
- scenario: Export selectable text followed by a destination-out shape that erases the text entirely. The composite draws white paper and a replacement bitmap on top of the original content stream. PDF readers can still extract or find the erased text because its text operators are still present, even though the visible result contains no text.
- evidence: read
- severity: medium
- fix: packages/pdf/src/groupOps.ts, packages/pdf/src/drawCommands.ts
- size: design
- cause: raster replacement overlays the original semantic content
- confidence: sure

## Files read

packages/pdf/src/groupOps.ts
packages/pdf/src/images.ts
packages/pdf/src/index.ts
packages/pdf/src/latin1.ts
packages/pdf/src/num.ts
packages/pdf/src/objects.ts
packages/pdf/src/pathOps.ts
packages/pdf/src/pbt.fixture.ts

<!-- done: 8 findings, files read: 8 -->
