## Native isolated groups apply the color matrix before blending their children
- where: packages/pdf/src/groupOps.ts:149 (isolatedGroup)
- scenario: Put two fully overlapping opaque rectangles in an isolated group and set its color matrix to halve alpha. The renderer blends the opaque rectangles first, then halves the finished surface's alpha. PDF halves each child's alpha and blends both inside the form, making the overlap 75 percent opaque and showing the lower rectangle through the upper one.
- evidence: read
- severity: medium
- fix: packages/pdf/src/groupOps.ts
- size: design
- cause: isolated color transform inherited by children
- confidence: sure

## Rasterized shaders lose their enclosing coordinate frame
- where: packages/pdf/src/groupOps.ts:81 (writeShader)
- scenario: Put a shader that uses u_screenToLocal inside a translated group. Its bounds are already in page space, but the raster hook receives the shader at the root, so the renderer derives local coordinates from the identity transform. The inverse PDF placement transform positions the bitmap and cannot restore the missing shader inputs.
- evidence: read
- severity: medium
- fix: packages/pdf/src/groupOps.ts
- size: function
- cause: bare shader passed to raster hook
- confidence: sure

## An alpha offset makes transparent padding visible in rasterized effects groups
- where: packages/pdf/src/groupOps.ts:70 (drawRaster)
- scenario: Export a blurred red rectangle with a positive group color-matrix alpha offset and a raster returned on a clear background. The PDF folds the matrix into every pixel, so transparent pixels in the raster's padding become visible and can show the bitmap's rectangular outline. The renderer's composite shaders keep original zero-alpha pixels transparent even after applying the same matrix.
- evidence: read
- severity: medium
- fix: packages/pdf/src/groupOps.ts, packages/pdf/src/color.ts
- size: function
- cause: pixel folding omits the isolated composite's original-alpha gate
- confidence: sure

## Linear image sampling interpolates colors after the color matrix has clipped them
- where: packages/pdf/src/images.ts:92 (imageXObject)
- scenario: Magnify an opaque black-and-white bitmap with linear sampling under a matrix that doubles the RGB channels. The renderer samples a gray midpoint and doubles it to white. The PDF doubles and clamps the source texels first, leaving them black and white, then asks the reader to interpolate them to gray. The same ordering affects sprite and texture edges.
- evidence: read
- severity: medium
- fix: packages/pdf/src/images.ts
- size: design
- cause: color transform baked before interpolation
- confidence: sure

## Rolling back one command can throw on a large document
- where: packages/pdf/src/objects.ts:130 (PdfObjects.rollback)
- scenario: Export a large batch of pages with enough image, mask, and content streams to exceed the JavaScript engine's function argument limit, then reach a command with a non-finite coordinate. The streams are held until the end of the document. Rollback spreads all surviving streams into splice and throws RangeError, rejecting the entire export instead of skipping the single bad command.
- evidence: read
- severity: low
- fix: packages/pdf/src/objects.ts
- size: function
- cause: unbounded spread into splice arguments
- confidence: sure

## The malformed-coordinate generator turns invalid gradient values into null
- where: packages/pdf/src/pbt.fixture.ts:112 (paint)
- scenario: The writePdf property test passes wildCoord to commands. When it generates a radial radius or gradient point of NaN or Infinity, the JSON round trip turns that number into null and casts the result back to CommandPaint. The property exercises an out-of-type null instead of exercising how the writer handles the non-finite numeric value.
- evidence: read
- severity: low
- fix: packages/pdf/src/pbt.fixture.ts
- size: function
- cause: lossy JSON round trip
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

<!-- done: 6 findings, files read: 8 -->
