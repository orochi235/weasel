## Isolated groups apply color transforms to individual children
- where: packages/pdf/src/groupOps.ts:149 (isolatedGroup)
- scenario: An isolated group has two overlapping opaque rectangles and a color matrix that halves alpha. PDF applies half alpha to both rectangles inside the form, so the lower rectangle shows through the upper one. The renderer composites the opaque rectangles first and halves the alpha of the finished surface.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: color matrix passed to children across an isolation boundary
- confidence: sure

## Shader rasters lose their enclosing transform
- where: packages/pdf/src/groupOps.ts:81 (writeShader)
- scenario: A shader using the renderer's world-coordinate uniforms sits inside a translated group. The hook receives the shader at identity, so its world-coordinate pattern stays put when the group moves. The live renderer derives those uniforms from the group's transform even though the shader quad is in screen space.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: raster hook receives a bare shader
- confidence: sure

## Shader raster bounds crop custom vertex output
- where: packages/pdf/src/groupOps.ts:76 (writeShader)
- scenario: A shader's custom vertex program moves its quad outside the command's nominal bounds. The live renderer draws the moved quad, but the PDF requests and embeds only the nominal rectangle. The renderer's commandsBounds already treats a custom vertex program as potentially painting anywhere on the page.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: nominal bounds used as paint bounds
- confidence: sure

## A later composite raster can bring back a failed raster command
- where: packages/pdf/src/groupOps.ts:57 (drawRaster)
- scenario: A raster hook rejects one shader's standalone crop but can render a later composite's larger region. The shader is reported skipped and left out of the vector stream. compositeGroup replays it with the earlier commands because the failure never marks it dropped, and it reappears inside the replacement region.
- evidence: read
- severity: medium
- fix: packages/pdf/src/drawCommands.ts
- size: design
- cause: raster failures do not update replay state
- confidence: likely

## Rasterized fills can paint outside their path under a color matrix
- where: packages/pdf/src/groupOps.ts:70 (drawRaster)
- scenario: A triangular fill in a registered paint kind is inside a group with a positive alpha offset. Its raster has transparent corners outside the triangle. Folding the matrix into the whole bitmap gives those corners positive alpha, and the PDF places the rectangle without a path clip. The renderer applies the group color inside the fill coverage.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: paint color transform applied to clear raster padding
- confidence: sure

## Linear image sampling applies nonlinear color changes in the wrong order
- where: packages/pdf/src/images.ts:92 (imageXObject)
- scenario: Enlarge an opaque two-texel black-to-white image with linear sampling and a group matrix that doubles RGB. The renderer samples mid-gray halfway between the texels and doubles it to white. The PDF doubles and clamps the two stored texels first, leaving them black and white, and the viewer interpolates to mid-gray.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: color matrix baked before interpolation
- confidence: sure

## Rollback can exceed the engine's argument limit on a large export
- where: packages/pdf/src/objects.ts:130 (rollback)
- scenario: Export a long document with hundreds of thousands of pending image, form, or page streams, then encounter a non-finite command. Rollback spreads all previously retained streams into one splice call and can throw a RangeError, aborting the export instead of dropping the one command.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded argument spread
- confidence: sure

## Gradient generation replaces non-finite coordinates with zeros in downstream arithmetic
- where: packages/pdf/src/pbt.fixture.ts:112 (paint)
- scenario: The non-finite writer property calls commands(wildCoord), which can generate Infinity for a gradient endpoint or radius. The JSON round trip turns it into null, which arithmetic can coerce to zero. The property therefore does not exercise the intended non-finite gradient input.
- evidence: read
- severity: low
- fix:
- size: line
- cause: JSON round trip on generated numbers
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
