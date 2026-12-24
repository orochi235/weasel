## Perceptual gradient export smooths hard stops over visible bands
- where: packages/pdf/src/shading.ts:107 (stopsOf)
- scenario: An OKLab linear gradient with red and blue stops both at 0.5 should make a hard break. The uniform 64-point sampling places red and blue on opposite sides of that offset and PDF interpolates between them, creating a blended band about 16 points wide on a 1,000-point gradient.
- evidence: read
- severity: medium
- size: function
- cause: uniform resampling discards stop boundaries
- confidence: sure

## Nearby stops can serialize invalid stitching bounds
- where: packages/pdf/src/shading.ts:186 (rampFunction)
- scenario: A gradient with two stops at 0.5 and 0.50004 uses them as separate interior bounds, but ordinary PDF numbers round to four decimal places. Both become 0.5, leaving a zero-width interval in a stitching function whose bounds must increase strictly. Closely spaced stops are useful for sharp transitions across large fills.
- evidence: read
- severity: medium
- size: function
- cause: stitching bounds use default number precision
- confidence: sure

## The PDF checker accepts duplicate and endpoint stitching bounds
- where: packages/pdf/src/pdfCheck.fixture.ts:64 (checkFunction)
- scenario: A written gradient with stitching bounds [0.5, 0.5] passes the ordering check, as do bounds at 0 or 1. These create empty pieces in the function domain and the checker should reject them.
- evidence: read
- severity: low
- size: line
- cause: inclusive comparisons for interior boundaries
- confidence: sure

## The fixture reader can throw on a long ASCII text string
- where: packages/pdf/src/pdfReader.fixture.ts:271 (textOf)
- scenario: A caller writes a long pasted ASCII block as PDF text metadata and reads it back with the fixture's PdfText round-trip helper. The writer emits a literal string and the lexer reads its bytes, but spreading a sufficiently long byte array into one fromCharCode call exceeds the engine's argument limit. The helper should return the text.
- evidence: read
- severity: low
- size: function
- cause: unbounded byte spread into function arguments
- confidence: sure

## A rounded-up page axis can clip content on the other axis
- where: packages/pdf/src/regionsPdf.ts:74 (pagesOf)
- scenario: A 101-by-103 world-unit region produces a 75.75-by-77.25 point page. The pixel planner rounds that to 76-by-77 and adds a clip because the width rounded up. The clip also clamps the height to 77, cutting off the bottom quarter point of artwork.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderSceneToPixels.ts
- size: function
- cause: pixel output clip reused for a fractional vector page
- confidence: sure

## PDF export can miss omissions introduced after warm-up
- where: packages/pdf/src/regionsPdf.ts:99 (writeRegions)
- scenario: A custom painter registration changes while an image loads and the replacement painter references a picture that is unavailable. The document's content revision can stay the same, so the final plan runs the replacement painter. If the painter omits the picture command while the image is unavailable, the writer has nothing to report and strict export can succeed with missing artwork. The final plan should report the image it attempted to read, as PNG export does.
- evidence: read
- severity: medium
- size: function
- cause: diagnostics only inspect the warm-up plan and writer skips
- confidence: sure

## A hard stop at the end of a gradient loses its extended color
- where: packages/pdf/src/shading.ts:164 (rampSegments)
- scenario: An RGB axial gradient has red stops at 0 and 1, followed by a blue stop at 1, and its axis ends halfway across the fill. The shared sampler returns blue from the end of the axis onward. PDF discards the zero-width red-to-blue segment, so its extended axial shading stays red across the rest of the fill.
- evidence: read
- severity: medium
- size: design
- cause: the last nonempty segment supplies the extended endpoint
- confidence: sure

## Files read

packages/pdf/src/pdfCheck.fixture.ts
packages/pdf/src/pdfReader.fixture.ts
packages/pdf/src/regionsPdf.ts
packages/pdf/src/resources.ts
packages/pdf/src/shading.ts

<!-- done: 8 findings, files read: 5 -->
