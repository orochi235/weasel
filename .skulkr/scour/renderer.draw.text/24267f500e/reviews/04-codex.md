## Retained text keeps atlas metadata from a recyclable paint group
- where: packages/renderer/src/draw/textLayer.ts:177 (TextLayers.build)
- scenario: Keep drawing a text layer while evicting its CPU layout with the public `evictRuns` helper and cycling enough other layouts to remove the structural cache entry. If a later text layout reuses the group for an outline-only face, the span calls `ensureFontTexture` for that face and falls back to drawing text command by command, even though the retained instances name a ready atlas. Layout eviction alone does not invalidate the layer generation.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: retained reference to a borrowed paint group
- confidence: sure

## The triangle cut can do millions of grid insertions before enforcing its work limit
- where: packages/renderer/src/draw/triangleCut.ts:238 (gridOver)
- scenario: Import a path made from thousands of long, thin, parallel diagonal strips and ask for an aligned stroke. The fill triangles can each span most of the 64-by-64 grid by bounding box, making a single draw allocate and populate millions of entries before the cutter can fall back to stencil. Candidate gathering can also scan the same triangle across many cells without spending any budget.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: grid construction and candidate scans bypass the work budget
- confidence: likely

## A large glyph can disable area coverage for small glyphs in the same paint group
- where: packages/renderer/src/draw/text.ts:166 (areaGrowth)
- scenario: Render a 32 px word followed by a 5 px annotation with the same face and fill at 1× device scale, using an atlas for both. The paint grouper can merge the runs because it does not key on size. When the first glyph is large enough to skip area coverage, the annotation also skips the area shader and quad padding it would get if drawn alone, losing ink at its edges. Retained text has the same false negative because it records only the first quad's area probe.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/textLayer.ts
- size: function
- cause: first-quad sampling assumes a single font size per paint group
- confidence: sure

## A shared custom program can keep the previous command's model matrix
- where: packages/renderer/src/draw/uniforms.ts:200 (setProjAndModel)
- scenario: Draw a path with a registered paint program, issue a shader command using that same program with its own translated `u_model`, then draw another path under the original model. The shader command writes the program directly, leaving the renderer's upload cache unchanged. The next path skips uploading its model and is drawn with the shader command's translation.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/customShader.ts
- size: function
- cause: direct uniform writes bypass per-program cache invalidation
- confidence: sure

## A retained text layer loses glyph positioning precision far from its first label
- where: packages/renderer/src/draw/textLayer.ts:184 (TextLayers.build)
- scenario: Put 12 px atlas labels at x=0 and x=16777216 in a single map text layer, then pan to the second label. The single layer origin leaves the second label's glyph coordinates around 2^24 in the instance buffer, rounding them to 2 px steps before the camera translation cancels the large offset. Glyph widths and spacing visibly shift. Drawing the same commands individually applies the camera in doubles before storing screen-space corners.
- evidence: read
- severity: low
- fix:
- size: design
- cause: one float32 coordinate frame for spatially distant labels
- confidence: sure

## Files read

packages/renderer/src/draw/text.ts
packages/renderer/src/draw/textLayer.ts
packages/renderer/src/draw/triangleCut.ts
packages/renderer/src/draw/uniforms.ts
packages/renderer/src/draw/vertexColors.ts

<!-- done: 5 findings, files read: 5 -->
