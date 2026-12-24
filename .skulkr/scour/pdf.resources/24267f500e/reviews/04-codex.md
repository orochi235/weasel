## The reader accepts xref generations that disagree with the objects
- where: packages/pdf/src/pdfReader.fixture.ts:222 (readPdf)
- scenario: A writer regression emits an in-use xref row with generation 00001 while its offset still points to a generation-zero object and references still use zero. The fixture accepts the row and reads the zero-generation object, so the structural check passes a file whose xref does not identify the object its references name.
- evidence: read
- severity: low
- fix: packages/pdf/src/pdfReader.fixture.ts
- size: line
- cause: xref generation capture is ignored
- confidence: sure

## The checker accepts text showing before font selection
- where: packages/pdf/src/pdfCheck.fixture.ts:227 (checkOps)
- scenario: A text emission regression removes the first Tf from a page's first BT/TJ/ET sequence. TJ still passes its operand and nesting checks although the stream has no current font to show the glyphs.
- evidence: read
- severity: low
- fix: packages/pdf/src/pdfCheck.fixture.ts
- size: function
- cause: text validation tracks nesting but omits font state
- confidence: sure

## The reader can throw on a valid long ASCII PDF text string
- where: packages/pdf/src/pdfReader.fixture.ts:271 (textOf)
- scenario: Pass a large plain-ASCII title to writePdf, such as a pasted 200,000-character text block, then inspect the Info title with textOf. The writer uses a literal string and the reader collects its bytes, but spreading them as arguments to fromCharCode can exceed the engine's argument limit. The same helper decodes a long UTF-16BE title without this limit.
- evidence: read
- severity: low
- fix: packages/pdf/src/pdfReader.fixture.ts
- size: function
- cause: unbounded argument spread
- confidence: sure

## Rounding either page dimension up can clip the opposite edge early
- where: packages/pdf/src/regionsPdf.ts:76 (pagesOf)
- scenario: Export a 101 by 103 world-unit region. Its PDF page is 75.75 by 77.25 points, while planPixelRender rounds to 76 by 77. The rounded-up width triggers cutToRect, which clips the scene to 75.75 by 77 and removes the bottom quarter point of artwork even though the PDF page extends to 77.25.
- evidence: read
- severity: medium
- fix: packages/pdf/src/regionsPdf.ts, packages/core/src/canvas/renderSceneToPixels.ts
- size: function
- cause: raster viewport clip reused for a fractional vector page
- confidence: sure

## Non-RGB gradient sampling smears explicit hard stops
- where: packages/pdf/src/shading.ts:107 (stopsOf)
- scenario: Export an OKLab linear gradient with red stops at 0 and 0.5 and blue stops at 0.5 and 1. The 64 uniform samples straddle 0.5 and the PDF stitches a red-to-blue ramp between 31/63 and 32/63. A 600-point gradient gains a roughly 9.5-point blend where the stops specify an abrupt edge.
- evidence: read
- severity: medium
- fix: packages/pdf/src/shading.ts
- size: function
- cause: uniform resampling discards discontinuities
- confidence: sure

## Color matrices clamp gradient endpoints before PDF interpolation
- where: packages/pdf/src/shading.ts:111 (stopsOf)
- scenario: Apply a group color matrix doubling the red channel to an opaque black-to-red RGB gradient. The renderer interpolates first and then doubles and clamps red, reaching full red halfway through. PDF clamps the transformed red endpoint to 1 and interpolates from 0 to 1 across the entire fill, leaving the midpoint half as bright.
- evidence: read
- severity: medium
- fix: packages/pdf/src/shading.ts
- size: function
- cause: clamping and interpolation are applied in reverse order
- confidence: sure

## Closely spaced gradient stops can collapse during PDF serialization
- where: packages/pdf/src/shading.ts:186 (rampFunction)
- scenario: Export a long linear gradient with interior stops at 0.50001 and 0.50004. rampSegments retains the positive-width span, but PdfObjects serializes both Bounds values as 0.5 with the default four decimal places. The emitted stitching function loses the span that it still lists in Functions and Encode.
- evidence: read
- severity: low
- fix: packages/pdf/src/shading.ts
- size: function
- cause: stitching bounds use default decimal precision
- confidence: sure

## Small positive radial gradients are enlarged before export
- where: packages/pdf/src/shading.ts:205 (geometryOf)
- scenario: Render a local radial gradient of radius 0.00005 inside a group scaled up 100,000 times. The renderer uses the positive radius and the ramp ends 5 points from the center. PDF floors that radius to 0.0001 before writing the coordinates, so the ramp ends at 10 points even when the transform allows sufficient coordinate precision.
- evidence: read
- severity: low
- fix: packages/pdf/src/shading.ts
- size: line
- cause: positive radii are floored instead of using the fallback only for nonpositive values
- confidence: sure

## Files read

packages/pdf/src/pdfCheck.fixture.ts
packages/pdf/src/pdfReader.fixture.ts
packages/pdf/src/regionsPdf.ts
packages/pdf/src/resources.ts
packages/pdf/src/shading.ts

<!-- done: 8 findings, files read: 5 -->
