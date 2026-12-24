## Isolated vector groups apply their color matrix before the children blend
- where: packages/pdf/src/groupOps.ts:148 (isolatedGroup)
- scenario: An isolated group contains two overlapping opaque shapes and uses a matrix that halves alpha. The renderer first composites the opaque shapes and then halves the resulting alpha. The PDF halves each child's alpha inside the form, so the underlying shape shows through the top shape and the overlap reaches 75% opacity.
- evidence: read
- severity: medium
- fix: packages/pdf/src/color.ts
- size: design
- cause: surface color matrix pushed into children
- confidence: sure

## Rasterized isolated groups discard the isolation boundary passed to the renderer
- where: packages/pdf/src/groupOps.ts:106 (inPageFrame)
- scenario: An isolated group has a clip and contains a backdrop-reading composite. The writer rasterizes the entire group but passes an ordinary clipped group to the hook. In the renderer the clip is then active while the children draw. Child effects can no longer consume pixels outside the clip and blur them across its edge before the isolated surface is clipped.
- evidence: read
- severity: medium
- fix: packages/pdf/src/groupOps.test.ts
- size: line
- cause: raster wrapper drops isolate
- confidence: sure

## Shader rasterization crops custom vertex output to the default quad
- where: packages/pdf/src/groupOps.ts:75 (writeShader)
- scenario: A shader with its own vertex stage expands a quad beyond its command bounds. The renderer's paintedBounds treats that output as unbounded, but the PDF asks the raster hook for only the nominal bounds, so the expanded part is clipped off or the hook is never called if the nominal quad is off the page.
- evidence: read
- severity: medium
- fix: packages/pdf/src/groupOps.test.ts
- size: function
- cause: unconditional trust in shader bounds
- confidence: sure

## Texture fills lose linear filtering across the tile boundary
- where: packages/pdf/src/images.ts:254 (texturePattern)
- scenario: Magnify a repeating two-color bitmap whose first column is red and last column is blue. The renderer samples with linear filtering and repeat wrapping, blending red and blue across the seam. The PDF repeats independently clipped image cells, so interpolation inside a cell cannot sample the opposite edge and the seam becomes an abrupt transition.
- evidence: read
- severity: medium
- fix: packages/pdf/src/images.test.ts
- size: function
- cause: repeated PDF image cells lack wrapped interpolation
- confidence: sure

## A late dropped command can abort a large export during object rollback
- where: packages/pdf/src/objects.ts:130 (PdfObjects.rollback)
- scenario: Export a long generated report with enough pages and distinct images to queue roughly 150,000 streams, followed by a path with a non-finite coordinate. The writer tries to drop just that path, but rollback spreads all retained pending streams into splice, exceeding the engine's argument limit and rejecting the entire export.
- evidence: read
- severity: low
- fix: packages/pdf/src/rollback.test.ts
- size: function
- cause: unbounded argument spread of retained streams
- confidence: sure

## The nested-command fixture never generates composite or effects groups
- where: packages/pdf/src/pbt.fixture.ts:206 (commands)
- scenario: Run the whole-writer properties with any seed and raise WEASEL_PBT_RUNS. The generator advertises groups with every option but never emits effects or composite, so those properties cannot exercise their interaction with enclosing clips, transforms, or isolation at any run count.
- evidence: read
- severity: low
- fix: packages/pdf/src/writePdf.pbt.test.ts
- size: function
- cause: group arbitrary omits effects and composite
- confidence: sure

## A singular parent transform drops a screen-space shader
- where: packages/pdf/src/groupOps.ts:57 (drawRaster)
- scenario: A group is animated to scale zero and contains a shader using the renderer's default screen-space quad. The shader still covers its screen bounds in the renderer and the hook can return those pixels, but the PDF discards the successful raster because the accumulated group transform has no inverse.
- evidence: read
- severity: low
- fix: packages/pdf/src/groupOps.test.ts
- size: design
- cause: page-space image placement requires inverting the group transform
- confidence: sure

## Linear image sampling applies the color matrix in the wrong order
- where: packages/pdf/src/images.ts:92 (imageXObject)
- scenario: Magnify neighboring opaque black and white texels under a contrast matrix that maps a channel to clamp(2c − 0.5). On the renderer a sample one quarter of the way from black to white is filtered to 0.25 and then mapped to 0. The PDF clamps the endpoint texels first and then interpolates them, so that sample is gray. The same mismatch affects texture fills that reuse the image XObject.
- evidence: read
- severity: medium
- fix: packages/pdf/src/color.ts
- size: design
- cause: color matrix and clamping baked before interpolation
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
