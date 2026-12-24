## The PDF fixture drops a leading U+FEFF from written names
- where: packages/pdf/src/pdfReader.fixture.ts:64 (Lexer.name)
- scenario: Serialize a dictionary with keys "Layer" and "\uFEFFLayer" through PdfObjects → the writer emits two distinct names, but the fixture's UTF-8 decoder strips the leading BOM and rejects the second key as a duplicate.
- evidence: read
- severity: low
- fix: packages/pdf/src/objects.pbt.test.ts
- size: line
- cause: BOM stripping during name decoding
- confidence: sure

## The PDF checker skips every direct shading after the first
- where: packages/pdf/src/pdfCheck.fixture.ts:71 (checkShading)
- scenario: A writer regression emits multiple inline axial shading dictionaries in page resources and forgets the second one's coordinates → the checker assigns both the same synthetic object ID, counts only the first, and misses the malformed second shading.
- evidence: read
- severity: low
- fix: packages/pdf/src/writePdf.pbt.test.ts
- size: function
- cause: shared deduplication key for direct dictionaries
- confidence: sure

## Non-RGB PDF gradients smear hard stops and can erase narrow bands
- where: packages/pdf/src/shading.ts:105 (stopsOf)
- scenario: Export an OKLab linear gradient across a wide banner with two stops at 0.5 marking a hard red-to-blue edge → the PDF blends across the sample interval from 31/63 to 32/63. A stripe confined entirely between those samples can disappear. Sampling should preserve the declared stop boundaries and both sides of a hard break.
- evidence: read
- severity: medium
- fix: packages/pdf/src/shading.test.ts
- size: function
- cause: uniform sampling discards source stop positions
- confidence: sure

## Gradient color matrices are applied before interpolation in PDF
- where: packages/pdf/src/shading.ts:111 (stopsOf)
- scenario: Draw a linear gradient from black to white inside a group whose color matrix doubles RGB. The renderer samples the midpoint and then doubles and clamps it to white. PDF doubles and clamps both endpoint colors before building the ramp, so its midpoint stays gray.
- evidence: read
- severity: medium
- fix: packages/pdf/src/shading.test.ts
- size: function
- cause: nonlinear color clamping applied to stops before interpolation
- confidence: sure

## Close gradient stops collapse to equal PDF stitching bounds
- where: packages/pdf/src/shading.ts:186 (rampFunction)
- scenario: Export a gradient with internal edges at 0.5 and 0.50001, such as a narrow highlight evaluated across a long gradient axis → both bounds serialize as 0.5 because they use the default four places. The stitched function gets a zero-width interval and cannot describe the intended band. The fixture accepts the repeated bounds too.
- evidence: read
- severity: medium
- fix: packages/pdf/src/pdfCheck.fixture.ts, packages/pdf/src/shading.test.ts
- size: function
- cause: stitching bounds use fixed precision without checking their serialized order
- confidence: sure

## PDF widens small positive radial gradients
- where: packages/pdf/src/shading.ts:205 (geometryOf)
- scenario: A local-space radial gradient of radius 0.00005 inside a scaled-up group ends at 0.00005 in the renderer, but at 0.0001 in PDF. Zoom or a group transform can make that twofold difference visible. The renderer uses the fallback only for nonpositive radii.
- evidence: read
- severity: low
- fix: packages/pdf/src/shading.test.ts
- size: line
- cause: minimum radius substituted for valid positive radii
- confidence: sure

## Files read

packages/pdf/src/pdfCheck.fixture.ts
packages/pdf/src/pdfReader.fixture.ts
packages/pdf/src/regionsPdf.ts
packages/pdf/src/resources.ts
packages/pdf/src/shading.ts

<!-- done: 6 findings, files read: 5 -->
