## Non-RGB gradient exports smear hard stops
- where: packages/pdf/src/shading.ts:105 (stopsOf)
- scenario: A linear gradient with two different colors at offset 0.5 and non-RGB interpolation has a hard edge in the paint ramp. The PDF samples on either side of 0.5 and interpolates between those samples, creating a visible transition on a wide fill.
- evidence: read
- severity: medium
- fix: packages/pdf/src/shading.ts
- size: function
- cause: uniform sampling discards stop boundaries
- confidence: sure

## Nearby gradient stops can serialize to the same stitching bound
- where: packages/pdf/src/shading.ts:186 (rampFunction)
- scenario: Interior stops at 0.5 and 0.50001 stay distinct when building segments, then both serialize as 0.5 at the default four decimal places. The PDF stitching function has a zero-width interval instead of two strictly increasing boundaries.
- evidence: read
- severity: medium
- fix: packages/pdf/src/shading.ts
- size: function
- cause: bounds rounded after segment construction
- confidence: sure

## The PDF checker accepts collapsed stitching intervals
- where: packages/pdf/src/pdfCheck.fixture.ts:64 (checkFunction)
- scenario: Checking an exported gradient whose nearby stops both serialize at 0.5 passes the bounds check. A stitching function requires strictly increasing interior bounds.
- evidence: read
- severity: low
- fix: packages/pdf/src/pdfCheck.fixture.ts
- size: line
- cause: inclusive bound comparisons
- confidence: sure

## A hard stop at offset 1 loses its end color beyond the gradient
- where: packages/pdf/src/shading.ts:164 (rampSegments)
- scenario: Fill a 200-unit rectangle with an RGB linear gradient running from x=0 to x=100, with red stops at 0 and 1 followed by a blue stop at 1. The paint sampler chooses blue at and beyond the end. PDF drops the zero-width red-to-blue piece and extends the last surviving piece's red across the right half.
- evidence: read
- severity: medium
- fix: packages/pdf/src/shading.ts
- size: function
- cause: extension uses the interior limit instead of the endpoint color
- confidence: sure

## The PDF reader ignores xref entry generations
- where: packages/pdf/src/pdfReader.fixture.ts:225 (readPdf)
- scenario: A writer regression emits an in-use xref entry with generation 00001 while the object header and references still use generation 0. The fixture reads the object at the offset and accepts the inconsistent file because it checks the header against a hardcoded generation while discarding the table generation.
- evidence: read
- severity: low
- fix: packages/pdf/src/pdfReader.fixture.ts
- size: line
- cause: parsed xref generation discarded
- confidence: sure

## Files read

packages/pdf/src/pdfCheck.fixture.ts
packages/pdf/src/pdfReader.fixture.ts
packages/pdf/src/regionsPdf.ts
packages/pdf/src/resources.ts
packages/pdf/src/shading.ts

<!-- done: 5 findings, files read: 5 -->
